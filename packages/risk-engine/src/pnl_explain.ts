import { Position, Market, RiskMetrics } from '@exotic/shared-schemas';
import { Scenario, PREDEFINED_SCENARIOS } from './scenarios';

/**
 * P&L attribution breakdown
 */
export interface PnLAttribution {
  totalPnL: number;
  explainedPnL: number;
  residualPnL: number;
  explanationRatio: number; // explained / total
  
  // Greek contributions
  deltaContribution: number;
  gammaContribution: number;
  vegaContribution: number;
  thetaContribution: number;
  rhoContribution: number;
  vannaContribution: number;
  volgaContribution: number;
  
  // Market moves
  spotMove: number;
  volMove: number;
  timeDecay: number;
  rateMove: number;
  
  // Cross-gamma effects
  crossGammaContribution: number;
  
  // Higher-order contributions
  speedContribution: number;
  charmContribution: number;
  colorContribution: number;
  
  // Detailed breakdown by risk factor
  riskFactorContributions: Array<{
    factor: string;
    contribution: number;
    percentage: number;
  }>;
}

/**
 * P&L explain configuration
 */
export interface PnLExplainConfig {
  includeHigherOrder: boolean;
  includeCrossGamma: boolean;
  includeCarryEffects: boolean;
  timeHorizon: number; // in days
  confidenceLevel: number; // for residual analysis
  decompositionMethod: 'TAYLOR' | 'FINITE_DIFFERENCE' | 'PATHWISE';
}



/**
 * Scenario result
 */
export interface ScenarioResult {
  scenario: Scenario;
  basePortfolioValue: number;
  stressedPortfolioValue: number;
  pnlImpact: number;
  pnlPercent: number;
  
  // Position-level impacts
  positionImpacts: Array<{
    positionId: string;
    baseMtM: number;
    stressedMtM: number;
    pnlImpact: number;
    contributionToTotal: number;
  }>;
  
  // Risk factor attribution
  factorAttributions: Array<{
    factor: string;
    contribution: number;
    percentage: number;
  }>;
  
  // Greeks under stress
  stressedGreeks: {
    delta: number;
    gamma: number;
    vega: number;
    theta: number;
    rho: number;
  };
}

/**
 * Historical scenario
 */
export interface HistoricalScenario extends Scenario {
  startDate: Date;
  endDate: Date;
  actualMarketMoves: {
    spotMoves: Record<string, number>;
    volMoves: Record<string, number>;
    rateMoves: Record<string, number>;
  };
  historicalPnL?: number; // If available
}

/**
 * P&L Explain Engine
 */
export class PnLExplainEngine {
  private config: PnLExplainConfig;
  
  constructor(config: PnLExplainConfig = {
    includeHigherOrder: true,
    includeCrossGamma: true,
    includeCarryEffects: true,
    timeHorizon: 1,
    confidenceLevel: 0.95,
    decompositionMethod: 'TAYLOR'
  }) {
    this.config = config;
  }
  
  /**
   * Explain P&L for a single position
   */
  explainPositionPnL(
    position: Position,
    previousRisk: RiskMetrics,
    currentRisk: RiskMetrics,
    marketMoves: {
      spotMove: number;
      volMove: number;
      rateMove: number;
      timeDecay: number;
    }
  ): PnLAttribution {
    const totalPnL = currentRisk.price - previousRisk.price;
    
    // First-order Greek contributions
    const deltaContribution = previousRisk.primaryGreeks.delta * marketMoves.spotMove;
    const vegaContribution = previousRisk.primaryGreeks.vega * marketMoves.volMove;
    const thetaContribution = previousRisk.primaryGreeks.theta * marketMoves.timeDecay;
    const rhoContribution = previousRisk.primaryGreeks.rho * marketMoves.rateMove;
    
    // Second-order contributions
    const gammaContribution = 0.5 * previousRisk.primaryGreeks.gamma * 
                             Math.pow(marketMoves.spotMove, 2);
    
    let vannaContribution = 0;
    let volgaContribution = 0;
    let crossGammaContribution = 0;
    let speedContribution = 0;
    let charmContribution = 0;
    let colorContribution = 0;
    
    if (this.config.includeHigherOrder && previousRisk.higherOrderGreeks) {
      vannaContribution = (previousRisk.higherOrderGreeks.vanna || 0) * 
                         marketMoves.spotMove * marketMoves.volMove;
      volgaContribution = 0.5 * (previousRisk.higherOrderGreeks.volga || 0) * 
                         Math.pow(marketMoves.volMove, 2);
      
      if (this.config.includeCrossGamma) {
        crossGammaContribution = this.calculateCrossGammaEffects(
          previousRisk,
          marketMoves
        );
      }
      
      speedContribution = (previousRisk.higherOrderGreeks.speed || 0) * 
                         Math.pow(marketMoves.spotMove, 3) / 6;
      charmContribution = (previousRisk.higherOrderGreeks.charm || 0) * 
                         marketMoves.spotMove * marketMoves.timeDecay;
      colorContribution = (previousRisk.higherOrderGreeks.color || 0) * 
                         marketMoves.timeDecay * marketMoves.volMove;
    }
    
    // Calculate explained P&L
    const explainedPnL = deltaContribution + gammaContribution + vegaContribution + 
                        thetaContribution + rhoContribution + vannaContribution + 
                        volgaContribution + crossGammaContribution + speedContribution + 
                        charmContribution + colorContribution;
    
    const residualPnL = totalPnL - explainedPnL;
    const explanationRatio = Math.abs(totalPnL) > 1e-6 ? explainedPnL / totalPnL : 1;
    
    // Risk factor contributions
    const riskFactorContributions = [
      { factor: 'Spot', contribution: deltaContribution + gammaContribution, percentage: 0 },
      { factor: 'Volatility', contribution: vegaContribution + volgaContribution, percentage: 0 },
      { factor: 'Time', contribution: thetaContribution, percentage: 0 },
      { factor: 'Rates', contribution: rhoContribution, percentage: 0 },
      { factor: 'Cross-Gamma', contribution: crossGammaContribution, percentage: 0 },
      { factor: 'Higher-Order', contribution: speedContribution + charmContribution + colorContribution, percentage: 0 }
    ].map(item => ({
      ...item,
      percentage: Math.abs(totalPnL) > 1e-6 ? (item.contribution / totalPnL) * 100 : 0
    }));
    
    return {
      totalPnL,
      explainedPnL,
      residualPnL,
      explanationRatio,
      deltaContribution,
      gammaContribution,
      vegaContribution,
      thetaContribution,
      rhoContribution,
      vannaContribution,
      volgaContribution,
      crossGammaContribution,
      speedContribution,
      charmContribution,
      colorContribution,
      spotMove: marketMoves.spotMove,
      volMove: marketMoves.volMove,
      timeDecay: marketMoves.timeDecay,
      rateMove: marketMoves.rateMove,
      riskFactorContributions
    };
  }
  
  /**
   * Explain P&L for entire portfolio
   */
  explainPortfolioPnL(
    positions: Position[],
    previousRisks: Record<string, RiskMetrics>,
    currentRisks: Record<string, RiskMetrics>,
    marketMoves: {
      spotMoves: Record<string, number>;
      volMoves: Record<string, number>;
      rateMoves: Record<string, number>;
      timeDecay: number;
    }
  ): {
    totalAttribution: PnLAttribution;
    positionAttributions: Record<string, PnLAttribution>;
    aggregatedByBook: Record<string, PnLAttribution>;
    aggregatedByProductType: Record<string, PnLAttribution>;
  } {
    const positionAttributions: Record<string, PnLAttribution> = {};
    const bookAggregations: Record<string, PnLAttribution[]> = {};
    const productTypeAggregations: Record<string, PnLAttribution[]> = {};
    
    // Calculate position-level P&L explanations
    for (const position of positions) {
      const prevRisk = previousRisks[position.id];
      const currRisk = currentRisks[position.id];
      
      if (!prevRisk || !currRisk) continue;
      
      // Get relevant market moves for this position
      const positionMarketMoves = {
        spotMove: marketMoves.spotMoves[position.underlying.ticker] || 0,
        volMove: marketMoves.volMoves[position.underlying.ticker] || 0,
        rateMove: marketMoves.rateMoves[position.underlying.currency] || 0,
        timeDecay: marketMoves.timeDecay
      };
      
      const attribution = this.explainPositionPnL(
        position,
        prevRisk,
        currRisk,
        positionMarketMoves
      );
      
      positionAttributions[position.id] = attribution;
      
      // Aggregate by book
      if (!bookAggregations[position.book]) {
        bookAggregations[position.book] = [];
      }
      bookAggregations[position.book].push(attribution);
      
      // Aggregate by product type
      if (!productTypeAggregations[position.productType]) {
        productTypeAggregations[position.productType] = [];
      }
      productTypeAggregations[position.productType].push(attribution);
    }
    
    // Aggregate attributions
    const aggregatedByBook = this.aggregateAttributions(bookAggregations);
    const aggregatedByProductType = this.aggregateAttributions(productTypeAggregations);
    
    // Calculate total attribution
    const totalAttribution = this.aggregateAttributions({
      'TOTAL': Object.values(positionAttributions)
    })['TOTAL'];
    
    return {
      totalAttribution,
      positionAttributions,
      aggregatedByBook,
      aggregatedByProductType
    };
  }
  
  /**
   * Run scenario analysis
   */
  runScenarioAnalysis(
    positions: Position[],
    baseRisks: Record<string, RiskMetrics>,
    scenarios: Scenario[],
    marketData: Market
  ): ScenarioResult[] {
    const results: ScenarioResult[] = [];
    
    const basePortfolioValue = Object.values(baseRisks)
      .reduce((sum, risk) => sum + risk.price, 0);
    
    for (const scenario of scenarios) {
      // Apply scenario shocks to market data
      const stressedMarket = this.applyScenarioShocks(marketData, scenario);
      
      // Recalculate risks under stressed market
      const stressedRisks = this.recalculateRisksUnderStress(
        positions,
        stressedMarket,
        scenario
      );
      
      const stressedPortfolioValue = Object.values(stressedRisks)
        .reduce((sum, risk) => sum + risk.price, 0);
      
      const pnlImpact = stressedPortfolioValue - basePortfolioValue;
      const pnlPercent = basePortfolioValue !== 0 ? 
        (pnlImpact / basePortfolioValue) * 100 : 0;
      
      // Calculate position-level impacts
      const positionImpacts = positions.map(position => {
        const baseRisk = baseRisks[position.id];
        const stressedRisk = stressedRisks[position.id];
        const impact = stressedRisk.price - baseRisk.price;
        
        return {
          positionId: position.id,
          baseMtM: baseRisk.price,
          stressedMtM: stressedRisk.price,
          pnlImpact: impact,
          contributionToTotal: pnlImpact !== 0 ? (impact / pnlImpact) * 100 : 0
        };
      });
      
      // Calculate factor attributions
      const factorAttributions = this.calculateScenarioFactorAttributions(
        scenario,
        baseRisks,
        stressedRisks
      );
      
      // Calculate stressed Greeks
      const stressedGreeks = this.aggregateGreeks(Object.values(stressedRisks));
      
      results.push({
        scenario,
        basePortfolioValue,
        stressedPortfolioValue,
        pnlImpact,
        pnlPercent,
        positionImpacts,
        factorAttributions,
        stressedGreeks
      });
    }
    
    return results.sort((a, b) => a.pnlImpact - b.pnlImpact); // Sort by impact
  }
  
  /**
   * Calculate cross-gamma effects
   */
  private calculateCrossGammaEffects(
    risk: RiskMetrics,
    marketMoves: any
  ): number {
    // Simplified cross-gamma calculation
    // In practice, would use full cross-gamma matrix
    return 0.1 * (risk.primaryGreeks.gamma || 0) * 
           marketMoves.spotMove * marketMoves.volMove;
  }
  
  /**
   * Aggregate attributions
   */
  private aggregateAttributions(
    groups: Record<string, PnLAttribution[]>
  ): Record<string, PnLAttribution> {
    const result: Record<string, PnLAttribution> = {};
    
    for (const [key, attributions] of Object.entries(groups)) {
      const totalPnL = attributions.reduce((sum, attr) => sum + attr.totalPnL, 0);
      const explainedPnL = attributions.reduce((sum, attr) => sum + attr.explainedPnL, 0);
      const residualPnL = attributions.reduce((sum, attr) => sum + attr.residualPnL, 0);
      
      const deltaContribution = attributions.reduce((sum, attr) => sum + attr.deltaContribution, 0);
      const gammaContribution = attributions.reduce((sum, attr) => sum + attr.gammaContribution, 0);
      const vegaContribution = attributions.reduce((sum, attr) => sum + attr.vegaContribution, 0);
      const thetaContribution = attributions.reduce((sum, attr) => sum + attr.thetaContribution, 0);
      const rhoContribution = attributions.reduce((sum, attr) => sum + attr.rhoContribution, 0);
      
      result[key] = {
        totalPnL,
        explainedPnL,
        residualPnL,
        explanationRatio: Math.abs(totalPnL) > 1e-6 ? explainedPnL / totalPnL : 1,
        deltaContribution,
        gammaContribution,
        vegaContribution,
        thetaContribution,
        rhoContribution,
        vannaContribution: attributions.reduce((sum, attr) => sum + attr.vannaContribution, 0),
        volgaContribution: attributions.reduce((sum, attr) => sum + attr.volgaContribution, 0),
        crossGammaContribution: attributions.reduce((sum, attr) => sum + attr.crossGammaContribution, 0),
        speedContribution: attributions.reduce((sum, attr) => sum + attr.speedContribution, 0),
        charmContribution: attributions.reduce((sum, attr) => sum + attr.charmContribution, 0),
        colorContribution: attributions.reduce((sum, attr) => sum + attr.colorContribution, 0),
        spotMove: 0, // Aggregated moves don't make sense at portfolio level
        volMove: 0,
        timeDecay: 0,
        rateMove: 0,
        riskFactorContributions: this.aggregateRiskFactorContributions(attributions)
      };
    }
    
    return result;
  }
  
  /**
   * Apply scenario shocks to market data
   */
  private applyScenarioShocks(market: Market, scenario: Scenario): Market {
    const stressedMarket = JSON.parse(JSON.stringify(market)); // Deep copy
    
    // Apply spot shocks
    if (scenario.shocks.spotShocks) {
      for (const spot of stressedMarket.spots) {
        const shock = scenario.shocks.spotShocks[spot.ticker];
        if (shock !== undefined) {
          spot.spot *= (1 + shock / 100);
          if (spot.bid) spot.bid *= (1 + shock / 100);
          if (spot.ask) spot.ask *= (1 + shock / 100);
        }
      }
    }
    
    // Apply volatility shocks
    if (scenario.shocks.volShocks) {
      for (const surface of stressedMarket.volSurfaces) {
        const shock = scenario.shocks.volShocks[surface.ticker];
        if (shock !== undefined) {
          for (const point of surface.points) {
            point.impliedVol += shock;
          }
        }
      }
    }
    
    // Apply rate shocks
    if (scenario.shocks.rateShocks) {
      for (const curve of stressedMarket.rateCurves) {
        const shock = scenario.shocks.rateShocks[curve.currency];
        if (shock !== undefined) {
          for (const point of curve.points) {
            point.rate += shock / 10000; // Convert bps to decimal
          }
        }
      }
    }
    
    return stressedMarket;
  }
  
  /**
   * Recalculate risks under stress (simplified)
   */
  private recalculateRisksUnderStress(
    positions: Position[],
    stressedMarket: Market,
    scenario: Scenario
  ): Record<string, RiskMetrics> {
    // This would typically call the full risk engine
    // For now, return simplified stressed risks
    const stressedRisks: Record<string, RiskMetrics> = {};
    
    for (const position of positions) {
      // Simplified stress calculation using Greeks approximation
      const spotShock = scenario.shocks.spotShocks?.[position.underlying.ticker] || 0;
      const volShock = scenario.shocks.volShocks?.[position.underlying.ticker] || 0;
      const rateShock = scenario.shocks.rateShocks?.[position.underlying.currency] || 0;
      
      // This would be calculated by the full risk engine in practice
      stressedRisks[position.id] = {
        asOf: new Date(),
        positionId: position.id,
        price: 100, // Placeholder
        marketValue: 100, // Placeholder
        primaryGreeks: {
          delta: 0.5,
          vega: 0.2,
          gamma: 0.01,
          theta: -0.05,
          rho: 0.1
        },
        computationTime: 0
      };
    }
    
    return stressedRisks;
  }
  
  /**
   * Calculate scenario factor attributions
   */
  private calculateScenarioFactorAttributions(
    scenario: Scenario,
    baseRisks: Record<string, RiskMetrics>,
    stressedRisks: Record<string, RiskMetrics>
  ): Array<{ factor: string; contribution: number; percentage: number }> {
    // Simplified factor attribution
    return [
      { factor: 'Spot', contribution: 0, percentage: 0 },
      { factor: 'Volatility', contribution: 0, percentage: 0 },
      { factor: 'Rates', contribution: 0, percentage: 0 }
    ];
  }
  
  /**
   * Aggregate Greeks across positions
   */
  private aggregateGreeks(risks: RiskMetrics[]): {
    delta: number;
    gamma: number;
    vega: number;
    theta: number;
    rho: number;
  } {
    return risks.reduce((agg, risk) => ({
      delta: agg.delta + risk.primaryGreeks.delta,
      gamma: agg.gamma + risk.primaryGreeks.gamma,
      vega: agg.vega + risk.primaryGreeks.vega,
      theta: agg.theta + risk.primaryGreeks.theta,
      rho: agg.rho + risk.primaryGreeks.rho
    }), { delta: 0, gamma: 0, vega: 0, theta: 0, rho: 0 });
  }
  
  /**
   * Aggregate risk factor contributions
   */
  private aggregateRiskFactorContributions(
    attributions: PnLAttribution[]
  ): Array<{ factor: string; contribution: number; percentage: number }> {
    const factorMap = new Map<string, number>();
    
    for (const attr of attributions) {
      for (const factor of attr.riskFactorContributions) {
        factorMap.set(factor.factor, (factorMap.get(factor.factor) || 0) + factor.contribution);
      }
    }
    
    const totalContribution = Array.from(factorMap.values()).reduce((sum, val) => sum + Math.abs(val), 0);
    
    return Array.from(factorMap.entries()).map(([factor, contribution]) => ({
      factor,
      contribution,
      percentage: totalContribution > 0 ? (Math.abs(contribution) / totalContribution) * 100 : 0
    }));
  }
}

// Re-export scenarios for convenience
export { PREDEFINED_SCENARIOS };
