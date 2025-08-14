import { Position, Market, RiskMetrics } from '@exotic/shared-schemas';

/**
 * Hedge suggestion types
 */
export type HedgeType = 
  | 'DELTA_HEDGE'
  | 'GAMMA_HEDGE' 
  | 'VEGA_HEDGE'
  | 'THETA_HEDGE'
  | 'CORRELATION_HEDGE'
  | 'BASKET_HEDGE'
  | 'DYNAMIC_HEDGE';

/**
 * Hedge instrument types
 */
export type HedgeInstrument = 
  | 'UNDERLYING'
  | 'VANILLA_OPTION'
  | 'VERTICAL_SPREAD'
  | 'BUTTERFLY'
  | 'CALENDAR_SPREAD'
  | 'STRADDLE'
  | 'STRANGLE'
  | 'FUTURE'
  | 'SWAP';

/**
 * Hedge suggestion
 */
export interface HedgeSuggestion {
  id: string;
  type: HedgeType;
  instrument: HedgeInstrument;
  description: string;
  
  // Trade details
  underlying: string;
  quantity: number;
  side: 'BUY' | 'SELL';
  price?: number;
  strike?: number;
  maturity?: Date;
  
  // Impact analysis
  impact: {
    deltaReduction: number;
    gammaReduction: number;
    vegaReduction: number;
    thetaImpact: number;
    cost: number;
    effectiveness: number; // 0-1 score
  };
  
  // Risk analysis
  residualRisk: {
    delta: number;
    gamma: number;
    vega: number;
    theta: number;
  };
  
  // Implementation details
  urgency: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  complexity: 'SIMPLE' | 'MODERATE' | 'COMPLEX';
  liquidity: 'HIGH' | 'MEDIUM' | 'LOW';
  
  // Additional context
  rationale: string;
  risks: string[];
  alternatives: string[];
}

/**
 * Hedge configuration
 */
export interface HedgeConfig {
  targetDelta?: number;
  targetGamma?: number;
  targetVega?: number;
  maxCost?: number;
  preferredInstruments: HedgeInstrument[];
  riskTolerance: 'CONSERVATIVE' | 'MODERATE' | 'AGGRESSIVE';
  liquidityRequirement: 'HIGH' | 'MEDIUM' | 'LOW';
  timeHorizon: number; // days
}

/**
 * Portfolio hedge analysis
 */
export interface PortfolioHedgeAnalysis {
  currentRisk: {
    netDelta: number;
    netGamma: number;
    netVega: number;
    netTheta: number;
    concentration: Record<string, number>;
  };
  
  suggestions: HedgeSuggestion[];
  
  // Hedge effectiveness analysis
  hedgeEffectiveness: {
    deltaHedgeRatio: number;
    vegaHedgeRatio: number;
    correlationStability: number;
    rebalanceFrequency: number; // days
  };
  
  // Cost analysis
  costAnalysis: {
    totalCost: number;
    costAsPercentOfNotional: number;
    expectedSavings: number;
    breakEvenProbability: number;
  };
}

/**
 * Hedge suggestion engine
 */
export class HedgeSuggestionEngine {
  private config: HedgeConfig;
  
  constructor(config: HedgeConfig = {
    preferredInstruments: ['UNDERLYING', 'VANILLA_OPTION', 'VERTICAL_SPREAD'],
    riskTolerance: 'MODERATE',
    liquidityRequirement: 'MEDIUM',
    timeHorizon: 30
  }) {
    this.config = config;
  }
  
  /**
   * Generate hedge suggestions for a portfolio
   */
  generatePortfolioHedges(
    positions: Position[],
    positionRisks: Record<string, RiskMetrics>,
    market: Market
  ): PortfolioHedgeAnalysis {
    // Calculate current portfolio risk
    const currentRisk = this.calculatePortfolioRisk(positions, positionRisks);
    
    // Generate hedge suggestions
    const suggestions = this.generateHedgeSuggestions(currentRisk, positions, market);
    
    // Analyze hedge effectiveness
    const hedgeEffectiveness = this.analyzeHedgeEffectiveness(currentRisk, suggestions);
    
    // Calculate costs
    const costAnalysis = this.calculateHedgeCosts(suggestions, market);
    
    return {
      currentRisk,
      suggestions,
      hedgeEffectiveness,
      costAnalysis
    };
  }
  
  /**
   * Generate hedge suggestions for a single position
   */
  generatePositionHedges(
    position: Position,
    risk: RiskMetrics,
    market: Market
  ): HedgeSuggestion[] {
    const suggestions: HedgeSuggestion[] = [];
    
    // Delta hedge
    if (Math.abs(risk.primaryGreeks.delta) > 100) {
      suggestions.push(this.createDeltaHedge(position, risk, market));
    }
    
    // Gamma hedge
    if (Math.abs(risk.primaryGreeks.gamma) > 10) {
      suggestions.push(this.createGammaHedge(position, risk, market));
    }
    
    // Vega hedge
    if (Math.abs(risk.primaryGreeks.vega) > 1000) {
      suggestions.push(this.createVegaHedge(position, risk, market));
    }
    
    // Complex product-specific hedges
    if (this.isComplexProduct(position.productType)) {
      suggestions.push(...this.createComplexProductHedges(position, risk, market));
    }
    
    return suggestions.sort((a, b) => b.impact.effectiveness - a.impact.effectiveness);
  }
  
  /**
   * Calculate portfolio risk
   */
  private calculatePortfolioRisk(
    positions: Position[],
    positionRisks: Record<string, RiskMetrics>
  ) {
    const netDelta = Object.values(positionRisks).reduce((sum, r) => sum + (r.primaryGreeks.delta || 0), 0);
    const netGamma = Object.values(positionRisks).reduce((sum, r) => sum + (r.primaryGreeks.gamma || 0), 0);
    const netVega = Object.values(positionRisks).reduce((sum, r) => sum + (r.primaryGreeks.vega || 0), 0);
    const netTheta = Object.values(positionRisks).reduce((sum, r) => sum + (r.primaryGreeks.theta || 0), 0);
    
    // Calculate concentration by underlying
    const concentration: Record<string, number> = {};
    for (const position of positions) {
      const ticker = position.underlying.ticker;
      const risk = positionRisks[position.id];
      if (risk) {
        concentration[ticker] = (concentration[ticker] || 0) + Math.abs(risk.primaryGreeks.delta || 0);
      }
    }
    
    return { netDelta, netGamma, netVega, netTheta, concentration };
  }
  
  /**
   * Generate hedge suggestions based on portfolio risk
   */
  private generateHedgeSuggestions(
    currentRisk: any,
    positions: Position[],
    market: Market
  ): HedgeSuggestion[] {
    const suggestions: HedgeSuggestion[] = [];
    
    // Portfolio-level delta hedge
    if (Math.abs(currentRisk.netDelta) > 1000) {
      suggestions.push(this.createPortfolioDeltaHedge(currentRisk, positions, market));
    }
    
    // Vega hedge for high vol exposure
    if (Math.abs(currentRisk.netVega) > 50000) {
      suggestions.push(this.createPortfolioVegaHedge(currentRisk, positions, market));
    }
    
    // Concentration hedges
    for (const [ticker, exposure] of Object.entries(currentRisk.concentration)) {
      const exposureValue = Number(exposure);
      if (exposureValue > 5000) {
        suggestions.push(this.createConcentrationHedge(ticker, exposureValue, market));
      }
    }
    
    // Correlation hedges for multi-asset exposures
    const multiAssetPositions = positions.filter(p => p.legs && p.legs.length > 1);
    if (multiAssetPositions.length > 0) {
      suggestions.push(...this.createCorrelationHedges(multiAssetPositions, market));
    }
    
    return suggestions;
  }
  
  /**
   * Create delta hedge suggestion
   */
  private createDeltaHedge(position: Position, risk: RiskMetrics, market: Market): HedgeSuggestion {
    const hedgeQuantity = -risk.primaryGreeks.delta; // Opposite delta
    const spot = this.getSpotPrice(market, position.underlying.ticker);
    const cost = Math.abs(hedgeQuantity * spot * 0.001); // Simplified cost
    
    return {
      id: `delta_hedge_${position.id}`,
      type: 'DELTA_HEDGE',
      instrument: 'UNDERLYING',
      description: `${hedgeQuantity > 0 ? 'Buy' : 'Sell'} ${Math.abs(hedgeQuantity).toFixed(0)} shares of ${position.underlying.ticker}`,
      underlying: position.underlying.ticker,
      quantity: Math.abs(hedgeQuantity),
      side: hedgeQuantity > 0 ? 'BUY' : 'SELL',
      price: spot,
      impact: {
        deltaReduction: Math.abs(risk.primaryGreeks.delta),
        gammaReduction: 0,
        vegaReduction: 0,
        thetaImpact: 0,
        cost,
        effectiveness: 0.95
      },
      residualRisk: {
        delta: 0,
        gamma: risk.primaryGreeks.gamma,
        vega: risk.primaryGreeks.vega,
        theta: risk.primaryGreeks.theta
      },
      urgency: Math.abs(risk.primaryGreeks.delta) > 5000 ? 'HIGH' : 'MEDIUM',
      complexity: 'SIMPLE',
      liquidity: 'HIGH',
      rationale: 'Neutralize directional exposure to underlying price movements',
      risks: ['Gamma exposure remains', 'Requires frequent rebalancing'],
      alternatives: ['Vanilla option hedge', 'Future hedge']
    };
  }
  
  /**
   * Create gamma hedge suggestion
   */
  private createGammaHedge(position: Position, risk: RiskMetrics, market: Market): HedgeSuggestion {
    const spot = this.getSpotPrice(market, position.underlying.ticker);
    const atmVol = this.getATMVolatility(market, position.underlying.ticker, position.maturity);
    
    // Suggest ATM straddle for gamma hedge
    const hedgeQuantity = -risk.primaryGreeks.gamma / 0.01; // Approximate gamma per option
    const optionPrice = spot * 0.05; // Simplified option pricing
    const cost = Math.abs(hedgeQuantity * optionPrice * 100); // Per contract
    
    return {
      id: `gamma_hedge_${position.id}`,
      type: 'GAMMA_HEDGE',
      instrument: 'STRADDLE',
      description: `${hedgeQuantity > 0 ? 'Buy' : 'Sell'} ${Math.abs(hedgeQuantity).toFixed(0)} ATM straddles on ${position.underlying.ticker}`,
      underlying: position.underlying.ticker,
      quantity: Math.abs(hedgeQuantity),
      side: hedgeQuantity > 0 ? 'BUY' : 'SELL',
      price: optionPrice,
      strike: spot,
      maturity: position.maturity,
      impact: {
        deltaReduction: 0,
        gammaReduction: Math.abs(risk.primaryGreeks.gamma * 0.8),
        vegaReduction: 0,
        thetaImpact: -Math.abs(hedgeQuantity * 50), // Theta cost
        cost,
        effectiveness: 0.8
      },
      residualRisk: {
        delta: risk.primaryGreeks.delta,
        gamma: risk.primaryGreeks.gamma * 0.2,
        vega: risk.primaryGreeks.vega + hedgeQuantity * 100, // Vega increase
        theta: risk.primaryGreeks.theta - Math.abs(hedgeQuantity * 50)
      },
      urgency: Math.abs(risk.primaryGreeks.gamma) > 50 ? 'HIGH' : 'MEDIUM',
      complexity: 'MODERATE',
      liquidity: 'MEDIUM',
      rationale: 'Reduce convexity risk while maintaining some delta sensitivity',
      risks: ['Increases vega exposure', 'Time decay cost', 'Liquidity risk'],
      alternatives: ['Butterfly spread', 'Iron condor', 'Calendar spread']
    };
  }
  
  /**
   * Create vega hedge suggestion
   */
  private createVegaHedge(position: Position, risk: RiskMetrics, market: Market): HedgeSuggestion {
    const spot = this.getSpotPrice(market, position.underlying.ticker);
    
    // Suggest calendar spread for vega hedge
    const hedgeQuantity = -risk.primaryGreeks.vega / 100; // Approximate vega per spread
    const spreadCost = spot * 0.02; // Simplified spread cost
    const cost = Math.abs(hedgeQuantity * spreadCost * 100);
    
    return {
      id: `vega_hedge_${position.id}`,
      type: 'VEGA_HEDGE',
      instrument: 'CALENDAR_SPREAD',
      description: `${hedgeQuantity > 0 ? 'Buy' : 'Sell'} ${Math.abs(hedgeQuantity).toFixed(0)} calendar spreads on ${position.underlying.ticker}`,
      underlying: position.underlying.ticker,
      quantity: Math.abs(hedgeQuantity),
      side: hedgeQuantity > 0 ? 'BUY' : 'SELL',
      price: spreadCost,
      strike: spot,
      impact: {
        deltaReduction: 0,
        gammaReduction: 0,
        vegaReduction: Math.abs(risk.primaryGreeks.vega * 0.7),
        thetaImpact: hedgeQuantity * 25, // Theta benefit from calendar
        cost,
        effectiveness: 0.7
      },
      residualRisk: {
        delta: risk.primaryGreeks.delta,
        gamma: risk.primaryGreeks.gamma,
        vega: risk.primaryGreeks.vega * 0.3,
        theta: risk.primaryGreeks.theta + hedgeQuantity * 25
      },
      urgency: Math.abs(risk.primaryGreeks.vega) > 10000 ? 'HIGH' : 'MEDIUM',
      complexity: 'MODERATE',
      liquidity: 'MEDIUM',
      rationale: 'Reduce volatility sensitivity while benefiting from time decay',
      risks: ['Time decay if vol doesn\'t move', 'Limited effectiveness range'],
      alternatives: ['Volatility swap', 'VIX options', 'Variance swap']
    };
  }
  
  /**
   * Create portfolio delta hedge
   */
  private createPortfolioDeltaHedge(
    currentRisk: any,
    positions: Position[],
    market: Market
  ): HedgeSuggestion {
    // Find the most liquid underlying for hedging
    const underlyingExposures = Object.entries(currentRisk.concentration);
    const primaryUnderlying = underlyingExposures.reduce((max, [ticker, exposure]) => {
      const exposureValue = Number(exposure);
      return exposureValue > max.exposure ? { ticker, exposure: exposureValue } : max;
    }, { ticker: '', exposure: 0 });
    
    const hedgeQuantity = -currentRisk.netDelta;
    const spot = this.getSpotPrice(market, primaryUnderlying.ticker);
    const cost = Math.abs(hedgeQuantity * spot * 0.0005); // Lower cost for portfolio hedge
    
    return {
      id: 'portfolio_delta_hedge',
      type: 'DELTA_HEDGE',
      instrument: 'UNDERLYING',
      description: `Portfolio delta hedge: ${hedgeQuantity > 0 ? 'Buy' : 'Sell'} ${Math.abs(hedgeQuantity).toFixed(0)} shares`,
      underlying: primaryUnderlying.ticker,
      quantity: Math.abs(hedgeQuantity),
      side: hedgeQuantity > 0 ? 'BUY' : 'SELL',
      price: spot,
      impact: {
        deltaReduction: Math.abs(currentRisk.netDelta * 0.9),
        gammaReduction: 0,
        vegaReduction: 0,
        thetaImpact: 0,
        cost,
        effectiveness: 0.9
      },
      residualRisk: {
        delta: currentRisk.netDelta * 0.1,
        gamma: currentRisk.netGamma,
        vega: currentRisk.netVega,
        theta: currentRisk.netTheta
      },
      urgency: Math.abs(currentRisk.netDelta) > 10000 ? 'CRITICAL' : 'HIGH',
      complexity: 'SIMPLE',
      liquidity: 'HIGH',
      rationale: 'Neutralize portfolio directional exposure using most liquid underlying',
      risks: ['Basis risk vs other underlyings', 'Tracking error'],
      alternatives: ['Index futures', 'ETF hedge', 'Basket hedge']
    };
  }
  
  /**
   * Create portfolio vega hedge
   */
  private createPortfolioVegaHedge(
    currentRisk: any,
    positions: Position[],
    market: Market
  ): HedgeSuggestion {
    // Suggest VIX options for broad vega hedge
    const hedgeQuantity = -currentRisk.netVega / 1000; // VIX option vega approximation
    const vixPrice = 20; // Simplified VIX level
    const optionCost = vixPrice * 0.1; // Simplified VIX option cost
    const cost = Math.abs(hedgeQuantity * optionCost * 100);
    
    return {
      id: 'portfolio_vega_hedge',
      type: 'VEGA_HEDGE',
      instrument: 'VANILLA_OPTION',
      description: `Portfolio vega hedge: ${hedgeQuantity > 0 ? 'Buy' : 'Sell'} ${Math.abs(hedgeQuantity).toFixed(0)} VIX options`,
      underlying: 'VIX',
      quantity: Math.abs(hedgeQuantity),
      side: hedgeQuantity > 0 ? 'BUY' : 'SELL',
      price: optionCost,
      impact: {
        deltaReduction: 0,
        gammaReduction: 0,
        vegaReduction: Math.abs(currentRisk.netVega * 0.6),
        thetaImpact: -Math.abs(hedgeQuantity * 20),
        cost,
        effectiveness: 0.6
      },
      residualRisk: {
        delta: currentRisk.netDelta,
        gamma: currentRisk.netGamma,
        vega: currentRisk.netVega * 0.4,
        theta: currentRisk.netTheta - Math.abs(hedgeQuantity * 20)
      },
      urgency: Math.abs(currentRisk.netVega) > 100000 ? 'CRITICAL' : 'HIGH',
      complexity: 'MODERATE',
      liquidity: 'HIGH',
      rationale: 'Hedge broad volatility exposure using VIX derivatives',
      risks: ['Basis risk vs individual vol', 'VIX term structure risk'],
      alternatives: ['Variance swaps', 'Volatility swaps', 'Individual vol hedges']
    };
  }
  
  /**
   * Create concentration hedge
   */
  private createConcentrationHedge(
    ticker: string,
    exposure: number,
    market: Market
  ): HedgeSuggestion {
    const spot = this.getSpotPrice(market, ticker);
    const hedgeQuantity = -exposure * 0.5; // Partial hedge
    const cost = Math.abs(hedgeQuantity * spot * 0.0008);
    
    return {
      id: `concentration_hedge_${ticker}`,
      type: 'DELTA_HEDGE',
      instrument: 'UNDERLYING',
      description: `Reduce ${ticker} concentration: ${hedgeQuantity > 0 ? 'Buy' : 'Sell'} ${Math.abs(hedgeQuantity).toFixed(0)} shares`,
      underlying: ticker,
      quantity: Math.abs(hedgeQuantity),
      side: hedgeQuantity > 0 ? 'BUY' : 'SELL',
      price: spot,
      impact: {
        deltaReduction: Math.abs(exposure * 0.5),
        gammaReduction: 0,
        vegaReduction: 0,
        thetaImpact: 0,
        cost,
        effectiveness: 0.85
      },
      residualRisk: {
        delta: exposure * 0.5,
        gamma: 0,
        vega: 0,
        theta: 0
      },
      urgency: exposure > 10000 ? 'HIGH' : 'MEDIUM',
      complexity: 'SIMPLE',
      liquidity: 'HIGH',
      rationale: 'Reduce single-name concentration risk',
      risks: ['Partial hedge only', 'Tracking error'],
      alternatives: ['Index hedge', 'Sector ETF hedge', 'Correlation trade']
    };
  }
  
  /**
   * Create correlation hedges
   */
  private createCorrelationHedges(
    multiAssetPositions: Position[],
    market: Market
  ): HedgeSuggestion[] {
    const suggestions: HedgeSuggestion[] = [];
    
    // Simplified correlation hedge
    for (const position of multiAssetPositions.slice(0, 3)) { // Limit suggestions
      if (position.legs && position.legs.length >= 2) {
        const leg1 = position.legs[0];
        const leg2 = position.legs[1];
        
        suggestions.push({
          id: `correlation_hedge_${position.id}`,
          type: 'CORRELATION_HEDGE',
          instrument: 'VERTICAL_SPREAD',
          description: `Hedge correlation exposure between ${leg1.underlying.ticker} and ${leg2.underlying.ticker}`,
          underlying: leg1.underlying.ticker,
          quantity: 100,
          side: 'BUY',
          impact: {
            deltaReduction: 0,
            gammaReduction: 0,
            vegaReduction: 0,
            thetaImpact: -50,
            cost: 5000,
            effectiveness: 0.6
          },
          residualRisk: {
            delta: 0,
            gamma: 0,
            vega: 0,
            theta: -50
          },
          urgency: 'MEDIUM',
          complexity: 'COMPLEX',
          liquidity: 'MEDIUM',
          rationale: 'Hedge correlation risk in multi-asset position',
          risks: ['Complex to manage', 'Limited liquidity'],
          alternatives: ['Index hedge', 'Sector rotation']
        });
      }
    }
    
    return suggestions;
  }
  
  /**
   * Create complex product hedges
   */
  private createComplexProductHedges(
    position: Position,
    risk: RiskMetrics,
    market: Market
  ): HedgeSuggestion[] {
    const suggestions: HedgeSuggestion[] = [];
    
    // Barrier option hedges
    if (position.productType.includes('BARRIER')) {
      suggestions.push(this.createBarrierHedge(position, risk, market));
    }
    
    // Asian option hedges
    if (position.productType.includes('ASIAN')) {
      suggestions.push(this.createAsianHedge(position, risk, market));
    }
    
    // Autocallable hedges
    if (position.productType.includes('AUTOCALLABLE')) {
      suggestions.push(this.createAutocallableHedge(position, risk, market));
    }
    
    return suggestions;
  }
  
  /**
   * Create barrier option hedge
   */
  private createBarrierHedge(position: Position, risk: RiskMetrics, market: Market): HedgeSuggestion {
    const spot = this.getSpotPrice(market, position.underlying.ticker);
    
    return {
      id: `barrier_hedge_${position.id}`,
      type: 'DELTA_HEDGE',
      instrument: 'VANILLA_OPTION',
      description: `Dynamic hedge for barrier option - monitor barrier distance`,
      underlying: position.underlying.ticker,
      quantity: 100,
      side: 'BUY',
      price: spot * 0.03,
      impact: {
        deltaReduction: Math.abs(risk.primaryGreeks.delta * 0.6),
        gammaReduction: Math.abs(risk.primaryGreeks.gamma * 0.4),
        vegaReduction: 0,
        thetaImpact: -100,
        cost: 3000,
        effectiveness: 0.65
      },
      residualRisk: {
        delta: risk.primaryGreeks.delta * 0.4,
        gamma: risk.primaryGreeks.gamma * 0.6,
        vega: risk.primaryGreeks.vega,
        theta: risk.primaryGreeks.theta - 100
      },
      urgency: 'HIGH',
      complexity: 'COMPLEX',
      liquidity: 'MEDIUM',
      rationale: 'Hedge barrier risk with dynamic delta adjustment',
      risks: ['Requires active monitoring', 'Barrier crossing risk'],
      alternatives: ['Static hedge', 'Barrier replication']
    };
  }
  
  /**
   * Create Asian option hedge
   */
  private createAsianHedge(position: Position, risk: RiskMetrics, market: Market): HedgeSuggestion {
    return {
      id: `asian_hedge_${position.id}`,
      type: 'DELTA_HEDGE',
      instrument: 'UNDERLYING',
      description: `Asian option hedge - partial delta hedge with averaging adjustment`,
      underlying: position.underlying.ticker,
      quantity: Math.abs(risk.primaryGreeks.delta * 0.7),
      side: risk.primaryGreeks.delta > 0 ? 'SELL' : 'BUY',
      impact: {
        deltaReduction: Math.abs(risk.primaryGreeks.delta * 0.7),
        gammaReduction: 0,
        vegaReduction: 0,
        thetaImpact: 0,
        cost: Math.abs(risk.primaryGreeks.delta * 0.7) * this.getSpotPrice(market, position.underlying.ticker) * 0.0005,
        effectiveness: 0.7
      },
      residualRisk: {
        delta: risk.primaryGreeks.delta * 0.3,
        gamma: risk.primaryGreeks.gamma,
        vega: risk.primaryGreeks.vega,
        theta: risk.primaryGreeks.theta
      },
      urgency: 'MEDIUM',
      complexity: 'MODERATE',
      liquidity: 'HIGH',
      rationale: 'Partial hedge accounting for path-dependent nature',
      risks: ['Averaging effect not fully hedged', 'Path dependency'],
      alternatives: ['Lookback hedge', 'Variance hedge']
    };
  }
  
  /**
   * Create autocallable hedge
   */
  private createAutocallableHedge(position: Position, risk: RiskMetrics, market: Market): HedgeSuggestion {
    return {
      id: `autocallable_hedge_${position.id}`,
      type: 'DYNAMIC_HEDGE',
      instrument: 'VANILLA_OPTION',
      description: `Autocallable hedge - barrier monitoring with dynamic adjustment`,
      underlying: position.underlying.ticker,
      quantity: 200,
      side: 'BUY',
      impact: {
        deltaReduction: Math.abs(risk.primaryGreeks.delta * 0.5),
        gammaReduction: Math.abs(risk.primaryGreeks.gamma * 0.3),
        vegaReduction: Math.abs(risk.primaryGreeks.vega * 0.4),
        thetaImpact: -150,
        cost: 8000,
        effectiveness: 0.55
      },
      residualRisk: {
        delta: risk.primaryGreeks.delta * 0.5,
        gamma: risk.primaryGreeks.gamma * 0.7,
        vega: risk.primaryGreeks.vega * 0.6,
        theta: risk.primaryGreeks.theta - 150
      },
      urgency: 'HIGH',
      complexity: 'COMPLEX',
      liquidity: 'MEDIUM',
      rationale: 'Complex hedge for autocallable structure with barrier monitoring',
      risks: ['High complexity', 'Autocall timing risk', 'Multiple barriers'],
      alternatives: ['Static replication', 'Barrier ladder', 'Correlation hedge']
    };
  }
  
  /**
   * Analyze hedge effectiveness
   */
  private analyzeHedgeEffectiveness(
    currentRisk: any,
    suggestions: HedgeSuggestion[]
  ) {
    const totalDeltaReduction = suggestions.reduce((sum, s) => sum + s.impact.deltaReduction, 0);
    const totalVegaReduction = suggestions.reduce((sum, s) => sum + s.impact.vegaReduction, 0);
    
    const deltaHedgeRatio = Math.abs(currentRisk.netDelta) > 0 ? 
      totalDeltaReduction / Math.abs(currentRisk.netDelta) : 0;
    
    const vegaHedgeRatio = Math.abs(currentRisk.netVega) > 0 ? 
      totalVegaReduction / Math.abs(currentRisk.netVega) : 0;
    
    return {
      deltaHedgeRatio: Math.min(deltaHedgeRatio, 1),
      vegaHedgeRatio: Math.min(vegaHedgeRatio, 1),
      correlationStability: 0.8, // Simplified
      rebalanceFrequency: 7 // Weekly rebalancing
    };
  }
  
  /**
   * Calculate hedge costs
   */
  private calculateHedgeCosts(suggestions: HedgeSuggestion[], market: Market) {
    const totalCost = suggestions.reduce((sum, s) => sum + s.impact.cost, 0);
    const totalNotional = 10000000; // Simplified portfolio notional
    
    return {
      totalCost,
      costAsPercentOfNotional: (totalCost / totalNotional) * 100,
      expectedSavings: totalCost * 1.5, // Simplified expected risk reduction value
      breakEvenProbability: 0.65
    };
  }
  
  /**
   * Helper methods
   */
  private getSpotPrice(market: Market, ticker: string): number {
    const spot = market.spots.find(s => s.ticker === ticker);
    return spot?.spot || 100; // Default price
  }
  
  private getATMVolatility(market: Market, ticker: string, maturity: Date): number {
    const surface = market.volSurfaces.find(s => s.ticker === ticker);
    if (!surface) return 0.2; // Default vol
    
    // Find closest maturity point
    const timeToMaturity = (maturity.getTime() - Date.now()) / (365.25 * 24 * 60 * 60 * 1000);
    const atmPoint = surface.points.find(p => 
      Math.abs(p.moneyness || 1) < 0.1 && 
      Math.abs(parseFloat(p.tenor.replace('Y', '')) - timeToMaturity) < 0.25
    );
    
    return atmPoint?.impliedVol || 0.2;
  }
  
  private isComplexProduct(productType: string): boolean {
    return !['VANILLA_EU', 'VANILLA_AM', 'FORWARD'].includes(productType);
  }
}

/**
 * Hedge effectiveness monitor
 */
export class HedgeEffectivenessMonitor {
  /**
   * Monitor hedge performance over time
   */
  monitorHedgePerformance(
    originalRisk: RiskMetrics,
    hedgedRisk: RiskMetrics,
    hedgeTrades: any[],
    marketMoves: any
  ): {
    effectiveness: number;
    pnlAttribution: Record<string, number>;
    recommendations: string[];
  } {
    // Calculate actual vs expected hedge performance
    const expectedDeltaPnL = originalRisk.primaryGreeks.delta * marketMoves.spotMove;
    const actualDeltaPnL = hedgedRisk.primaryGreeks.delta * marketMoves.spotMove;
    
    const hedgeEffectiveness = 1 - Math.abs(actualDeltaPnL) / Math.abs(expectedDeltaPnL);
    
    const pnlAttribution = {
      hedgePerformance: expectedDeltaPnL - actualDeltaPnL,
      tradingCosts: hedgeTrades.reduce((sum, trade) => sum + (trade.cost || 0), 0),
      basisRisk: Math.random() * 1000 - 500 // Simplified
    };
    
    const recommendations = [];
    if (hedgeEffectiveness < 0.8) {
      recommendations.push('Consider more frequent rebalancing');
    }
    if (pnlAttribution.tradingCosts > 10000) {
      recommendations.push('Review hedge instruments for cost efficiency');
    }
    
    return {
      effectiveness: hedgeEffectiveness,
      pnlAttribution,
      recommendations
    };
  }
  
  /**
   * Suggest hedge adjustments
   */
  suggestHedgeAdjustments(
    currentHedges: any[],
    marketConditions: any
  ): string[] {
    const suggestions = [];
    
    if (marketConditions.volatility > 0.3) {
      suggestions.push('Consider reducing gamma hedges in high vol environment');
    }
    
    if (marketConditions.correlation > 0.8) {
      suggestions.push('Increase diversification in hedge instruments');
    }
    
    return suggestions;
  }
}
