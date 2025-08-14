import { z } from 'zod';
import { ProductType, AssetClass, ExerciseType, OptionType, BarrierType, MonitoringType } from './taxonomy';

/**
 * Underlying asset definition
 */
export const Underlying = z.object({
  ticker: z.string().min(1, 'Ticker is required'),
  assetClass: AssetClass,
  currency: z.string().length(3, 'Currency must be 3 characters'),
  exchange: z.string().optional(),
  description: z.string().optional()
});

export type Underlying = z.infer<typeof Underlying>;

/**
 * Barrier specification for barrier options
 */
export const Barrier = z.object({
  level: z.number().positive('Barrier level must be positive'),
  type: BarrierType,
  rebate: z.number().default(0),
  monitoring: MonitoringType.default('CONTINUOUS'),
  observationDates: z.array(z.date()).optional()
});

export type Barrier = z.infer<typeof Barrier>;

/**
 * Averaging window for Asian options
 */
export const AveragingWindow = z.object({
  startDate: z.date(),
  endDate: z.date(),
  frequency: z.enum(['DAILY', 'WEEKLY', 'MONTHLY']).default('DAILY'),
  observationDates: z.array(z.date()).optional()
});

export type AveragingWindow = z.infer<typeof AveragingWindow>;

/**
 * Basket weights for multi-asset products
 */
export const BasketWeight = z.object({
  underlying: z.string(), // ticker reference
  weight: z.number(),
  currency: z.string().length(3).optional()
});

export type BasketWeight = z.infer<typeof BasketWeight>;

/**
 * Coupon schedule for structured notes
 */
export const CouponSchedule = z.object({
  paymentDate: z.date(),
  couponRate: z.number(),
  barrierLevel: z.number().optional(),
  isMemory: z.boolean().default(false),
  accrued: z.number().default(0)
});

export type CouponSchedule = z.infer<typeof CouponSchedule>;

/**
 * Call observation dates for autocallables
 */
export const CallObservation = z.object({
  observationDate: z.date(),
  callLevel: z.number().positive(),
  couponRate: z.number().default(0),
  isTriggered: z.boolean().default(false)
});

export type CallObservation = z.infer<typeof CallObservation>;

/**
 * Comprehensive payoff parameters for all exotic products
 */
export const PayoffParams = z.object({
  // Barrier options
  barriers: z.array(Barrier).optional(),
  
  // Asian options
  averagingWindows: z.array(AveragingWindow).optional(),
  averagingType: z.enum(['ARITHMETIC', 'GEOMETRIC']).optional(),
  
  // Basket options
  basketWeights: z.array(BasketWeight).optional(),
  
  // Digital options
  digitalPayoff: z.number().optional(),
  lowerStrike: z.number().optional(),
  upperStrike: z.number().optional(),
  
  // Structured notes
  couponSchedule: z.array(CouponSchedule).optional(),
  callObservations: z.array(CallObservation).optional(),
  protectionLevel: z.number().optional(),
  participationRate: z.number().default(1),
  
  // Quanto features
  quantoCurrency: z.string().length(3).optional(),
  quantoCorrelation: z.number().min(-1).max(1).optional(),
  
  // Volatility products
  varianceStrike: z.number().optional(),
  volatilityStrike: z.number().optional(),
  realizationPeriod: z.object({
    start: z.date(),
    end: z.date()
  }).optional(),
  
  // Cliquet features
  cliquetResetDates: z.array(z.date()).optional(),
  globalFloor: z.number().optional(),
  globalCap: z.number().optional(),
  localFloor: z.number().optional(),
  localCap: z.number().optional(),
  
  // General features
  knockInRebate: z.number().default(0),
  knockOutRebate: z.number().default(0),
  isReverseKnockIn: z.boolean().default(false),
  
  // Custom parameters (JSON for extensibility)
  customParams: z.record(z.any()).optional()
});

export type PayoffParams = z.infer<typeof PayoffParams>;

/**
 * Individual trade leg for complex structures
 */
export const TradeLeg = z.object({
  id: z.string(),
  underlying: Underlying,
  optionType: OptionType,
  strike: z.number().positive(),
  quantity: z.number(),
  sign: z.enum(['LONG', 'SHORT']),
  premium: z.number().optional(),
  payoffParams: PayoffParams.optional()
});

export type TradeLeg = z.infer<typeof TradeLeg>;

/**
 * Complete position definition
 */
export const Position = z.object({
  id: z.string().min(1, 'Position ID is required'),
  book: z.string().min(1, 'Book is required'),
  desk: z.string().min(1, 'Desk is required'),
  trader: z.string().min(1, 'Trader is required'),
  asOf: z.date(),
  
  // Primary underlying for single-asset products
  underlying: Underlying,
  
  // Product classification
  productType: ProductType,
  
  // Trade details
  quantity: z.number(),
  sign: z.enum(['LONG', 'SHORT']),
  premium: z.number().optional(),
  strike: z.number().positive().optional(),
  maturity: z.date(),
  exerciseType: ExerciseType.optional(),
  
  // Complex structure legs
  legs: z.array(TradeLeg).optional(),
  
  // Payoff parameters
  payoffParams: PayoffParams.optional(),
  
  // Additional metadata
  notes: z.string().optional(),
  counterparty: z.string().optional(),
  tradeDate: z.date().optional(),
  settlementDate: z.date().optional(),
  
  // Risk limits
  deltaLimit: z.number().optional(),
  gammaLimit: z.number().optional(),
  vegaLimit: z.number().optional(),
  
  // Custom fields for extensibility
  customFields: z.record(z.any()).optional()
});

export type Position = z.infer<typeof Position>;

/**
 * Portfolio aggregation
 */
export const Portfolio = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  positions: z.array(Position),
  asOf: z.date(),
  currency: z.string().length(3).default('USD'),
  
  // Portfolio-level limits
  limits: z.object({
    deltaLimit: z.number().optional(),
    gammaLimit: z.number().optional(),
    vegaLimit: z.number().optional(),
    varLimit: z.number().optional(),
    notionalLimit: z.number().optional()
  }).optional()
});

export type Portfolio = z.infer<typeof Portfolio>;

/**
 * Position validation helpers
 */
export const validatePosition = (position: unknown): { success: boolean; errors: string[] } => {
  const result = Position.safeParse(position);
  
  if (result.success) {
    return { success: true, errors: [] };
  }
  
  const errors = result.error.issues.map(issue => 
    `${issue.path.join('.')}: ${issue.message}`
  );
  
  return { success: false, errors };
};

/**
 * Position factory helpers for common product types
 */
export const createVanillaPosition = (params: {
  id: string;
  book: string;
  desk: string;
  trader: string;
  underlying: Underlying;
  optionType: OptionType;
  strike: number;
  maturity: Date;
  quantity: number;
  sign: 'LONG' | 'SHORT';
  exerciseType?: ExerciseType;
}): Position => ({
  ...params,
  asOf: new Date(),
  productType: params.exerciseType === 'AMERICAN' ? 'VANILLA_AM' : 'VANILLA_EU',
  exerciseType: params.exerciseType || 'EUROPEAN'
});

export const createBarrierPosition = (params: {
  id: string;
  book: string;
  desk: string;
  trader: string;
  underlying: Underlying;
  optionType: OptionType;
  strike: number;
  maturity: Date;
  quantity: number;
  sign: 'LONG' | 'SHORT';
  barrierType: BarrierType;
  barrierLevel: number;
  rebate?: number;
  monitoring?: MonitoringType;
}): Position => ({
  ...params,
  asOf: new Date(),
  productType: `BARRIER_${params.barrierType}` as ProductType,
  payoffParams: {
    barriers: [{
      level: params.barrierLevel,
      type: params.barrierType,
      rebate: params.rebate || 0,
      monitoring: params.monitoring || 'CONTINUOUS'
    }],
    participationRate: 1,
    knockInRebate: 0,
    knockOutRebate: 0,
    isReverseKnockIn: false
  }
});

export const createAsianPosition = (params: {
  id: string;
  book: string;
  desk: string;
  trader: string;
  underlying: Underlying;
  optionType: OptionType;
  strike: number;
  maturity: Date;
  quantity: number;
  sign: 'LONG' | 'SHORT';
  averagingType: 'ARITHMETIC' | 'GEOMETRIC';
  averagingStart: Date;
  averagingEnd: Date;
}): Position => ({
  ...params,
  asOf: new Date(),
  productType: params.averagingType === 'ARITHMETIC' ? 'ASIAN_ARITH_PRICE' : 'ASIAN_GEOM_PRICE',
  payoffParams: {
    averagingType: params.averagingType,
    averagingWindows: [{
      startDate: params.averagingStart,
      endDate: params.averagingEnd,
      frequency: 'DAILY'
    }],
    participationRate: 1,
    knockInRebate: 0,
    knockOutRebate: 0,
    isReverseKnockIn: false
  }
});
