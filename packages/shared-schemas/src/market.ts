import { z } from 'zod';
import { AssetClass } from './taxonomy';

/**
 * Spot quote for an underlying asset
 */
export const SpotQuote = z.object({
  ticker: z.string(),
  spot: z.number().positive('Spot price must be positive'),
  bid: z.number().positive().optional(),
  ask: z.number().positive().optional(),
  timestamp: z.date().default(() => new Date()),
  volume: z.number().optional(),
  change: z.number().optional(),
  changePercent: z.number().optional()
});

export type SpotQuote = z.infer<typeof SpotQuote>;

/**
 * Forward curve point
 */
export const ForwardPoint = z.object({
  tenor: z.string(), // e.g., '1M', '3M', '1Y'
  forward: z.number().positive(),
  discount: z.number().positive().optional()
});

export type ForwardPoint = z.infer<typeof ForwardPoint>;

/**
 * Forward curve for an asset
 */
export const ForwardCurve = z.object({
  ticker: z.string(),
  asOf: z.date(),
  points: z.array(ForwardPoint),
  currency: z.string().length(3)
});

export type ForwardCurve = z.infer<typeof ForwardCurve>;

/**
 * Volatility surface point
 */
export const VolSurfacePoint = z.object({
  tenor: z.string(), // e.g., '1W', '1M', '3M', '1Y'
  strike: z.number().positive().optional(),
  moneyness: z.number().optional(), // strike/spot ratio
  impliedVol: z.number().positive('Implied volatility must be positive'),
  delta: z.number().optional(),
  vega: z.number().optional(),
  bid: z.number().optional(),
  ask: z.number().optional()
});

export type VolSurfacePoint = z.infer<typeof VolSurfacePoint>;

/**
 * Volatility surface for an asset
 */
export const VolatilitySurface = z.object({
  ticker: z.string(),
  asOf: z.date(),
  points: z.array(VolSurfacePoint),
  
  // Smile parameters
  atmVol: z.number().positive().optional(),
  skew: z.number().optional(),
  kurtosis: z.number().optional(),
  
  // Surface metadata
  interpolationMethod: z.enum(['LINEAR', 'CUBIC_SPLINE', 'SVI']).default('CUBIC_SPLINE'),
  extrapolationMethod: z.enum(['FLAT', 'LINEAR']).default('FLAT')
});

export type VolatilitySurface = z.infer<typeof VolatilitySurface>;

/**
 * Interest rate curve point
 */
export const RatePoint = z.object({
  tenor: z.string(),
  rate: z.number(),
  discount: z.number().positive().optional()
});

export type RatePoint = z.infer<typeof RatePoint>;

/**
 * Interest rate curve
 */
export const RateCurve = z.object({
  currency: z.string().length(3),
  asOf: z.date(),
  points: z.array(RatePoint),
  interpolationMethod: z.enum(['LINEAR', 'LOG_LINEAR', 'CUBIC_SPLINE']).default('LOG_LINEAR')
});

export type RateCurve = z.infer<typeof RateCurve>;

/**
 * Dividend curve point
 */
export const DividendPoint = z.object({
  exDate: z.date(),
  amount: z.number(),
  currency: z.string().length(3),
  type: z.enum(['ORDINARY', 'SPECIAL', 'ESTIMATED']).default('ORDINARY')
});

export type DividendPoint = z.infer<typeof DividendPoint>;

/**
 * Dividend curve for an equity
 */
export const DividendCurve = z.object({
  ticker: z.string(),
  asOf: z.date(),
  points: z.array(DividendPoint),
  yieldEstimate: z.number().optional() // annualized dividend yield
});

export type DividendCurve = z.infer<typeof DividendCurve>;

/**
 * FX cross rate
 */
export const FxRate = z.object({
  pair: z.string().length(6), // e.g., 'EURUSD'
  rate: z.number().positive(),
  bid: z.number().positive().optional(),
  ask: z.number().positive().optional(),
  timestamp: z.date().default(() => new Date())
});

export type FxRate = z.infer<typeof FxRate>;

/**
 * Correlation matrix entry
 */
export const CorrelationEntry = z.object({
  asset1: z.string(),
  asset2: z.string(),
  correlation: z.number().min(-1).max(1),
  period: z.string(), // e.g., '1Y', '3M'
  method: z.enum(['HISTORICAL', 'IMPLIED', 'MODEL']).default('HISTORICAL')
});

export type CorrelationEntry = z.infer<typeof CorrelationEntry>;

/**
 * Market calendar and holidays
 */
export const MarketCalendar = z.object({
  market: z.string(),
  holidays: z.array(z.date()),
  tradingHours: z.object({
    open: z.string(), // HH:MM format
    close: z.string(),
    timezone: z.string()
  }).optional()
});

export type MarketCalendar = z.infer<typeof MarketCalendar>;

/**
 * Complete market data snapshot
 */
export const Market = z.object({
  asOf: z.date(),
  
  // Spot prices
  spots: z.array(SpotQuote),
  
  // Forward curves
  forwards: z.array(ForwardCurve),
  
  // Volatility surfaces
  volSurfaces: z.array(VolatilitySurface),
  
  // Interest rate curves
  rateCurves: z.array(RateCurve),
  
  // Dividend curves
  dividendCurves: z.array(DividendCurve),
  
  // FX rates
  fxRates: z.array(FxRate),
  
  // Correlations
  correlations: z.array(CorrelationEntry),
  
  // Market calendars
  calendars: z.array(MarketCalendar),
  
  // Market regime indicators
  regime: z.object({
    volatilityRegime: z.enum(['LOW', 'NORMAL', 'HIGH', 'CRISIS']).default('NORMAL'),
    liquidityRegime: z.enum(['NORMAL', 'STRESSED', 'CRISIS']).default('NORMAL'),
    correlationRegime: z.enum(['NORMAL', 'HIGH', 'CRISIS']).default('NORMAL')
  }).optional()
});

export type Market = z.infer<typeof Market>;

/**
 * Market data helpers
 */
export class MarketDataHelper {
  /**
   * Get spot price for a ticker
   */
  static getSpot(market: Market, ticker: string): number | null {
    const quote = market.spots.find(s => s.ticker === ticker);
    return quote?.spot || null;
  }

  /**
   * Get implied volatility for a specific point
   */
  static getImpliedVol(
    market: Market, 
    ticker: string, 
    tenor: string, 
    strike?: number, 
    moneyness?: number
  ): number | null {
    const surface = market.volSurfaces.find(s => s.ticker === ticker);
    if (!surface) return null;

    // Find exact match first
    const exactMatch = surface.points.find(p => 
      p.tenor === tenor && 
      (strike ? Math.abs(p.strike! - strike) < 0.01 : true) &&
      (moneyness ? Math.abs(p.moneyness! - moneyness) < 0.001 : true)
    );

    if (exactMatch) return exactMatch.impliedVol;

    // TODO: Implement interpolation logic
    // For now, return ATM vol if available
    const atmPoint = surface.points.find(p => 
      p.tenor === tenor && 
      (p.moneyness ? Math.abs(p.moneyness - 1.0) < 0.01 : false)
    );

    return atmPoint?.impliedVol || null;
  }

  /**
   * Get interest rate for a currency and tenor
   */
  static getRate(market: Market, currency: string, tenor: string): number | null {
    const curve = market.rateCurves.find(c => c.currency === currency);
    if (!curve) return null;

    const point = curve.points.find(p => p.tenor === tenor);
    return point?.rate || null;
  }

  /**
   * Get FX rate for a currency pair
   */
  static getFxRate(market: Market, pair: string): number | null {
    const rate = market.fxRates.find(r => r.pair === pair);
    if (rate) return rate.rate;

    // Try reverse pair
    const reversePair = pair.slice(3) + pair.slice(0, 3);
    const reverseRate = market.fxRates.find(r => r.pair === reversePair);
    return reverseRate ? 1 / reverseRate.rate : null;
  }

  /**
   * Get correlation between two assets
   */
  static getCorrelation(market: Market, asset1: string, asset2: string, period = '1Y'): number | null {
    // Direct correlation
    let corr = market.correlations.find(c => 
      c.asset1 === asset1 && c.asset2 === asset2 && c.period === period
    );
    
    if (corr) return corr.correlation;

    // Reverse correlation
    corr = market.correlations.find(c => 
      c.asset1 === asset2 && c.asset2 === asset1 && c.period === period
    );
    
    return corr?.correlation || null;
  }

  /**
   * Check if market is stale
   */
  static isStale(market: Market, maxAgeMinutes = 30): boolean {
    const now = new Date();
    const ageMinutes = (now.getTime() - market.asOf.getTime()) / (1000 * 60);
    return ageMinutes > maxAgeMinutes;
  }

  /**
   * Validate market data completeness for a position
   */
  static validateMarketForPosition(market: Market, position: any): string[] {
    const errors: string[] = [];
    
    // Check spot price
    if (!this.getSpot(market, position.underlying.ticker)) {
      errors.push(`Missing spot price for ${position.underlying.ticker}`);
    }

    // Check volatility surface
    const surface = market.volSurfaces.find(s => s.ticker === position.underlying.ticker);
    if (!surface) {
      errors.push(`Missing volatility surface for ${position.underlying.ticker}`);
    }

    // Check interest rate curve
    const rateCurve = market.rateCurves.find(c => c.currency === position.underlying.currency);
    if (!rateCurve) {
      errors.push(`Missing rate curve for ${position.underlying.currency}`);
    }

    // Check correlations for multi-asset products
    if (position.legs && position.legs.length > 1) {
      for (let i = 0; i < position.legs.length; i++) {
        for (let j = i + 1; j < position.legs.length; j++) {
          const corr = this.getCorrelation(
            market, 
            position.legs[i].underlying.ticker, 
            position.legs[j].underlying.ticker
          );
          if (corr === null) {
            errors.push(
              `Missing correlation between ${position.legs[i].underlying.ticker} and ${position.legs[j].underlying.ticker}`
            );
          }
        }
      }
    }

    return errors;
  }
}
