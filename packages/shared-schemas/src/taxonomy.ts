import { z } from 'zod';

/**
 * Comprehensive ProductType taxonomy for exotic options and structured notes
 * Extensible registry allows runtime addition of new product types
 */
export const ProductType = z.enum([
  // Vanilla Options
  'VANILLA_EU',
  'VANILLA_AM',
  'BERMUDAN',
  'FORWARD_START',
  'CHOOSER',
  'EXCHANGE_MARGRABE',
  'SPREAD',
  'OUTPERFORMANCE',
  'BEST_OF',
  'WORST_OF',

  // Barrier Options
  'BARRIER_UP_AND_OUT',
  'BARRIER_DOWN_AND_OUT',
  'BARRIER_UP_AND_IN',
  'BARRIER_DOWN_AND_IN',
  'DOUBLE_KNOCK_OUT',
  'DOUBLE_KNOCK_IN',
  'ONE_TOUCH_UP',
  'ONE_TOUCH_DOWN',
  'NO_TOUCH',
  'DOUBLE_ONE_TOUCH',
  'PARISIAN',
  'PARIS_BARRIER',
  'WINDOW_BARRIER',
  'PARTIAL_BARRIER',
  'STEP_BARRIER',
  'SOFT_BARRIER',
  'TURBO',

  // Digital Options
  'DIGITAL_CASH_OR_NOTHING',
  'DIGITAL_ASSET_OR_NOTHING',
  'GAP',
  'DOUBLE_DIGITAL',
  'RANGE_BINARY',
  'LADDER_BINARY',

  // Path-Dependent Options
  'ASIAN_ARITH_PRICE',
  'ASIAN_GEOM_PRICE',
  'ASIAN_AVG_STRIKE',
  'LOOKBACK_FIXED',
  'LOOKBACK_FLOATING',

  // Cliquet Options
  'CLIQUET_FORWARD',
  'CLIQUET_REVERSE',
  'CLIQUET_MONTHLY_RESET',
  'CLIQUET_DIGITAL',
  'CLIQUET_CAPPED',

  // Multi-Asset Options
  'RAINBOW_AVERAGE_OF',
  'BASKET',
  'BASKET_CORRELATION_SENSITIVE',

  // Volatility Products
  'VARIANCE_SWAP',
  'VOLATILITY_SWAP',
  'CORRIDOR_VARIANCE_SWAP',
  'GAMMA_SWAP',
  'CORRELATION_SWAP',
  'COVARIANCE_SWAP',

  // Exotic Path-Dependent
  'PASSPORT',
  'TIMER',
  'RUSSIAN',
  'ISRAELI',
  'SWING',

  // Structured Notes - Autocallables
  'AUTOCALLABLE_STANDARD',
  'AUTOCALLABLE_REVERSE',
  'AUTOCALLABLE_STEP_DOWN',
  'AUTOCALLABLE_STEP_UP',
  'AUTOCALLABLE_PHOENIX',

  // Structured Notes - Convertibles & Notes
  'BARRIER_REVERSE_CONVERTIBLE',
  'REVERSE_CONVERTIBLE',
  'FIXED_COUPON_NOTE',
  'TWIN_WIN',
  'EQUITY_LINKED_NOTE',

  // Structured Notes - Accruals
  'RANGE_ACCRUAL_NOTE',
  'DIGITAL_RANGE_ACCRUAL',
  'TARN',
  'CMS_SPREAD_NOTE',
  'CMS_RANGE_ACCRUAL',
  'STEEPENER_NOTE',

  // FX & Quanto Products
  'DUAL_CURRENCY_NOTE',
  'PRDC',
  'FX_TARF',
  'QUANTO_VANILLA',
  'QUANTO_BARRIER',
  'QUANTO_ASIAN',
  'QUANTO_LOOKBACK',

  // Multi-Asset Structured
  'RAINBOW_WORST_OF_AUTOCALLABLE',
  'RAINBOW_BEST_OF_AUTOCALLABLE',

  // Credit & Other
  'TRS_EXOTIC_LEG',
  'CREDIT_DEFAULT_OPTION',
  'FIRST_TO_DEFAULT',
  'NTH_TO_DEFAULT',

  // Alternative Assets
  'WEATHER_TEMPERATURE',
  'COMMODITY_SPREAD',
  'CARBON_CREDIT_OPTION'
]);

export type ProductType = z.infer<typeof ProductType>;

export const AssetClass = z.enum([
  'EQUITY',
  'FX',
  'RATES',
  'CREDIT',
  'COMMODITY',
  'CRYPTO',
  'WEATHER',
  'OTHER'
]);

export type AssetClass = z.infer<typeof AssetClass>;

export const ExerciseType = z.enum([
  'EUROPEAN',
  'AMERICAN',
  'BERMUDAN'
]);

export type ExerciseType = z.infer<typeof ExerciseType>;

export const OptionType = z.enum([
  'CALL',
  'PUT'
]);

export type OptionType = z.infer<typeof OptionType>;

export const BarrierType = z.enum([
  'UP_AND_OUT',
  'DOWN_AND_OUT',
  'UP_AND_IN',
  'DOWN_AND_IN',
  'DOUBLE_KNOCK_OUT',
  'DOUBLE_KNOCK_IN'
]);

export type BarrierType = z.infer<typeof BarrierType>;

export const MonitoringType = z.enum([
  'CONTINUOUS',
  'DISCRETE',
  'WINDOW'
]);

export type MonitoringType = z.infer<typeof MonitoringType>;

export const VarMethod = z.enum([
  'DELTA_NORMAL',
  'HISTORICAL',
  'FULL_REVAL_MC'
]);

export type VarMethod = z.infer<typeof VarMethod>;

/**
 * Registry for custom product types - allows runtime extension
 */
export class ProductTypeRegistry {
  private static customTypes = new Set<string>();

  static register(productType: string): void {
    this.customTypes.add(productType);
  }

  static isValid(productType: string): boolean {
    return ProductType.safeParse(productType).success || this.customTypes.has(productType);
  }

  static getAllTypes(): string[] {
    return [...ProductType.options, ...Array.from(this.customTypes)];
  }
}

/**
 * Product metadata for UI display and categorization
 */
export const PRODUCT_METADATA: Record<ProductType, {
  category: string;
  displayName: string;
  description: string;
  complexity: 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
  requiresBarriers: boolean;
  requiresPath: boolean;
  requiresMultiAsset: boolean;
}> = {
  VANILLA_EU: {
    category: 'Vanilla',
    displayName: 'European Option',
    description: 'Standard European call/put option',
    complexity: 'LOW',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  VANILLA_AM: {
    category: 'Vanilla',
    displayName: 'American Option',
    description: 'American-style option with early exercise',
    complexity: 'LOW',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  BERMUDAN: {
    category: 'Vanilla',
    displayName: 'Bermudan Option',
    description: 'Option exercisable on specific dates',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  FORWARD_START: {
    category: 'Vanilla',
    displayName: 'Forward Start Option',
    description: 'Option that starts at a future date',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  CHOOSER: {
    category: 'Vanilla',
    displayName: 'Chooser Option',
    description: 'Option to choose call or put at decision date',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  EXCHANGE_MARGRABE: {
    category: 'Multi-Asset',
    displayName: 'Exchange Option',
    description: 'Option to exchange one asset for another',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: true
  },
  SPREAD: {
    category: 'Multi-Asset',
    displayName: 'Spread Option',
    description: 'Option on the spread between two assets',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: true
  },
  OUTPERFORMANCE: {
    category: 'Multi-Asset',
    displayName: 'Outperformance Option',
    description: 'Option on relative performance of assets',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: true
  },
  BEST_OF: {
    category: 'Multi-Asset',
    displayName: 'Best-of Option',
    description: 'Option on the best performing asset',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: true
  },
  WORST_OF: {
    category: 'Multi-Asset',
    displayName: 'Worst-of Option',
    description: 'Option on the worst performing asset',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: true
  },
  BARRIER_UP_AND_OUT: {
    category: 'Barriers',
    displayName: 'Up-and-Out Barrier',
    description: 'Option knocked out if spot goes above barrier',
    complexity: 'MEDIUM',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  BARRIER_DOWN_AND_OUT: {
    category: 'Barriers',
    displayName: 'Down-and-Out Barrier',
    description: 'Option knocked out if spot goes below barrier',
    complexity: 'MEDIUM',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  BARRIER_UP_AND_IN: {
    category: 'Barriers',
    displayName: 'Up-and-In Barrier',
    description: 'Option knocked in if spot goes above barrier',
    complexity: 'MEDIUM',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  BARRIER_DOWN_AND_IN: {
    category: 'Barriers',
    displayName: 'Down-and-In Barrier',
    description: 'Option knocked in if spot goes below barrier',
    complexity: 'MEDIUM',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  DOUBLE_KNOCK_OUT: {
    category: 'Barriers',
    displayName: 'Double Knock-Out',
    description: 'Option with upper and lower knockout barriers',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  DOUBLE_KNOCK_IN: {
    category: 'Barriers',
    displayName: 'Double Knock-In',
    description: 'Option with upper and lower knock-in barriers',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  ONE_TOUCH_UP: {
    category: 'Barriers',
    displayName: 'One-Touch Up',
    description: 'Binary option paying if barrier touched from below',
    complexity: 'MEDIUM',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  ONE_TOUCH_DOWN: {
    category: 'Barriers',
    displayName: 'One-Touch Down',
    description: 'Binary option paying if barrier touched from above',
    complexity: 'MEDIUM',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  NO_TOUCH: {
    category: 'Barriers',
    displayName: 'No-Touch',
    description: 'Binary option paying if barrier never touched',
    complexity: 'MEDIUM',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  DOUBLE_ONE_TOUCH: {
    category: 'Barriers',
    displayName: 'Double One-Touch',
    description: 'Binary paying if either upper or lower barrier touched',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  PARISIAN: {
    category: 'Barriers',
    displayName: 'Parisian Option',
    description: 'Barrier option with time condition',
    complexity: 'VERY_HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  PARIS_BARRIER: {
    category: 'Barriers',
    displayName: 'Paris Barrier',
    description: 'Barrier with cumulative time condition',
    complexity: 'VERY_HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  WINDOW_BARRIER: {
    category: 'Barriers',
    displayName: 'Window Barrier',
    description: 'Barrier active only during specific periods',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  PARTIAL_BARRIER: {
    category: 'Barriers',
    displayName: 'Partial Barrier',
    description: 'Barrier with partial knockout/knockin',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  STEP_BARRIER: {
    category: 'Barriers',
    displayName: 'Step Barrier',
    description: 'Barrier level changes over time',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  SOFT_BARRIER: {
    category: 'Barriers',
    displayName: 'Soft Barrier',
    description: 'Barrier with smooth transition',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  TURBO: {
    category: 'Barriers',
    displayName: 'Turbo Certificate',
    description: 'Leveraged barrier certificate',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  DIGITAL_CASH_OR_NOTHING: {
    category: 'Digital',
    displayName: 'Cash-or-Nothing',
    description: 'Binary option paying fixed cash amount',
    complexity: 'LOW',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  DIGITAL_ASSET_OR_NOTHING: {
    category: 'Digital',
    displayName: 'Asset-or-Nothing',
    description: 'Binary option paying underlying asset',
    complexity: 'LOW',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  GAP: {
    category: 'Digital',
    displayName: 'Gap Option',
    description: 'Option with different strike and trigger levels',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  DOUBLE_DIGITAL: {
    category: 'Digital',
    displayName: 'Double Digital',
    description: 'Binary option with upper and lower strikes',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  RANGE_BINARY: {
    category: 'Digital',
    displayName: 'Range Binary',
    description: 'Binary paying if spot ends in range',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  LADDER_BINARY: {
    category: 'Digital',
    displayName: 'Ladder Binary',
    description: 'Binary with multiple strike levels',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  ASIAN_ARITH_PRICE: {
    category: 'Asian',
    displayName: 'Asian Arithmetic Price',
    description: 'Option on arithmetic average of prices',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  ASIAN_GEOM_PRICE: {
    category: 'Asian',
    displayName: 'Asian Geometric Price',
    description: 'Option on geometric average of prices',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  ASIAN_AVG_STRIKE: {
    category: 'Asian',
    displayName: 'Asian Average Strike',
    description: 'Option with average strike price',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  LOOKBACK_FIXED: {
    category: 'Lookback',
    displayName: 'Lookback Fixed',
    description: 'Option on extreme value with fixed strike',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  LOOKBACK_FLOATING: {
    category: 'Lookback',
    displayName: 'Lookback Floating',
    description: 'Option on extreme value with floating strike',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  CLIQUET_FORWARD: {
    category: 'Cliquet',
    displayName: 'Forward Cliquet',
    description: 'Series of forward-start options',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  CLIQUET_REVERSE: {
    category: 'Cliquet',
    displayName: 'Reverse Cliquet',
    description: 'Cliquet with reverse payoff structure',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  CLIQUET_MONTHLY_RESET: {
    category: 'Cliquet',
    displayName: 'Monthly Reset Cliquet',
    description: 'Cliquet resetting monthly',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  CLIQUET_DIGITAL: {
    category: 'Cliquet',
    displayName: 'Digital Cliquet',
    description: 'Cliquet with binary payoffs',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  CLIQUET_CAPPED: {
    category: 'Cliquet',
    displayName: 'Capped Cliquet',
    description: 'Cliquet with maximum payoff cap',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  RAINBOW_AVERAGE_OF: {
    category: 'Multi-Asset',
    displayName: 'Rainbow Average',
    description: 'Option on average of multiple assets',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: true
  },
  BASKET: {
    category: 'Multi-Asset',
    displayName: 'Basket Option',
    description: 'Option on weighted basket of assets',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: true
  },
  BASKET_CORRELATION_SENSITIVE: {
    category: 'Multi-Asset',
    displayName: 'Correlation-Sensitive Basket',
    description: 'Basket option with correlation dependency',
    complexity: 'VERY_HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: true
  },
  VARIANCE_SWAP: {
    category: 'Volatility',
    displayName: 'Variance Swap',
    description: 'Swap on realized vs implied variance',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  VOLATILITY_SWAP: {
    category: 'Volatility',
    displayName: 'Volatility Swap',
    description: 'Swap on realized vs implied volatility',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  CORRIDOR_VARIANCE_SWAP: {
    category: 'Volatility',
    displayName: 'Corridor Variance Swap',
    description: 'Variance swap with price corridor',
    complexity: 'VERY_HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  GAMMA_SWAP: {
    category: 'Volatility',
    displayName: 'Gamma Swap',
    description: 'Swap on realized gamma',
    complexity: 'VERY_HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  CORRELATION_SWAP: {
    category: 'Volatility',
    displayName: 'Correlation Swap',
    description: 'Swap on realized vs implied correlation',
    complexity: 'VERY_HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: true
  },
  COVARIANCE_SWAP: {
    category: 'Volatility',
    displayName: 'Covariance Swap',
    description: 'Swap on realized vs implied covariance',
    complexity: 'VERY_HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: true
  },
  PASSPORT: {
    category: 'Exotic',
    displayName: 'Passport Option',
    description: 'Option with trading account feature',
    complexity: 'VERY_HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  TIMER: {
    category: 'Exotic',
    displayName: 'Timer Option',
    description: 'Option with time-dependent features',
    complexity: 'VERY_HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  RUSSIAN: {
    category: 'Exotic',
    displayName: 'Russian Option',
    description: 'Perpetual lookback option',
    complexity: 'VERY_HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  ISRAELI: {
    category: 'Exotic',
    displayName: 'Israeli Option',
    description: 'Option with Israeli-style features',
    complexity: 'VERY_HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  SWING: {
    category: 'Exotic',
    displayName: 'Swing Option',
    description: 'Option with multiple exercise rights',
    complexity: 'VERY_HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  AUTOCALLABLE_STANDARD: {
    category: 'Structured Notes',
    displayName: 'Standard Autocallable',
    description: 'Note with automatic early redemption',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  AUTOCALLABLE_REVERSE: {
    category: 'Structured Notes',
    displayName: 'Reverse Autocallable',
    description: 'Autocallable with reverse payoff',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  AUTOCALLABLE_STEP_DOWN: {
    category: 'Structured Notes',
    displayName: 'Step-Down Autocallable',
    description: 'Autocallable with decreasing call levels',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  AUTOCALLABLE_STEP_UP: {
    category: 'Structured Notes',
    displayName: 'Step-Up Autocallable',
    description: 'Autocallable with increasing call levels',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  AUTOCALLABLE_PHOENIX: {
    category: 'Structured Notes',
    displayName: 'Phoenix Autocallable',
    description: 'Autocallable with memory coupon feature',
    complexity: 'VERY_HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  BARRIER_REVERSE_CONVERTIBLE: {
    category: 'Structured Notes',
    displayName: 'Barrier Reverse Convertible',
    description: 'Reverse convertible with barrier protection',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  REVERSE_CONVERTIBLE: {
    category: 'Structured Notes',
    displayName: 'Reverse Convertible',
    description: 'Note convertible to underlying at maturity',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  FIXED_COUPON_NOTE: {
    category: 'Structured Notes',
    displayName: 'Fixed Coupon Note',
    description: 'Note with fixed coupon payments',
    complexity: 'LOW',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  TWIN_WIN: {
    category: 'Structured Notes',
    displayName: 'Twin Win',
    description: 'Note with upside and downside participation',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  EQUITY_LINKED_NOTE: {
    category: 'Structured Notes',
    displayName: 'Equity Linked Note',
    description: 'Note with equity-linked returns',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  RANGE_ACCRUAL_NOTE: {
    category: 'Structured Notes',
    displayName: 'Range Accrual Note',
    description: 'Note accruing coupon when in range',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  DIGITAL_RANGE_ACCRUAL: {
    category: 'Structured Notes',
    displayName: 'Digital Range Accrual',
    description: 'Range accrual with binary payoffs',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  TARN: {
    category: 'Structured Notes',
    displayName: 'TARN',
    description: 'Target Accrual Redemption Note',
    complexity: 'VERY_HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  CMS_SPREAD_NOTE: {
    category: 'Structured Notes',
    displayName: 'CMS Spread Note',
    description: 'Note linked to CMS spread',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  CMS_RANGE_ACCRUAL: {
    category: 'Structured Notes',
    displayName: 'CMS Range Accrual',
    description: 'Range accrual on CMS rates',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: false
  },
  STEEPENER_NOTE: {
    category: 'Structured Notes',
    displayName: 'Steepener Note',
    description: 'Note benefiting from curve steepening',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  DUAL_CURRENCY_NOTE: {
    category: 'FX',
    displayName: 'Dual Currency Note',
    description: 'Note with FX conversion option',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: true
  },
  PRDC: {
    category: 'FX',
    displayName: 'PRDC',
    description: 'Power Reverse Dual Currency note',
    complexity: 'VERY_HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: true
  },
  FX_TARF: {
    category: 'FX',
    displayName: 'FX TARF',
    description: 'Target Accrual Range Forward',
    complexity: 'VERY_HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: true
  },
  QUANTO_VANILLA: {
    category: 'Quanto',
    displayName: 'Quanto Vanilla',
    description: 'Vanilla option with quanto feature',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: true
  },
  QUANTO_BARRIER: {
    category: 'Quanto',
    displayName: 'Quanto Barrier',
    description: 'Barrier option with quanto feature',
    complexity: 'HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: true
  },
  QUANTO_ASIAN: {
    category: 'Quanto',
    displayName: 'Quanto Asian',
    description: 'Asian option with quanto feature',
    complexity: 'VERY_HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: true
  },
  QUANTO_LOOKBACK: {
    category: 'Quanto',
    displayName: 'Quanto Lookback',
    description: 'Lookback option with quanto feature',
    complexity: 'VERY_HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: true
  },
  RAINBOW_WORST_OF_AUTOCALLABLE: {
    category: 'Multi-Asset Structured',
    displayName: 'Rainbow Worst-of Autocallable',
    description: 'Autocallable on worst-performing asset',
    complexity: 'VERY_HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: true
  },
  RAINBOW_BEST_OF_AUTOCALLABLE: {
    category: 'Multi-Asset Structured',
    displayName: 'Rainbow Best-of Autocallable',
    description: 'Autocallable on best-performing asset',
    complexity: 'VERY_HIGH',
    requiresBarriers: true,
    requiresPath: true,
    requiresMultiAsset: true
  },
  TRS_EXOTIC_LEG: {
    category: 'Credit',
    displayName: 'TRS Exotic Leg',
    description: 'Total Return Swap with exotic features',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  CREDIT_DEFAULT_OPTION: {
    category: 'Credit',
    displayName: 'Credit Default Option',
    description: 'Option on credit default events',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  },
  FIRST_TO_DEFAULT: {
    category: 'Credit',
    displayName: 'First-to-Default',
    description: 'Option on first default in basket',
    complexity: 'VERY_HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: true
  },
  NTH_TO_DEFAULT: {
    category: 'Credit',
    displayName: 'Nth-to-Default',
    description: 'Option on nth default in basket',
    complexity: 'VERY_HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: true
  },
  WEATHER_TEMPERATURE: {
    category: 'Alternative',
    displayName: 'Weather Temperature',
    description: 'Option on temperature indices',
    complexity: 'HIGH',
    requiresBarriers: false,
    requiresPath: true,
    requiresMultiAsset: false
  },
  COMMODITY_SPREAD: {
    category: 'Alternative',
    displayName: 'Commodity Spread',
    description: 'Option on commodity price spreads',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: true
  },
  CARBON_CREDIT_OPTION: {
    category: 'Alternative',
    displayName: 'Carbon Credit Option',
    description: 'Option on carbon credit prices',
    complexity: 'MEDIUM',
    requiresBarriers: false,
    requiresPath: false,
    requiresMultiAsset: false
  }
};

