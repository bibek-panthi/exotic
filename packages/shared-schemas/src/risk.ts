import { z } from 'zod';
import { VarMethod } from './taxonomy';

/**
 * Primary Greeks (first-order sensitivities)
 */
export const PrimaryGreeks = z.object({
  delta: z.number(),
  gamma: z.number(),
  theta: z.number(),
  rho: z.number(),
  vega: z.number()
});

export type PrimaryGreeks = z.infer<typeof PrimaryGreeks>;

/**
 * Higher-order Greeks (cross-sensitivities)
 */
export const HigherOrderGreeks = z.object({
  vanna: z.number(), // d²V/dS/dσ
  volga: z.number(), // d²V/dσ² (also called vomma)
  speed: z.number(), // d³V/dS³
  charm: z.number(), // d²V/dS/dt
  color: z.number(), // d³V/dS²/dt
  ultima: z.number().optional(), // d³V/dσ³
  zomma: z.number().optional(), // d³V/dS/dσ²
  dvegaDtime: z.number().optional() // dVega/dt
});

export type HigherOrderGreeks = z.infer<typeof HigherOrderGreeks>;

/**
 * Smile metrics and volatility structure analysis
 */
export const SmileMetrics = z.object({
  atmVol: z.number().positive(),
  skew25Delta: z.number(), // 25-delta skew
  skew10Delta: z.number(), // 10-delta skew
  butterfly25Delta: z.number(), // 25-delta butterfly
  butterfly10Delta: z.number(), // 10-delta butterfly
  riskReversal25: z.number(), // 25-delta risk reversal
  riskReversal10: z.number(), // 10-delta risk reversal
  
  // Term structure metrics
  termStructureSlope: z.number().optional(),
  volOfVol: z.number().optional(),
  
  // Model-specific
  impliedSkewness: z.number().optional(),
  impliedKurtosis: z.number().optional()
});

export type SmileMetrics = z.infer<typeof SmileMetrics>;

/**
 * P&L attribution breakdown
 */
export const PnlAttribution = z.object({
  // Primary contributions
  deltaContrib: z.number(),
  gammaContrib: z.number(),
  thetaContrib: z.number(),
  rhoContrib: z.number(),
  vegaContrib: z.number(),
  
  // Cross-gamma contributions
  vannaContrib: z.number(),
  volgaContrib: z.number(),
  
  // Higher-order
  speedContrib: z.number().optional(),
  charmContrib: z.number().optional(),
  colorContrib: z.number().optional(),
  
  // Residual (unexplained)
  residual: z.number(),
  
  // Total P&L
  totalPnl: z.number(),
  
  // Decomposition metadata
  explainedRatio: z.number(), // (total - residual) / total
  period: z.object({
    start: z.date(),
    end: z.date()
  })
});

export type PnlAttribution = z.infer<typeof PnlAttribution>;

/**
 * VaR and Expected Shortfall metrics
 */
export const VarEs = z.object({
  method: VarMethod,
  horizon: z.number().positive(), // days
  confidenceLevel: z.number().min(0.5).max(0.999), // e.g., 0.95, 0.99
  
  // Results
  var: z.number(),
  expectedShortfall: z.number(),
  
  // Method-specific details
  portfolioVol: z.number().optional(), // for delta-normal
  correlationAdjustment: z.number().optional(),
  
  // Historical method
  historicalPeriod: z.number().optional(), // days of history used
  
  // Monte Carlo method
  numSimulations: z.number().optional(),
  convergenceError: z.number().optional(),
  
  // Backtesting
  backtestViolations: z.number().optional(),
  backtestPeriod: z.number().optional()
});

export type VarEs = z.infer<typeof VarEs>;

/**
 * Scenario result for stress testing
 */
export const ScenarioResult = z.object({
  scenarioName: z.string(),
  description: z.string().optional(),
  
  // Market shocks applied
  shocks: z.record(z.number()), // ticker -> shock amount
  
  // Results
  pnlImpact: z.number(),
  newPrice: z.number(),
  newGreeks: PrimaryGreeks.optional(),
  
  // Risk metrics under scenario
  newVar: z.number().optional(),
  
  // Relative impact
  pnlPercent: z.number(), // % of current position value
  
  timestamp: z.date().default(() => new Date())
});

export type ScenarioResult = z.infer<typeof ScenarioResult>;

/**
 * Barrier monitoring status
 */
export const BarrierStatus = z.object({
  barrierLevel: z.number(),
  currentDistance: z.number(), // current spot - barrier
  distancePercent: z.number(), // distance as % of barrier
  
  // Probability estimates
  touchProbability: z.number().min(0).max(1),
  timeToTouch: z.number().optional(), // expected days
  
  // Monitoring details
  lastChecked: z.date(),
  hasBeenTouched: z.boolean().default(false),
  touchDate: z.date().optional(),
  
  // Risk alerts
  isCloseToBarrier: z.boolean(), // within 5% typically
  alertThreshold: z.number().default(0.05)
});

export type BarrierStatus = z.infer<typeof BarrierStatus>;

/**
 * Hedge suggestion
 */
export const HedgeSuggestion = z.object({
  id: z.string(),
  type: z.enum(['DELTA', 'GAMMA', 'VEGA', 'THETA', 'CORRELATION']),
  description: z.string(),
  
  // Hedge instrument
  instrument: z.object({
    ticker: z.string(),
    productType: z.string(),
    strike: z.number().optional(),
    maturity: z.date().optional(),
    quantity: z.number()
  }),
  
  // Expected impact
  deltaImpact: z.number().optional(),
  gammaImpact: z.number().optional(),
  vegaImpact: z.number().optional(),
  thetaImpact: z.number().optional(),
  
  // Cost estimates
  estimatedCost: z.number(),
  bidAskSpread: z.number().optional(),
  
  // Confidence and priority
  confidence: z.number().min(0).max(1), // 0-1 confidence score
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
  
  // Implementation notes
  notes: z.string().optional(),
  risks: z.array(z.string()).optional()
});

export type HedgeSuggestion = z.infer<typeof HedgeSuggestion>;

/**
 * Complete risk metrics for a position
 */
export const RiskMetrics = z.object({
  positionId: z.string(),
  asOf: z.date(),
  
  // Current valuation
  price: z.number(),
  marketValue: z.number(),
  unrealizedPnl: z.number().optional(),
  realizedPnl: z.number().optional(),
  
  // Primary Greeks
  primaryGreeks: PrimaryGreeks,
  
  // Higher-order Greeks
  higherOrderGreeks: HigherOrderGreeks.optional(),
  
  // Smile analysis
  smileMetrics: SmileMetrics.optional(),
  
  // P&L attribution
  pnlAttribution: PnlAttribution.optional(),
  
  // Risk measures
  varEs: VarEs.optional(),
  
  // Scenario results
  stressResults: z.array(ScenarioResult).optional(),
  
  // Barrier monitoring
  barrierStatus: z.array(BarrierStatus).optional(),
  
  // Hedge suggestions
  hedgeSuggestions: z.array(HedgeSuggestion).optional(),
  
  // Model details
  pricingModel: z.string().optional(),
  modelParameters: z.record(z.any()).optional(),
  
  // Computation metadata
  computationTime: z.number().optional(), // milliseconds
  numSimulations: z.number().optional(),
  convergenceError: z.number().optional(),
  
  // Warnings and alerts
  warnings: z.array(z.string()).optional(),
  alerts: z.array(z.object({
    level: z.enum(['INFO', 'WARNING', 'ERROR']),
    message: z.string(),
    timestamp: z.date().default(() => new Date())
  })).optional()
});

export type RiskMetrics = z.infer<typeof RiskMetrics>;

/**
 * Portfolio-level risk aggregation
 */
export const PortfolioRisk = z.object({
  portfolioId: z.string(),
  asOf: z.date(),
  
  // Aggregated Greeks
  netDelta: z.number(),
  netGamma: z.number(),
  netTheta: z.number(),
  netRho: z.number(),
  netVega: z.number(),
  
  // Portfolio VaR/ES
  portfolioVar: VarEs,
  
  // Concentration risk
  largestPosition: z.number(), // % of portfolio
  top10Concentration: z.number(), // % in top 10 positions
  
  // Risk breakdown by dimension
  riskByBook: z.record(z.object({
    netDelta: z.number(),
    netGamma: z.number(),
    netVega: z.number(),
    var95: z.number()
  })),
  
  riskByProductType: z.record(z.object({
    count: z.number(),
    netDelta: z.number(),
    netGamma: z.number(),
    netVega: z.number(),
    marketValue: z.number()
  })),
  
  riskByUnderlying: z.record(z.object({
    netDelta: z.number(),
    netGamma: z.number(),
    netVega: z.number(),
    exposure: z.number()
  })),
  
  // Stress test results
  worstCaseScenario: ScenarioResult.optional(),
  stressSummary: z.array(z.object({
    scenarioName: z.string(),
    pnlImpact: z.number(),
    rank: z.number()
  })).optional(),
  
  // Portfolio-level alerts
  limitBreaches: z.array(z.object({
    limitType: z.string(),
    currentValue: z.number(),
    limit: z.number(),
    severity: z.enum(['WARNING', 'BREACH'])
  })).optional()
});

export type PortfolioRisk = z.infer<typeof PortfolioRisk>;

/**
 * Risk computation configuration
 */
export const RiskConfig = z.object({
  // Monte Carlo settings
  numPaths: z.number().positive().default(100000),
  numTimeSteps: z.number().positive().default(252),
  antithetic: z.boolean().default(true),
  controlVariates: z.boolean().default(false),
  seed: z.number().optional(),
  
  // Greeks computation
  bumpSize: z.object({
    spot: z.number().default(0.01), // 1%
    vol: z.number().default(0.01), // 1 vol point
    rate: z.number().default(0.0001), // 1 bp
    time: z.number().default(1/365) // 1 day
  }),
  
  // VaR settings
  varHorizon: z.number().default(1), // days
  varConfidence: z.number().default(0.95),
  varMethod: VarMethod.default('DELTA_NORMAL'),
  
  // Performance settings
  useParallelComputation: z.boolean().default(true),
  maxWorkers: z.number().positive().default(4),
  
  // Numerical tolerances
  convergenceTolerance: z.number().default(1e-6),
  maxIterations: z.number().default(1000),
  
  // Barrier monitoring
  barrierCheckFrequency: z.enum(['CONTINUOUS', 'HOURLY', 'DAILY']).default('CONTINUOUS'),
  barrierAlertThreshold: z.number().default(0.05) // 5%
});

export type RiskConfig = z.infer<typeof RiskConfig>;

