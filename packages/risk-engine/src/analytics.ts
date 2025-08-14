import { Position, Market, RiskMetrics, RiskConfig, PrimaryGreeks, HigherOrderGreeks } from '@exotic/shared-schemas';
import { blackScholes, BSParams } from './pricing/blackscholes';
import { priceBarrierOption, BarrierParams } from './pricing/barriers';
import { monteCarloAsianOption, AsianParams } from './pricing/asian_mc';
import { monteCarloLookbackOption, LookbackParams } from './pricing/lookback_mc';
import { monteCarloBasketOption, BasketParams } from './pricing/basket_mc';

/**
 * Main analytics engine for pricing and risk computation
 */
export class RiskAnalytics {
  private config: RiskConfig;

  constructor(config: RiskConfig) {
    this.config = config;
  }

  /**
   * Calculate risk metrics for a single position
   */
  async calculatePositionRisk(position: Position, market: Market): Promise<RiskMetrics> {
    const startTime = Date.now();
    
    try {
      // Get market data for the position
      const spot = this.getSpotPrice(market, position.underlying.ticker);
      const vol = this.getImpliedVolatility(market, position.underlying.ticker, position.maturity);
      const rate = this.getRiskFreeRate(market, position.underlying.currency);
      const dividend = this.getDividendYield(market, position.underlying.ticker);

      if (!spot || !vol || rate === null || dividend === null) {
        throw new Error(`Incomplete market data for ${position.underlying.ticker}`);
      }

      // Route to appropriate pricing model
      const pricingResult = await this.pricePosition(position, {
        spot,
        vol,
        rate,
        dividend
      });

      // Calculate P&L attribution if we have previous metrics
      const pnlAttribution = await this.calculatePnlAttribution(position, pricingResult);

      // Calculate VaR/ES
      const varEs = await this.calculateVarEs(position, market, pricingResult);

      // Check barrier status
      const barrierStatus = await this.checkBarrierStatus(position, market);

      // Generate hedge suggestions
      const hedgeSuggestions = await this.generateHedgeSuggestions(position, pricingResult, market);

      const computationTime = Date.now() - startTime;

      const riskMetrics: RiskMetrics = {
        positionId: position.id,
        asOf: new Date(),
        price: pricingResult.price,
        marketValue: pricingResult.price * position.quantity,
        primaryGreeks: {
          delta: pricingResult.delta,
          gamma: pricingResult.gamma,
          theta: pricingResult.theta,
          rho: pricingResult.rho,
          vega: pricingResult.vega
        },
        higherOrderGreeks: {
          vanna: pricingResult.vanna || 0,
          volga: pricingResult.volga || 0,
          speed: pricingResult.speed || 0,
          charm: pricingResult.charm || 0,
          color: pricingResult.color || 0
        },
        pnlAttribution,
        varEs,
        barrierStatus,
        hedgeSuggestions,
        pricingModel: this.getPricingModelName(position.productType),
        computationTime,
        numSimulations: this.config.numPaths
      };

      return riskMetrics;
    } catch (error) {
      // Return error metrics
      return {
        positionId: position.id,
        asOf: new Date(),
        price: 0,
        marketValue: 0,
        primaryGreeks: {
          delta: 0,
          gamma: 0,
          theta: 0,
          rho: 0,
          vega: 0
        },
        computationTime: Date.now() - startTime,
        alerts: [{
          level: 'ERROR',
          message: `Failed to calculate risk: ${error instanceof Error ? error.message : 'Unknown error'}`,
          timestamp: new Date()
        }]
      };
    }
  }

  /**
   * Route position to appropriate pricing model
   */
  private async pricePosition(
    position: Position,
    marketData: { spot: number; vol: number; rate: number; dividend: number }
  ): Promise<any> {
    const { spot, vol, rate, dividend } = marketData;
    
    // Common parameters
    const timeToMaturity = this.calculateTimeToMaturity(position.maturity);
    
    switch (position.productType) {
      case 'VANILLA_EU':
      case 'VANILLA_AM': {
        if (!position.strike) throw new Error('Strike required for vanilla options');
        
        const bsParams: BSParams = {
          spot,
          strike: position.strike,
          timeToMaturity,
          riskFreeRate: rate,
          dividendYield: dividend,
          volatility: vol,
          optionType: 'CALL' // Simplified - would determine from position
        };
        
        return blackScholes(bsParams);
      }

      case 'BARRIER_UP_AND_OUT':
      case 'BARRIER_DOWN_AND_OUT':
      case 'BARRIER_UP_AND_IN':
      case 'BARRIER_DOWN_AND_IN': {
        if (!position.strike || !position.payoffParams?.barriers?.[0]) {
          throw new Error('Strike and barrier required for barrier options');
        }
        
        const barrier = position.payoffParams.barriers[0];
        const barrierParams: BarrierParams = {
          spot,
          strike: position.strike,
          timeToMaturity,
          riskFreeRate: rate,
          dividendYield: dividend,
          volatility: vol,
          optionType: 'CALL', // Simplified
          barrierLevel: barrier.level,
          barrierType: barrier.type,
          rebate: barrier.rebate,
          monitoring: barrier.monitoring
        };
        
        return priceBarrierOption(barrierParams);
      }

      case 'ASIAN_ARITH_PRICE':
      case 'ASIAN_GEOM_PRICE': {
        if (!position.strike || !position.payoffParams?.averagingWindows?.[0]) {
          throw new Error('Strike and averaging window required for Asian options');
        }
        
        const avgWindow = position.payoffParams.averagingWindows[0];
        const asianParams: AsianParams = {
          spot,
          strike: position.strike,
          timeToMaturity,
          riskFreeRate: rate,
          dividendYield: dividend,
          volatility: vol,
          optionType: 'CALL', // Simplified
          averagingType: position.productType === 'ASIAN_ARITH_PRICE' ? 'ARITHMETIC' : 'GEOMETRIC',
          averagingPeriod: {
            start: this.calculateTimeToMaturity(avgWindow.startDate),
            end: this.calculateTimeToMaturity(avgWindow.endDate)
          },
          observationFrequency: 'DAILY'
        };
        
        return monteCarloAsianOption(asianParams, {
          numPaths: this.config.numPaths,
          numSteps: this.config.numTimeSteps,
          seed: this.config.seed
        });
      }

      case 'LOOKBACK_FIXED':
      case 'LOOKBACK_FLOATING': {
        const lookbackParams: LookbackParams = {
          spot,
          strike: position.strike || spot, // Default to ATM if no strike
          timeToMaturity,
          riskFreeRate: rate,
          dividendYield: dividend,
          volatility: vol,
          optionType: 'CALL', // Simplified
          lookbackType: position.productType === 'LOOKBACK_FIXED' ? 'FIXED_STRIKE' : 'FLOATING_STRIKE',
          extremeType: 'MAX' // Simplified
        };
        
        return monteCarloLookbackOption(lookbackParams, {
          numPaths: this.config.numPaths,
          numSteps: this.config.numTimeSteps,
          seed: this.config.seed
        });
      }

      case 'BASKET':
      case 'BEST_OF':
      case 'WORST_OF': {
        if (!position.legs || position.legs.length < 2) {
          throw new Error('Multiple legs required for basket options');
        }
        
        const basketParams: BasketParams = {
          spots: position.legs.map(leg => spot),
          weights: position.payoffParams?.basketWeights?.map(w => w.weight) || position.legs.map(() => 1),
          strike: position.strike || 0,
          timeToMaturity,
          riskFreeRates: position.legs.map(() => rate),
          dividendYields: position.legs.map(leg => dividend),
          volatilities: position.legs.map(leg => vol),
          correlationMatrix: this.generateIdentityMatrix(position.legs.length),
          optionType: 'CALL', // Simplified
          basketType: position.productType === 'BEST_OF' ? 'BEST_OF' : 
                     position.productType === 'WORST_OF' ? 'WORST_OF' : 'WEIGHTED_SUM',
          currencies: position.legs.map(leg => leg.underlying.currency)
        };
        
        return monteCarloBasketOption(basketParams, {
          numPaths: this.config.numPaths,
          numSteps: this.config.numTimeSteps,
          seed: this.config.seed
        });
      }

      default:
        throw new Error(`Pricing not implemented for product type: ${position.productType}`);
    }
  }

  /**
   * Calculate time to maturity in years
   */
  private calculateTimeToMaturity(maturityDate: Date): number {
    const now = new Date();
    const diffMs = maturityDate.getTime() - now.getTime();
    return Math.max(0, diffMs / (365.25 * 24 * 60 * 60 * 1000));
  }

  /**
   * Get spot price from market data
   */
  private getSpotPrice(market: Market, ticker: string): number | null {
    const quote = market.spots.find(s => s.ticker === ticker);
    return quote?.spot || null;
  }

  /**
   * Get implied volatility from market data
   */
  private getImpliedVolatility(market: Market, ticker: string, maturity: Date): number | null {
    const surface = market.volSurfaces.find(s => s.ticker === ticker);
    if (!surface) return null;

    const timeToMaturity = this.calculateTimeToMaturity(maturity);
    const tenor = this.timeToTenorString(timeToMaturity);
    
    // Find ATM volatility for the tenor
    const atmPoint = surface.points.find(p => 
      p.tenor === tenor && 
      (p.moneyness ? Math.abs(p.moneyness - 1.0) < 0.01 : true)
    );

    return atmPoint?.impliedVol || surface.atmVol || null;
  }

  /**
   * Get risk-free rate from market data
   */
  private getRiskFreeRate(market: Market, currency: string): number | null {
    const curve = market.rateCurves.find(c => c.currency === currency);
    if (!curve || curve.points.length === 0) return null;

    // Return short-term rate (simplified)
    const shortTermPoint = curve.points.find(p => p.tenor === '3M') || curve.points[0];
    return shortTermPoint.rate;
  }

  /**
   * Get dividend yield from market data
   */
  private getDividendYield(market: Market, ticker: string): number | null {
    const curve = market.dividendCurves.find(c => c.ticker === ticker);
    return curve?.yieldEstimate || 0; // Default to 0 if no dividend data
  }

  /**
   * Generate identity matrix for correlation
   */
  private generateIdentityMatrix(size: number): number[][] {
    const matrix: number[][] = [];
    for (let i = 0; i < size; i++) {
      matrix[i] = [];
      for (let j = 0; j < size; j++) {
        matrix[i][j] = i === j ? 1 : 0;
      }
    }
    return matrix;
  }

  /**
   * Get correlation matrix for a set of tickers
   */
  private getCorrelationMatrix(market: Market, tickers: string[]): number[][] {
    const n = tickers.length;
    const matrix = Array(n).fill(null).map(() => Array(n).fill(0));
    
    // Initialize diagonal
    for (let i = 0; i < n; i++) {
      matrix[i][i] = 1;
    }
    
    // Fill correlations
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const corr = market.correlations.find(c => 
          (c.asset1 === tickers[i] && c.asset2 === tickers[j]) ||
          (c.asset1 === tickers[j] && c.asset2 === tickers[i])
        );
        
        const correlation = corr?.correlation || 0.3; // Default correlation
        matrix[i][j] = correlation;
        matrix[j][i] = correlation;
      }
    }
    
    return matrix;
  }

  /**
   * Convert time to maturity to tenor string
   */
  private timeToTenorString(timeToMaturity: number): string {
    if (timeToMaturity < 1/12) return '1W';
    if (timeToMaturity < 0.25) return '1M';
    if (timeToMaturity < 0.5) return '3M';
    if (timeToMaturity < 1) return '6M';
    if (timeToMaturity < 2) return '1Y';
    if (timeToMaturity < 5) return '2Y';
    return '5Y';
  }

  /**
   * Get pricing model name for product type
   */
  private getPricingModelName(productType: string): string {
    const modelMap: Record<string, string> = {
      'VANILLA_EU': 'Black-Scholes',
      'VANILLA_AM': 'Binomial Tree',
      'BARRIER_UP_AND_OUT': 'Barrier MC',
      'BARRIER_DOWN_AND_OUT': 'Barrier MC',
      'BARRIER_UP_AND_IN': 'Barrier MC',
      'BARRIER_DOWN_AND_IN': 'Barrier MC',
      'ASIAN_ARITH_PRICE': 'Asian MC',
      'ASIAN_GEOM_PRICE': 'Asian MC',
      'LOOKBACK_FIXED': 'Lookback MC',
      'LOOKBACK_FLOATING': 'Lookback MC',
      'BASKET': 'Basket MC',
      'BEST_OF': 'Rainbow MC',
      'WORST_OF': 'Rainbow MC'
    };
    
    return modelMap[productType] || 'Generic MC';
  }

  /**
   * Calculate P&L attribution (simplified implementation)
   */
  private async calculatePnlAttribution(position: Position, currentMetrics: any): Promise<any> {
    // This would require previous day's metrics to calculate attribution
    // For now, return a placeholder structure
    return {
      deltaContrib: 0,
      gammaContrib: 0,
      thetaContrib: 0,
      rhoContrib: 0,
      vegaContrib: 0,
      vannaContrib: 0,
      volgaContrib: 0,
      residual: 0,
      totalPnl: 0,
      explainedRatio: 1,
      period: {
        start: new Date(),
        end: new Date()
      }
    };
  }

  /**
   * Calculate VaR and Expected Shortfall (simplified implementation)
   */
  private async calculateVarEs(position: Position, market: Market, pricingResult: any): Promise<any> {
    // Simplified delta-normal VaR calculation
    const spot = this.getSpotPrice(market, position.underlying.ticker) || 0;
    const vol = this.getImpliedVolatility(market, position.underlying.ticker, position.maturity) || 0;
    
    const portfolioVol = Math.abs(pricingResult.delta * position.quantity) * spot * vol / Math.sqrt(252);
    const var95 = portfolioVol * 1.645; // 95% VaR
    const es95 = portfolioVol * 2.063; // 95% ES (normal distribution)

    return {
      method: 'DELTA_NORMAL',
      horizon: this.config.varHorizon,
      confidenceLevel: this.config.varConfidence,
      var: var95,
      expectedShortfall: es95,
      portfolioVol
    };
  }

  /**
   * Check barrier status for barrier options
   */
  private async checkBarrierStatus(position: Position, market: Market): Promise<any> {
    if (!position.payoffParams?.barriers) return [];

    const spot = this.getSpotPrice(market, position.underlying.ticker);
    if (!spot) return [];

    return position.payoffParams.barriers.map(barrier => ({
      barrierLevel: barrier.level,
      currentDistance: spot - barrier.level,
      distancePercent: (spot - barrier.level) / barrier.level,
      touchProbability: this.estimateTouchProbability(spot, barrier.level, position.maturity),
      lastChecked: new Date(),
      hasBeenTouched: false,
      isCloseToBarrier: Math.abs(spot - barrier.level) / barrier.level < 0.05
    }));
  }

  /**
   * Estimate barrier touch probability (simplified)
   */
  private estimateTouchProbability(spot: number, barrier: number, maturity: Date): number {
    const timeToMaturity = this.calculateTimeToMaturity(maturity);
    const distance = Math.abs(Math.log(barrier / spot));
    
    // Simplified probability calculation
    return Math.min(0.99, distance / (0.2 * Math.sqrt(timeToMaturity)));
  }

  /**
   * Generate hedge suggestions (simplified implementation)
   */
  private async generateHedgeSuggestions(position: Position, pricingResult: any, market: Market): Promise<any[]> {
    const suggestions = [];
    
    // Delta hedge suggestion
    if (Math.abs(pricingResult.delta * position.quantity) > 1000) {
      suggestions.push({
        id: `delta_hedge_${position.id}`,
        type: 'DELTA',
        description: `Hedge delta exposure of ${(pricingResult.delta * position.quantity).toFixed(0)}`,
        instrument: {
          ticker: position.underlying.ticker,
          productType: 'VANILLA_EU',
          quantity: -pricingResult.delta * position.quantity
        },
        deltaImpact: -pricingResult.delta * position.quantity,
        estimatedCost: Math.abs(pricingResult.delta * position.quantity) * 0.01, // 1% of notional
        confidence: 0.9,
        priority: 'HIGH'
      });
    }

    // Gamma hedge suggestion
    if (Math.abs(pricingResult.gamma * position.quantity) > 100) {
      suggestions.push({
        id: `gamma_hedge_${position.id}`,
        type: 'GAMMA',
        description: `Hedge gamma exposure of ${(pricingResult.gamma * position.quantity).toFixed(0)}`,
        instrument: {
          ticker: position.underlying.ticker,
          productType: 'VANILLA_EU',
          strike: position.strike,
          maturity: position.maturity,
          quantity: -pricingResult.gamma * position.quantity / 2 // Simplified
        },
        gammaImpact: -pricingResult.gamma * position.quantity / 2,
        estimatedCost: Math.abs(pricingResult.gamma * position.quantity) * 0.005,
        confidence: 0.7,
        priority: 'MEDIUM'
      });
    }

    return suggestions;
  }

  /**
   * Calculate portfolio-level risk aggregation
   */
  async calculatePortfolioRisk(positions: Position[], market: Market): Promise<any> {
    const positionRisks = await Promise.all(
      positions.map(position => this.calculatePositionRisk(position, market))
    );

    // Aggregate Greeks
    const netDelta = positionRisks.reduce((sum, risk) => 
      sum + (risk.primaryGreeks.delta * (positions.find(p => p.id === risk.positionId)?.quantity || 0)), 0);
    
    const netGamma = positionRisks.reduce((sum, risk) => 
      sum + (risk.primaryGreeks.gamma * (positions.find(p => p.id === risk.positionId)?.quantity || 0)), 0);
    
    const netVega = positionRisks.reduce((sum, risk) => 
      sum + (risk.primaryGreeks.vega * (positions.find(p => p.id === risk.positionId)?.quantity || 0)), 0);
    
    const netTheta = positionRisks.reduce((sum, risk) => 
      sum + (risk.primaryGreeks.theta * (positions.find(p => p.id === risk.positionId)?.quantity || 0)), 0);
    
    const netRho = positionRisks.reduce((sum, risk) => 
      sum + (risk.primaryGreeks.rho * (positions.find(p => p.id === risk.positionId)?.quantity || 0)), 0);

    // Portfolio VaR (simplified - assumes independence)
    const individualVars = positionRisks.map(risk => risk.varEs?.var || 0);
    const portfolioVar = Math.sqrt(individualVars.reduce((sum, var_) => sum + var_ * var_, 0));

    // Risk breakdown by book
    const riskByBook: Record<string, any> = {};
    positions.forEach((position, i) => {
      const risk = positionRisks[i];
      if (!riskByBook[position.book]) {
        riskByBook[position.book] = { netDelta: 0, netGamma: 0, netVega: 0, var95: 0 };
      }
      
      riskByBook[position.book].netDelta += risk.primaryGreeks.delta * position.quantity;
      riskByBook[position.book].netGamma += risk.primaryGreeks.gamma * position.quantity;
      riskByBook[position.book].netVega += risk.primaryGreeks.vega * position.quantity;
      riskByBook[position.book].var95 += risk.varEs?.var || 0;
    });

    return {
      portfolioId: 'main',
      asOf: new Date(),
      netDelta,
      netGamma,
      netTheta,
      netRho,
      netVega,
      portfolioVar: {
        method: 'DELTA_NORMAL',
        horizon: 1,
        confidenceLevel: 0.95,
        var: portfolioVar,
        expectedShortfall: portfolioVar * 1.28
      },
      riskByBook,
      riskByProductType: {},
      riskByUnderlying: {}
    };
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<RiskConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }
}

