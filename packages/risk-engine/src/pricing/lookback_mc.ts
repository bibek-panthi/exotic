import { GBMPathGenerator, PathConfig, PathAnalyzer } from '../paths';
import { BSParams } from './blackscholes';

/**
 * Lookback option parameters
 */
export interface LookbackParams extends BSParams {
  lookbackType: 'FIXED_STRIKE' | 'FLOATING_STRIKE';
  extremeType: 'MAX' | 'MIN';
  fixedStrike?: number; // For fixed strike lookback
  currentExtreme?: number; // For partially elapsed lookback
}

/**
 * Lookback option result
 */
export interface LookbackResult {
  price: number;
  delta: number;
  gamma: number;
  theta: number;
  rho: number;
  vega: number;
  extremeDelta: number; // sensitivity to current extreme level
  convergenceError: number;
  numPaths: number;
}

/**
 * Monte Carlo pricing for lookback options
 */
export function monteCarloLookbackOption(
  params: LookbackParams,
  mcConfig: { numPaths: number; numSteps: number; seed?: number }
): LookbackResult {
  const {
    spot,
    timeToMaturity,
    riskFreeRate,
    dividendYield,
    volatility,
    optionType,
    lookbackType,
    extremeType,
    fixedStrike,
    currentExtreme
  } = params;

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
  
  let totalPayoff = 0;
  let totalPayoffSquared = 0;
  let totalDelta = 0;
  
  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);

  for (const path of paths) {
    // Find extreme value over the path
    const pathExtreme = extremeType === 'MAX' 
      ? PathAnalyzer.getMaximum(path)
      : PathAnalyzer.getMinimum(path);
    
    // Combine with current extreme if partially elapsed
    const totalExtreme = currentExtreme !== undefined
      ? (extremeType === 'MAX' 
          ? Math.max(currentExtreme, pathExtreme)
          : Math.min(currentExtreme, pathExtreme))
      : pathExtreme;

    const finalSpot = path[path.length - 1];
    
    let payoff: number;
    let pathwiseDelta: number;

    if (lookbackType === 'FIXED_STRIKE') {
      // Fixed strike lookback
      const strike = fixedStrike || params.strike || spot;
      
      if (extremeType === 'MAX') {
        // Lookback call with fixed strike
        payoff = Math.max(totalExtreme - strike, 0);
        pathwiseDelta = payoff > 0 ? calculateLookbackPathwiseDelta(path, totalExtreme, 'MAX') : 0;
      } else {
        // Lookback put with fixed strike
        payoff = Math.max(strike - totalExtreme, 0);
        pathwiseDelta = payoff > 0 ? -calculateLookbackPathwiseDelta(path, totalExtreme, 'MIN') : 0;
      }
    } else {
      // Floating strike lookback
      if (extremeType === 'MIN' && optionType === 'CALL') {
        // Lookback call with floating strike (strike = minimum)
        payoff = finalSpot - totalExtreme;
        pathwiseDelta = 1 - calculateLookbackPathwiseDelta(path, totalExtreme, 'MIN');
      } else if (extremeType === 'MAX' && optionType === 'PUT') {
        // Lookback put with floating strike (strike = maximum)
        payoff = totalExtreme - finalSpot;
        pathwiseDelta = calculateLookbackPathwiseDelta(path, totalExtreme, 'MAX') - 1;
      } else {
        throw new Error('Invalid combination of lookback type and option type');
      }
    }

    totalPayoff += payoff;
    totalPayoffSquared += payoff * payoff;
    totalDelta += pathwiseDelta;
  }

  const price = (totalPayoff / numPaths) * discountFactor;
  const delta = (totalDelta / numPaths) * discountFactor;
  
  // Calculate convergence error
  const variance = (totalPayoffSquared / numPaths - (totalPayoff / numPaths) ** 2);
  const standardError = Math.sqrt(variance / numPaths) * discountFactor;
  const convergenceError = 1.96 * standardError;

  // Calculate other Greeks using finite differences
  const bumpSize = 0.01;
  
  // Gamma
  const upParams = { ...params, spot: spot * (1 + bumpSize) };
  const downParams = { ...params, spot: spot * (1 - bumpSize) };
  const upResult = monteCarloLookbackOption(upParams, { ...mcConfig, numPaths: Math.min(numPaths, 10000) });
  const downResult = monteCarloLookbackOption(downParams, { ...mcConfig, numPaths: Math.min(numPaths, 10000) });
  const gamma = (upResult.price - 2 * price + downResult.price) / ((spot * bumpSize) * (spot * bumpSize));

  // Vega
  const volBump = 0.01;
  const upVolParams = { ...params, volatility: volatility + volBump };
  const upVolResult = monteCarloLookbackOption(upVolParams, { ...mcConfig, numPaths: Math.min(numPaths, 10000) });
  const vega = (upVolResult.price - price) / volBump / 100;

  // Theta
  const timeBump = 1 / 365;
  let theta = 0;
  if (timeToMaturity > timeBump) {
    const thetaParams = { ...params, timeToMaturity: timeToMaturity - timeBump };
    const thetaResult = monteCarloLookbackOption(thetaParams, { ...mcConfig, numPaths: Math.min(numPaths, 10000) });
    theta = -(thetaResult.price - price) / timeBump / 365;
  }

  return {
    price,
    delta,
    gamma,
    theta,
    rho: 0, // Simplified
    vega,
    extremeDelta: 0, // Would require extreme level bump
    convergenceError,
    numPaths
  };
}

/**
 * Calculate pathwise delta for lookback options
 */
function calculateLookbackPathwiseDelta(
  path: number[],
  extreme: number,
  extremeType: 'MAX' | 'MIN'
): number {
  const spot = path[0];
  
  // Find where extreme occurred
  const extremeIndex = extremeType === 'MAX'
    ? path.findIndex(price => price === extreme)
    : path.findIndex(price => price === extreme);
  
  if (extremeIndex === -1) return 0;
  
  // Pathwise derivative depends on whether extreme is at initial spot
  if (extremeIndex === 0) {
    return 1; // Extreme is the initial spot
  }
  
  // For intermediate extremes, derivative is more complex
  // Simplified approximation
  return spot / extreme;
}

/**
 * Analytical lookback option pricing (where available)
 */
export function analyticalLookbackOption(params: LookbackParams): LookbackResult | null {
  // Analytical solutions exist for some lookback options but are complex
  // For now, we'll implement a simplified version for floating strike lookback
  
  if (params.lookbackType !== 'FLOATING_STRIKE') {
    return null; // Use MC for fixed strike
  }

  const { spot, timeToMaturity, riskFreeRate, dividendYield, volatility, optionType, extremeType } = params;
  
  // Simplified analytical approximation
  const b = riskFreeRate - dividendYield;
  const sigma2 = volatility * volatility;
  
  // This is a very simplified approximation - full analytical solutions are much more complex
  const adjustedVol = volatility * Math.sqrt(timeToMaturity);
  const d1 = (Math.log(spot / spot) + (b + 0.5 * sigma2) * timeToMaturity) / adjustedVol;
  
  // Placeholder pricing - would need full Goldman-Sosin-Gatto formula
  const approximatePrice = spot * Math.exp(-dividendYield * timeToMaturity) * 
                          (normalCDF(d1) - 0.5 * sigma2 / b * normalCDF(d1 - adjustedVol));

  return {
    price: approximatePrice,
    delta: 0.8, // Simplified
    gamma: 0, // Simplified
    theta: 0, // Simplified
    rho: 0,
    vega: 0, // Simplified
    extremeDelta: 0,
    convergenceError: 0,
    numPaths: 0
  };
}

/**
 * Lookback option with partial fixing
 */
export function partialLookbackOption(
  params: LookbackParams & {
    fixedExtreme: number;
    fixingRatio: number; // 0-1, how much of the period is already fixed
  },
  mcConfig: { numPaths: number; numSteps: number; seed?: number }
): LookbackResult {
  const { fixedExtreme, fixingRatio } = params;
  
  // Adjust time to maturity for remaining period
  const remainingTime = params.timeToMaturity * (1 - fixingRatio);
  
  if (remainingTime <= 0) {
    // Fully fixed - calculate final payoff
    const finalPayoff = params.lookbackType === 'FIXED_STRIKE'
      ? (params.optionType === 'CALL' 
          ? Math.max(fixedExtreme - (params.fixedStrike || params.strike || 0), 0)
          : Math.max((params.fixedStrike || params.strike || 0) - fixedExtreme, 0))
      : (params.optionType === 'CALL'
          ? params.spot - fixedExtreme
          : fixedExtreme - params.spot);

    return {
      price: finalPayoff * Math.exp(-params.riskFreeRate * params.timeToMaturity),
      delta: 0,
      gamma: 0,
      theta: 0,
      rho: 0,
      vega: 0,
      extremeDelta: 0,
      convergenceError: 0,
      numPaths: 0
    };
  }

  // Run MC for remaining period with current extreme as starting point
  const adjustedParams = {
    ...params,
    timeToMaturity: remainingTime,
    currentExtreme: fixedExtreme
  };

  return monteCarloLookbackOption(adjustedParams, mcConfig);
}

/**
 * Standard normal CDF (same as other pricing modules)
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

