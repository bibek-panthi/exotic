import { BSParams, blackScholes } from './blackscholes';
import { GBMPathGenerator, PathConfig } from '../paths';
import { MonitoringType } from '@exotic/shared-schemas';

/**
 * Barrier option parameters
 */
export interface BarrierParams extends BSParams {
  barrierLevel: number;
  barrierType: 'UP_AND_OUT' | 'DOWN_AND_OUT' | 'UP_AND_IN' | 'DOWN_AND_IN' | 'DOUBLE_KNOCK_OUT' | 'DOUBLE_KNOCK_IN';
  rebate: number;
  monitoring: MonitoringType;
}

/**
 * Barrier option result
 */
export interface BarrierResult {
  price: number;
  delta: number;
  gamma: number;
  theta: number;
  rho: number;
  vega: number;
  barrierDelta: number; // sensitivity to barrier level
  touchProbability: number;
}

/**
 * Analytical barrier option pricing (where available)
 */
export function analyticBarrierOption(params: BarrierParams): BarrierResult | null {
  const { spot, strike, barrierLevel, timeToMaturity, riskFreeRate, dividendYield, volatility, optionType, barrierType, rebate } = params;
  
  // Only implement for simple up-and-out/down-and-out calls/puts
  if (barrierType !== 'UP_AND_OUT' && barrierType !== 'DOWN_AND_OUT') {
    return null; // Use Monte Carlo for complex barriers
  }

  const isUpBarrier = barrierType === 'UP_AND_OUT';
  const isKnockOut = true; // Currently only knock-out implemented analytically

  // Check if barrier is already breached
  if ((isUpBarrier && spot >= barrierLevel) || (!isUpBarrier && spot <= barrierLevel)) {
    return {
      price: rebate * Math.exp(-riskFreeRate * timeToMaturity),
      delta: 0,
      gamma: 0,
      theta: 0,
      rho: 0,
      vega: 0,
      barrierDelta: 0,
      touchProbability: 1
    };
  }

  // Analytical formula for standard barrier options
  const mu = (riskFreeRate - dividendYield - 0.5 * volatility * volatility) / (volatility * volatility);
  const lambda = Math.sqrt(mu * mu + 2 * riskFreeRate / (volatility * volatility));
  
  const x1 = Math.log(spot / strike) / (volatility * Math.sqrt(timeToMaturity)) + lambda * volatility * Math.sqrt(timeToMaturity);
  const x2 = Math.log(spot / barrierLevel) / (volatility * Math.sqrt(timeToMaturity)) + lambda * volatility * Math.sqrt(timeToMaturity);
  const y1 = Math.log(barrierLevel * barrierLevel / (spot * strike)) / (volatility * Math.sqrt(timeToMaturity)) + lambda * volatility * Math.sqrt(timeToMaturity);
  const y2 = Math.log(barrierLevel / spot) / (volatility * Math.sqrt(timeToMaturity)) + lambda * volatility * Math.sqrt(timeToMaturity);

  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);
  const dividendFactor = Math.exp(-dividendYield * timeToMaturity);

  // Standard vanilla option price
  const vanillaResult = blackScholes(params);
  
  let barrierAdjustment = 0;
  
  if (isUpBarrier && optionType === 'CALL') {
    // Up-and-out call
    if (strike >= barrierLevel) {
      // Strike above barrier - option worthless
      barrierAdjustment = -vanillaResult.price;
    } else {
      // Standard barrier adjustment
      const term1 = spot * dividendFactor * normalCDF(x1) - strike * discountFactor * normalCDF(x1 - volatility * Math.sqrt(timeToMaturity));
      const term2 = spot * dividendFactor * Math.pow(barrierLevel / spot, 2 * lambda) * normalCDF(y1) - 
                   strike * discountFactor * Math.pow(barrierLevel / spot, 2 * lambda - 2) * normalCDF(y1 - volatility * Math.sqrt(timeToMaturity));
      barrierAdjustment = -(term1 - term2);
    }
  } else if (!isUpBarrier && optionType === 'PUT') {
    // Down-and-out put
    if (strike <= barrierLevel) {
      // Strike below barrier - option worthless
      barrierAdjustment = -vanillaResult.price;
    } else {
      const term1 = strike * discountFactor * normalCDF(-x1 + volatility * Math.sqrt(timeToMaturity)) - spot * dividendFactor * normalCDF(-x1);
      const term2 = strike * discountFactor * Math.pow(barrierLevel / spot, 2 * lambda - 2) * normalCDF(-y1 + volatility * Math.sqrt(timeToMaturity)) - 
                   spot * dividendFactor * Math.pow(barrierLevel / spot, 2 * lambda) * normalCDF(-y1);
      barrierAdjustment = -(term1 - term2);
    }
  }

  const price = vanillaResult.price + barrierAdjustment + rebate * discountFactor;

  // Approximate Greeks (full analytical derivatives are complex)
  const bumpSize = 0.01;
  const bumpedParams = { ...params, spot: spot * (1 + bumpSize) };
  const bumpedResult = analyticBarrierOption(bumpedParams);
  
  const delta = bumpedResult ? (bumpedResult.price - price) / (spot * bumpSize) : vanillaResult.delta * 0.8;
  
  // Touch probability approximation
  const touchProb = isUpBarrier 
    ? 1 - normalCDF((Math.log(barrierLevel / spot) - (riskFreeRate - dividendYield - 0.5 * volatility * volatility) * timeToMaturity) / (volatility * Math.sqrt(timeToMaturity)))
    : normalCDF((Math.log(barrierLevel / spot) - (riskFreeRate - dividendYield - 0.5 * volatility * volatility) * timeToMaturity) / (volatility * Math.sqrt(timeToMaturity)));

  return {
    price,
    delta,
    gamma: vanillaResult.gamma * 0.7, // Approximate
    theta: vanillaResult.theta * 0.9, // Approximate
    rho: vanillaResult.rho * 0.8, // Approximate
    vega: vanillaResult.vega * 0.8, // Approximate
    barrierDelta: 0, // Would require complex calculation
    touchProbability: touchProb
  };
}

/**
 * Monte Carlo barrier option pricing with Brownian bridge
 */
export function monteCarloBarrierOption(
  params: BarrierParams,
  mcConfig: { numPaths: number; numSteps: number; seed?: number }
): BarrierResult {
  const { spot, strike, barrierLevel, timeToMaturity, riskFreeRate, dividendYield, volatility, optionType, barrierType, rebate, monitoring } = params;
  const { numPaths, numSteps, seed } = mcConfig;

  const pathGenerator = new GBMPathGenerator(seed);
  
  const pathConfig: PathConfig = {
    numPaths,
    numSteps,
    timeToMaturity,
    spot,
    rate: riskFreeRate,
    dividend: dividendYield,
    volatility,
    antithetic: true
  };

  const paths = pathGenerator.generatePaths(pathConfig);
  const timeSteps = Array(numSteps + 1).fill(0).map((_, i) => i * timeToMaturity / numSteps);
  
  let totalPayoff = 0;
  let touchCount = 0;
  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);

  const isUpBarrier = barrierType.includes('UP');
  const isKnockOut = barrierType.includes('OUT');

  for (const path of paths) {
    let barrierTouched = false;
    
    if (monitoring === 'CONTINUOUS') {
      // Use Brownian bridge for continuous monitoring
      for (let i = 1; i < path.length; i++) {
        const bridgeResult = pathGenerator.checkBarrierCrossing(
          [path[i - 1], path[i]],
          barrierLevel,
          isUpBarrier,
          [timeSteps[i - 1], timeSteps[i]]
        );
        
        if (bridgeResult.crossed) {
          barrierTouched = true;
          touchCount++;
          break;
        }
      }
    } else {
      // Discrete monitoring
      barrierTouched = path.some(price => 
        isUpBarrier ? price >= barrierLevel : price <= barrierLevel
      );
      if (barrierTouched) touchCount++;
    }

    // Calculate payoff
    let payoff = 0;
    const finalSpot = path[path.length - 1];

    if (isKnockOut) {
      if (barrierTouched) {
        payoff = rebate;
      } else {
        // Standard option payoff
        payoff = optionType === 'CALL' 
          ? Math.max(finalSpot - strike, 0)
          : Math.max(strike - finalSpot, 0);
      }
    } else {
      // Knock-in
      if (barrierTouched) {
        payoff = optionType === 'CALL' 
          ? Math.max(finalSpot - strike, 0)
          : Math.max(strike - finalSpot, 0);
      } else {
        payoff = rebate;
      }
    }

    totalPayoff += payoff;
  }

  const price = (totalPayoff / numPaths) * discountFactor;
  const touchProbability = touchCount / numPaths;

  // Calculate Greeks using finite differences
  const bumpSize = 0.01;
  
  // Delta
  const upParams = { ...params, spot: spot * (1 + bumpSize) };
  const downParams = { ...params, spot: spot * (1 - bumpSize) };
  const upPrice = monteCarloBarrierOption(upParams, { ...mcConfig, numPaths: Math.min(numPaths, 10000) }).price;
  const downPrice = monteCarloBarrierOption(downParams, { ...mcConfig, numPaths: Math.min(numPaths, 10000) }).price;
  const delta = (upPrice - downPrice) / (2 * spot * bumpSize);

  // Gamma
  const gamma = (upPrice - 2 * price + downPrice) / ((spot * bumpSize) * (spot * bumpSize));

  // Vega
  const volBump = 0.01;
  const upVolParams = { ...params, volatility: volatility + volBump };
  const upVolPrice = monteCarloBarrierOption(upVolParams, { ...mcConfig, numPaths: Math.min(numPaths, 10000) }).price;
  const vega = (upVolPrice - price) / volBump / 100;

  // Theta (approximate using time bump)
  const timeBump = 1 / 365; // 1 day
  if (timeToMaturity > timeBump) {
    const thetaParams = { ...params, timeToMaturity: timeToMaturity - timeBump };
    const thetaPrice = monteCarloBarrierOption(thetaParams, { ...mcConfig, numPaths: Math.min(numPaths, 10000) }).price;
    const theta = -(thetaPrice - price) / timeBump / 365;
    
    return {
      price,
      delta,
      gamma,
      theta,
      rho: 0, // Simplified
      vega,
      barrierDelta: 0, // Would require barrier level bump
      touchProbability
    };
  }

  return {
    price,
    delta,
    gamma,
    theta: 0,
    rho: 0,
    vega,
    barrierDelta: 0,
    touchProbability
  };
}

/**
 * Double barrier option pricing
 */
export function doubleBarrierOption(params: BarrierParams & {
  upperBarrier: number;
  lowerBarrier: number;
  upperRebate: number;
  lowerRebate: number;
}): BarrierResult {
  const { spot, strike, upperBarrier, lowerBarrier, timeToMaturity, riskFreeRate, dividendYield, volatility, optionType, upperRebate, lowerRebate } = params;

  // Use Monte Carlo for double barriers (analytical solutions are complex)
  const pathGenerator = new GBMPathGenerator();
  
  const pathConfig: PathConfig = {
    numPaths: 100000,
    numSteps: 252,
    timeToMaturity,
    spot,
    rate: riskFreeRate,
    dividend: dividendYield,
    volatility,
    antithetic: true
  };

  const paths = pathGenerator.generatePaths(pathConfig);
  let totalPayoff = 0;
  let touchCount = 0;
  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);

  for (const path of paths) {
    let upperTouched = false;
    let lowerTouched = false;
    
    // Check barrier touches
    for (const price of path) {
      if (price >= upperBarrier) upperTouched = true;
      if (price <= lowerBarrier) lowerTouched = true;
    }

    const anyBarrierTouched = upperTouched || lowerTouched;
    if (anyBarrierTouched) touchCount++;

    // Calculate payoff based on barrier type
    let payoff = 0;
    const finalSpot = path[path.length - 1];

    if (params.barrierType === 'DOUBLE_KNOCK_OUT') {
      if (anyBarrierTouched) {
        payoff = upperTouched ? upperRebate : lowerRebate;
      } else {
        payoff = optionType === 'CALL' 
          ? Math.max(finalSpot - strike, 0)
          : Math.max(strike - finalSpot, 0);
      }
    } else if (params.barrierType === 'DOUBLE_KNOCK_IN') {
      if (anyBarrierTouched) {
        payoff = optionType === 'CALL' 
          ? Math.max(finalSpot - strike, 0)
          : Math.max(strike - finalSpot, 0);
      } else {
        payoff = upperRebate; // Default rebate if no barrier touched
      }
    }

    totalPayoff += payoff;
  }

  const price = (totalPayoff / paths.length) * discountFactor;
  const touchProbability = touchCount / paths.length;

  // Approximate Greeks using finite differences
  const bumpSize = 0.01;
  const upSpot = spot * (1 + bumpSize);
  const downSpot = spot * (1 - bumpSize);
  
  const upResult = doubleBarrierOption({ ...params, spot: upSpot });
  const downResult = doubleBarrierOption({ ...params, spot: downSpot });
  
  const delta = (upResult.price - downResult.price) / (2 * spot * bumpSize);
  const gamma = (upResult.price - 2 * price + downResult.price) / ((spot * bumpSize) * (spot * bumpSize));

  return {
    price,
    delta,
    gamma,
    theta: 0, // Simplified
    rho: 0, // Simplified
    vega: 0, // Simplified
    barrierDelta: 0,
    touchProbability
  };
}

/**
 * One-touch option pricing
 */
export function oneTouchOption(params: {
  spot: number;
  barrierLevel: number;
  timeToMaturity: number;
  riskFreeRate: number;
  dividendYield: number;
  volatility: number;
  isUpTouch: boolean;
  cashPayoff: number;
}): BarrierResult {
  const { spot, barrierLevel, timeToMaturity, riskFreeRate, dividendYield, volatility, isUpTouch, cashPayoff } = params;

  // Check if barrier already touched
  if ((isUpTouch && spot >= barrierLevel) || (!isUpTouch && spot <= barrierLevel)) {
    return {
      price: cashPayoff * Math.exp(-riskFreeRate * timeToMaturity),
      delta: 0,
      gamma: 0,
      theta: 0,
      rho: 0,
      vega: 0,
      barrierDelta: 0,
      touchProbability: 1
    };
  }

  // Analytical one-touch formula
  const mu = (riskFreeRate - dividendYield - 0.5 * volatility * volatility) / (volatility * volatility);
  const lambda = Math.sqrt(mu * mu + 2 * riskFreeRate / (volatility * volatility));
  
  const x = Math.log(barrierLevel / spot) / (volatility * Math.sqrt(timeToMaturity));
  
  let touchProb: number;
  if (isUpTouch) {
    touchProb = normalCDF(x - lambda * volatility * Math.sqrt(timeToMaturity)) + 
                Math.pow(barrierLevel / spot, 2 * lambda) * normalCDF(-x - lambda * volatility * Math.sqrt(timeToMaturity));
  } else {
    touchProb = normalCDF(-x + lambda * volatility * Math.sqrt(timeToMaturity)) + 
                Math.pow(barrierLevel / spot, 2 * lambda) * normalCDF(x + lambda * volatility * Math.sqrt(timeToMaturity));
  }

  const price = cashPayoff * Math.exp(-riskFreeRate * timeToMaturity) * touchProb;

  // Delta approximation
  const spotBump = spot * 0.01;
  const upParams = { ...params, spot: spot + spotBump };
  const upPrice = oneTouchOption(upParams).price;
  const delta = (upPrice - price) / spotBump;

  return {
    price,
    delta,
    gamma: 0, // Simplified
    theta: 0, // Simplified
    rho: 0, // Simplified
    vega: 0, // Simplified
    barrierDelta: 0,
    touchProbability: touchProb
  };
}

/**
 * No-touch option pricing (complement of one-touch)
 */
export function noTouchOption(params: {
  spot: number;
  barrierLevel: number;
  timeToMaturity: number;
  riskFreeRate: number;
  dividendYield: number;
  volatility: number;
  isUpBarrier: boolean;
  cashPayoff: number;
}): BarrierResult {
  const oneTouchResult = oneTouchOption({
    ...params,
    isUpTouch: params.isUpBarrier
  });

  const noTouchPrice = params.cashPayoff * Math.exp(-params.riskFreeRate * params.timeToMaturity) - oneTouchResult.price;

  return {
    price: noTouchPrice,
    delta: -oneTouchResult.delta,
    gamma: -oneTouchResult.gamma,
    theta: -oneTouchResult.theta,
    rho: -oneTouchResult.rho,
    vega: -oneTouchResult.vega,
    barrierDelta: -oneTouchResult.barrierDelta,
    touchProbability: 1 - oneTouchResult.touchProbability
  };
}

/**
 * Barrier option factory - chooses analytical or MC based on complexity
 */
export function priceBarrierOption(params: BarrierParams, mcConfig?: { numPaths: number; numSteps: number; seed?: number }): BarrierResult {
  // Try analytical first for simple cases
  const analyticalResult = analyticBarrierOption(params);
  
  if (analyticalResult && params.monitoring === 'CONTINUOUS') {
    return analyticalResult;
  }

  // Fall back to Monte Carlo
  const defaultMcConfig = {
    numPaths: 50000,
    numSteps: 252,
    seed: 12345
  };

  return monteCarloBarrierOption(params, mcConfig || defaultMcConfig);
}

/**
 * Barrier distance and monitoring utilities
 */
export class BarrierMonitor {
  /**
   * Calculate current distance to barrier
   */
  static getBarrierDistance(spot: number, barrierLevel: number): {
    absolute: number;
    percentage: number;
    isClose: boolean;
  } {
    const absolute = Math.abs(spot - barrierLevel);
    const percentage = absolute / barrierLevel;
    const isClose = percentage < 0.05; // Within 5%

    return { absolute, percentage, isClose };
  }

  /**
   * Estimate time to barrier touch (simplified)
   */
  static estimateTimeToTouch(
    spot: number,
    barrierLevel: number,
    volatility: number,
    drift: number
  ): number {
    const distance = Math.abs(Math.log(barrierLevel / spot));
    const effectiveVol = volatility * Math.sqrt(252); // Annualized
    
    // Simplified first-passage time estimate
    return distance / (effectiveVol + Math.abs(drift));
  }

  /**
   * Calculate barrier touch probability over given horizon
   */
  static touchProbability(
    spot: number,
    barrierLevel: number,
    timeHorizon: number,
    volatility: number,
    drift: number,
    isUpBarrier: boolean
  ): number {
    const mu = drift - 0.5 * volatility * volatility;
    const d = (Math.log(barrierLevel / spot) - mu * timeHorizon) / (volatility * Math.sqrt(timeHorizon));
    
    if (isUpBarrier) {
      return 1 - normalCDF(d) + Math.exp(2 * mu * Math.log(barrierLevel / spot) / (volatility * volatility)) * normalCDF(-d + 2 * Math.log(barrierLevel / spot) / (volatility * Math.sqrt(timeHorizon)));
    } else {
      return normalCDF(d) + Math.exp(2 * mu * Math.log(barrierLevel / spot) / (volatility * volatility)) * normalCDF(-d + 2 * Math.log(barrierLevel / spot) / (volatility * Math.sqrt(timeHorizon)));
    }
  }
}

/**
 * Standard normal CDF helper (same as in blackscholes.ts)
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
 * Standard normal PDF helper
 */
function normalPDF(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

