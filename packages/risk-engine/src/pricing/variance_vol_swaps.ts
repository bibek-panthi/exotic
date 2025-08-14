import { RiskMetrics } from '@exotic/shared-schemas';

/**
 * Variance swap parameters
 */
export interface VarianceSwapParams {
  spot: number;
  strikeVariance: number;
  timeToMaturity: number;
  riskFreeRate: number;
  dividendYield: number;
  volatility: number;
  notional: number;
  observationFrequency: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  observationDates?: Date[];
  cappedVariance?: number;
  flooredVariance?: number;
}

/**
 * Volatility swap parameters
 */
export interface VolatilitySwapParams {
  spot: number;
  strikeVolatility: number;
  timeToMaturity: number;
  riskFreeRate: number;
  dividendYield: number;
  volatility: number;
  notional: number;
  observationFrequency: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  observationDates?: Date[];
  cappedVolatility?: number;
  flooredVolatility?: number;
}

/**
 * Corridor variance swap parameters
 */
export interface CorridorVarianceSwapParams extends VarianceSwapParams {
  lowerBarrier: number;
  upperBarrier: number;
  knockInType: 'CONTINUOUS' | 'DISCRETE';
}

/**
 * Variance swap result
 */
export interface VarianceSwapResult {
  price: number;
  fairStrikeVariance: number;
  realizedVariance: number;
  pnl: number;
  delta: number;
  gamma: number;
  vega: number;
  theta: number;
  rho: number;
  volga: number;
  vanna: number;
}

/**
 * Volatility swap result
 */
export interface VolatilitySwapResult {
  price: number;
  fairStrikeVolatility: number;
  realizedVolatility: number;
  pnl: number;
  delta: number;
  gamma: number;
  vega: number;
  theta: number;
  rho: number;
  volga: number;
  vanna: number;
}

/**
 * Price variance swap using replication approach
 */
export function priceVarianceSwap(params: VarianceSwapParams): VarianceSwapResult {
  const {
    spot,
    strikeVariance,
    timeToMaturity,
    riskFreeRate,
    dividendYield,
    volatility,
    notional,
    cappedVariance,
    flooredVariance
  } = params;

  // Fair strike variance (model-independent replication)
  const fairStrikeVariance = calculateFairStrikeVariance(params);
  
  // Current mark-to-market
  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);
  const pnl = notional * discountFactor * (fairStrikeVariance - strikeVariance);
  
  // Apply caps and floors if specified
  let adjustedFairVariance = fairStrikeVariance;
  if (cappedVariance && adjustedFairVariance > cappedVariance) {
    adjustedFairVariance = cappedVariance;
  }
  if (flooredVariance && adjustedFairVariance < flooredVariance) {
    adjustedFairVariance = flooredVariance;
  }
  
  const price = notional * discountFactor * (adjustedFairVariance - strikeVariance);
  
  // Greeks calculation using finite differences
  const greeks = calculateVarianceSwapGreeks(params);
  
  return {
    price,
    fairStrikeVariance: adjustedFairVariance,
    realizedVariance: 0, // Would be calculated from historical data
    pnl,
    ...greeks
  };
}

/**
 * Price volatility swap
 */
export function priceVolatilitySwap(params: VolatilitySwapParams): VolatilitySwapResult {
  const {
    spot,
    strikeVolatility,
    timeToMaturity,
    riskFreeRate,
    notional,
    cappedVolatility,
    flooredVolatility
  } = params;

  // Convert to variance swap
  const varianceParams: VarianceSwapParams = {
    ...params,
    strikeVariance: strikeVolatility * strikeVolatility,
    cappedVariance: cappedVolatility ? cappedVolatility * cappedVolatility : undefined,
    flooredVariance: flooredVolatility ? flooredVolatility * flooredVolatility : undefined
  };
  
  const varianceResult = priceVarianceSwap(varianceParams);
  
  // Convert back to volatility terms
  const fairStrikeVolatility = Math.sqrt(varianceResult.fairStrikeVariance);
  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);
  
  // Volatility swap convexity adjustment
  const convexityAdjustment = calculateVolatilityConvexityAdjustment(params);
  const adjustedFairVol = fairStrikeVolatility + convexityAdjustment;
  
  let cappedFairVol = adjustedFairVol;
  if (cappedVolatility && cappedFairVol > cappedVolatility) {
    cappedFairVol = cappedVolatility;
  }
  if (flooredVolatility && cappedFairVol < flooredVolatility) {
    cappedFairVol = flooredVolatility;
  }
  
  const price = notional * discountFactor * (cappedFairVol - strikeVolatility);
  const pnl = price;
  
  // Scale Greeks appropriately for volatility
  const volGreeks = scaleGreeksForVolatility(varianceResult, fairStrikeVolatility);
  
  return {
    price,
    fairStrikeVolatility: cappedFairVol,
    realizedVolatility: 0, // Would be calculated from historical data
    pnl,
    ...volGreeks
  };
}

/**
 * Price corridor variance swap
 */
export function priceCorridorVarianceSwap(params: CorridorVarianceSwapParams): VarianceSwapResult {
  const {
    spot,
    lowerBarrier,
    upperBarrier,
    timeToMaturity,
    riskFreeRate,
    dividendYield,
    volatility,
    knockInType
  } = params;

  // Base variance swap
  const baseResult = priceVarianceSwap(params);
  
  // Calculate corridor adjustment
  const corridorAdjustment = calculateCorridorAdjustment(params);
  
  // Adjust fair strike
  const adjustedFairVariance = baseResult.fairStrikeVariance * corridorAdjustment;
  
  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);
  const price = params.notional * discountFactor * (adjustedFairVariance - params.strikeVariance);
  
  return {
    ...baseResult,
    price,
    fairStrikeVariance: adjustedFairVariance,
    pnl: price
  };
}

/**
 * Calculate fair strike variance using replication
 */
function calculateFairStrikeVariance(params: VarianceSwapParams): number {
  const { spot, timeToMaturity, riskFreeRate, dividendYield, volatility } = params;
  
  // Model-independent replication formula
  // E[RV] = 2 * integral(Call(K)/K^2 dK) + 2 * integral(Put(K)/K^2 dK)
  
  const forward = spot * Math.exp((riskFreeRate - dividendYield) * timeToMaturity);
  const atmVariance = volatility * volatility * timeToMaturity;
  
  // Simplified approach - in practice would use full replication
  // This includes skew and smile effects
  const skewAdjustment = calculateSkewAdjustment(params);
  const smileAdjustment = calculateSmileAdjustment(params);
  
  return atmVariance * (1 + skewAdjustment + smileAdjustment);
}

/**
 * Calculate Greeks for variance swap
 */
function calculateVarianceSwapGreeks(params: VarianceSwapParams): {
  delta: number;
  gamma: number;
  vega: number;
  theta: number;
  rho: number;
  volga: number;
  vanna: number;
} {
  const { spot, timeToMaturity, riskFreeRate, notional } = params;
  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);
  
  // Finite difference parameters
  const spotBump = 0.01 * spot;
  const volBump = 0.01;
  const timeBump = 1 / 365; // 1 day
  const rateBump = 0.0001; // 1bp
  
  // Base price
  const basePrice = priceVarianceSwap(params).price;
  
  // Delta calculation
  const upSpotParams = { ...params, spot: spot + spotBump };
  const downSpotParams = { ...params, spot: spot - spotBump };
  const upSpotPrice = priceVarianceSwap(upSpotParams).price;
  const downSpotPrice = priceVarianceSwap(downSpotParams).price;
  const delta = (upSpotPrice - downSpotPrice) / (2 * spotBump);
  
  // Gamma calculation
  const gamma = (upSpotPrice - 2 * basePrice + downSpotPrice) / (spotBump * spotBump);
  
  // Vega calculation
  const upVolParams = { ...params, volatility: params.volatility + volBump };
  const downVolParams = { ...params, volatility: params.volatility - volBump };
  const upVolPrice = priceVarianceSwap(upVolParams).price;
  const downVolPrice = priceVarianceSwap(downVolParams).price;
  const vega = (upVolPrice - downVolPrice) / (2 * volBump);
  
  // Theta calculation
  const thetaParams = { ...params, timeToMaturity: timeToMaturity - timeBump };
  const thetaPrice = priceVarianceSwap(thetaParams).price;
  const theta = (thetaPrice - basePrice) / timeBump;
  
  // Rho calculation
  const rhoParams = { ...params, riskFreeRate: riskFreeRate + rateBump };
  const rhoPrice = priceVarianceSwap(rhoParams).price;
  const rho = (rhoPrice - basePrice) / rateBump;
  
  // Volga (vega of vega)
  const volga = (upVolPrice - 2 * basePrice + downVolPrice) / (volBump * volBump);
  
  // Vanna (delta of vega)
  const upSpotUpVolParams = { ...params, spot: spot + spotBump, volatility: params.volatility + volBump };
  const upSpotDownVolParams = { ...params, spot: spot + spotBump, volatility: params.volatility - volBump };
  const downSpotUpVolParams = { ...params, spot: spot - spotBump, volatility: params.volatility + volBump };
  const downSpotDownVolParams = { ...params, spot: spot - spotBump, volatility: params.volatility - volBump };
  
  const upSpotUpVolPrice = priceVarianceSwap(upSpotUpVolParams).price;
  const upSpotDownVolPrice = priceVarianceSwap(upSpotDownVolParams).price;
  const downSpotUpVolPrice = priceVarianceSwap(downSpotUpVolParams).price;
  const downSpotDownVolPrice = priceVarianceSwap(downSpotDownVolParams).price;
  
  const vanna = (upSpotUpVolPrice - upSpotDownVolPrice - downSpotUpVolPrice + downSpotDownVolPrice) / 
                (4 * spotBump * volBump);
  
  return { delta, gamma, vega, theta, rho, volga, vanna };
}

/**
 * Calculate volatility convexity adjustment
 */
function calculateVolatilityConvexityAdjustment(params: VolatilitySwapParams): number {
  const { volatility, timeToMaturity } = params;
  
  // Simplified convexity adjustment
  // In practice, this would be more sophisticated
  const convexity = -0.25 * volatility * volatility * timeToMaturity;
  return convexity;
}

/**
 * Scale Greeks from variance to volatility terms
 */
function scaleGreeksForVolatility(varianceResult: VarianceSwapResult, fairVol: number): {
  delta: number;
  gamma: number;
  vega: number;
  theta: number;
  rho: number;
  volga: number;
  vanna: number;
} {
  const scaling = 1 / (2 * fairVol); // d(vol)/d(var) = 1/(2*sqrt(var))
  
  return {
    delta: varianceResult.delta * scaling,
    gamma: varianceResult.gamma * scaling,
    vega: varianceResult.vega * scaling,
    theta: varianceResult.theta * scaling,
    rho: varianceResult.rho * scaling,
    volga: varianceResult.volga * scaling * scaling, // Second derivative
    vanna: varianceResult.vanna * scaling
  };
}

/**
 * Calculate corridor adjustment factor
 */
function calculateCorridorAdjustment(params: CorridorVarianceSwapParams): number {
  const { spot, lowerBarrier, upperBarrier, timeToMaturity, volatility } = params;
  
  // Probability of staying within corridor
  const d1_upper = (Math.log(spot / upperBarrier)) / (volatility * Math.sqrt(timeToMaturity));
  const d1_lower = (Math.log(spot / lowerBarrier)) / (volatility * Math.sqrt(timeToMaturity));
  
  // Simplified corridor probability (would use more sophisticated model in practice)
  const probInCorridor = normalCDF(d1_upper) - normalCDF(d1_lower);
  
  return probInCorridor;
}

/**
 * Calculate skew adjustment
 */
function calculateSkewAdjustment(params: VarianceSwapParams): number {
  const { volatility } = params;
  
  // Simplified skew adjustment
  // In practice, would use market skew data
  return -0.1 * volatility; // Negative skew typical for equity
}

/**
 * Calculate smile adjustment
 */
function calculateSmileAdjustment(params: VarianceSwapParams): number {
  const { volatility } = params;
  
  // Simplified smile adjustment
  // In practice, would use market smile data
  return 0.05 * volatility * volatility; // Convexity from smile
}

/**
 * Standard normal CDF approximation
 */
function normalCDF(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x >= 0 ? 1 : -1;
  const absX = Math.abs(x);

  const t = 1.0 / (1.0 + p * absX);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);

  return 0.5 * (1.0 + sign * y);
}

/**
 * Calculate gamma swap fair strike
 */
export function calculateGammaSwapFairStrike(params: {
  spot: number;
  timeToMaturity: number;
  riskFreeRate: number;
  dividendYield: number;
  volatility: number;
}): number {
  const { spot, timeToMaturity, riskFreeRate, dividendYield, volatility } = params;
  
  // Theoretical fair gamma strike
  const forward = spot * Math.exp((riskFreeRate - dividendYield) * timeToMaturity);
  const variance = volatility * volatility * timeToMaturity;
  
  // Fair gamma strike approximation
  return variance / (2 * forward * forward);
}

/**
 * Calculate correlation swap fair strike
 */
export function calculateCorrelationSwapFairStrike(params: {
  asset1Volatility: number;
  asset2Volatility: number;
  historicalCorrelation: number;
  impliedCorrelation: number;
  timeToMaturity: number;
}): number {
  const { asset1Volatility, asset2Volatility, historicalCorrelation, impliedCorrelation } = params;
  
  // Weighted average of historical and implied
  const weight = 0.7; // Weight on historical
  return weight * historicalCorrelation + (1 - weight) * impliedCorrelation;
}
