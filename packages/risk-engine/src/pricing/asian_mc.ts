import { GBMPathGenerator, PathConfig, PathAnalyzer } from '../paths';
import { BSParams } from './blackscholes';

/**
 * Asian option parameters
 */
export interface AsianParams extends Omit<BSParams, 'strike'> {
  strike?: number; // Optional for average strike options
  averagingType: 'ARITHMETIC' | 'GEOMETRIC';
  averagingPeriod: {
    start: number; // time from now to start averaging (in years)
    end: number;   // time from now to end averaging (in years)
  };
  observationFrequency: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  fixedAverage?: number; // For partially fixed Asian options
}

/**
 * Asian option result with path-dependent Greeks
 */
export interface AsianResult {
  price: number;
  delta: number;
  gamma: number;
  theta: number;
  rho: number;
  vega: number;
  // Path-dependent specific
  averageDelta: number; // sensitivity to current average
  convergenceError: number;
  numPaths: number;
}

/**
 * Monte Carlo pricing for Asian options using Pathwise and LRM Greeks
 */
export function monteCarloAsianOption(
  params: AsianParams,
  mcConfig: { numPaths: number; numSteps: number; seed?: number }
): AsianResult {
  const {
    spot,
    strike,
    timeToMaturity,
    riskFreeRate,
    dividendYield,
    volatility,
    optionType,
    averagingType,
    averagingPeriod,
    observationFrequency,
    fixedAverage
  } = params;

  const { numPaths, numSteps, seed } = mcConfig;
  
  const pathGenerator = new GBMPathGenerator(seed);
  
  // Determine averaging window in the simulation
  const avgStartTime = Math.max(0, averagingPeriod.start);
  const avgEndTime = Math.min(timeToMaturity, averagingPeriod.end);
  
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
  
  // Determine which time steps fall in averaging period
  const avgStartIndex = timeSteps.findIndex(t => t >= avgStartTime);
  const avgEndIndex = timeSteps.findIndex(t => t >= avgEndTime);
  
  let totalPayoff = 0;
  let totalPayoffSquared = 0;
  let totalDelta = 0; // For pathwise Greeks
  
  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);

  for (const path of paths) {
    // Calculate average over the averaging period
    const avgPrices = path.slice(Math.max(0, avgStartIndex), avgEndIndex + 1);
    
    let average: number;
    if (averagingType === 'ARITHMETIC') {
      average = PathAnalyzer.getArithmeticAverage(avgPrices);
    } else {
      average = PathAnalyzer.getGeometricAverage(avgPrices);
    }

    // Handle partially fixed averages
    if (fixedAverage !== undefined) {
      const totalObservations = avgPrices.length + 1; // +1 for the fixed part
      average = (average * avgPrices.length + fixedAverage) / totalObservations;
    }

    // Calculate payoff
    let payoff: number;
    let pathwiseDelta: number;

    if (strike !== undefined) {
      // Fixed strike Asian
      if (optionType === 'CALL') {
        payoff = Math.max(average - strike, 0);
        pathwiseDelta = payoff > 0 ? calculateAsianPathwiseDelta(path, avgPrices, averagingType, 'CALL') : 0;
      } else {
        payoff = Math.max(strike - average, 0);
        pathwiseDelta = payoff > 0 ? calculateAsianPathwiseDelta(path, avgPrices, averagingType, 'PUT') : 0;
      }
    } else {
      // Average strike Asian
      const finalSpot = path[path.length - 1];
      if (optionType === 'CALL') {
        payoff = Math.max(finalSpot - average, 0);
        pathwiseDelta = payoff > 0 ? 1 - calculateAsianPathwiseDelta(path, avgPrices, averagingType, 'CALL') : 0;
      } else {
        payoff = Math.max(average - finalSpot, 0);
        pathwiseDelta = payoff > 0 ? -1 + calculateAsianPathwiseDelta(path, avgPrices, averagingType, 'PUT') : 0;
      }
    }

    totalPayoff += payoff;
    totalPayoffSquared += payoff * payoff;
    totalDelta += pathwiseDelta;
  }

  const price = (totalPayoff / numPaths) * discountFactor;
  const delta = (totalDelta / numPaths) * discountFactor;
  
  // Calculate standard error for convergence assessment
  const variance = (totalPayoffSquared / numPaths - (totalPayoff / numPaths) ** 2);
  const standardError = Math.sqrt(variance / numPaths) * discountFactor;
  const convergenceError = 1.96 * standardError; // 95% confidence interval

  // Calculate other Greeks using finite differences
  const bumpSize = 0.01;
  
  // Gamma
  const upParams = { ...params, spot: spot * (1 + bumpSize) };
  const downParams = { ...params, spot: spot * (1 - bumpSize) };
  const upResult = monteCarloAsianOption(upParams, { ...mcConfig, numPaths: Math.min(numPaths, 10000) });
  const downResult = monteCarloAsianOption(downParams, { ...mcConfig, numPaths: Math.min(numPaths, 10000) });
  const gamma = (upResult.price - 2 * price + downResult.price) / ((spot * bumpSize) * (spot * bumpSize));

  // Vega
  const volBump = 0.01;
  const upVolParams = { ...params, volatility: volatility + volBump };
  const upVolResult = monteCarloAsianOption(upVolParams, { ...mcConfig, numPaths: Math.min(numPaths, 10000) });
  const vega = (upVolResult.price - price) / volBump / 100;

  // Theta (using time bump)
  const timeBump = 1 / 365;
  let theta = 0;
  if (timeToMaturity > timeBump) {
    const thetaParams = { ...params, timeToMaturity: timeToMaturity - timeBump };
    const thetaResult = monteCarloAsianOption(thetaParams, { ...mcConfig, numPaths: Math.min(numPaths, 10000) });
    theta = -(thetaResult.price - price) / timeBump / 365;
  }

  return {
    price,
    delta,
    gamma,
    theta,
    rho: 0, // Simplified - would require rate bump
    vega,
    averageDelta: 0, // Simplified - would require average level bump
    convergenceError,
    numPaths
  };
}

/**
 * Calculate pathwise delta for Asian options
 */
function calculateAsianPathwiseDelta(
  path: number[],
  avgPrices: number[],
  averagingType: 'ARITHMETIC' | 'GEOMETRIC',
  optionType: 'CALL' | 'PUT'
): number {
  const spot = path[0];
  
  if (averagingType === 'ARITHMETIC') {
    // For arithmetic average, delta is proportional to contribution to average
    return 1 / avgPrices.length;
  } else {
    // For geometric average, delta involves the current spot/average ratio
    const average = PathAnalyzer.getGeometricAverage(avgPrices);
    return spot / (average * avgPrices.length);
  }
}

/**
 * Closed-form geometric Asian option pricing (when available)
 */
export function geometricAsianOption(params: AsianParams): AsianResult | null {
  if (params.averagingType !== 'GEOMETRIC') {
    return null; // Only works for geometric
  }

  const {
    spot,
    strike,
    timeToMaturity,
    riskFreeRate,
    dividendYield,
    volatility,
    optionType,
    averagingPeriod
  } = params;

  if (!strike) {
    return null; // Need fixed strike for analytical solution
  }

  // Adjust parameters for geometric average
  const avgTime = (averagingPeriod.end - averagingPeriod.start);
  const adjustedVol = volatility * Math.sqrt((timeToMaturity + 2 * avgTime) / (3 * timeToMaturity));
  const adjustedRate = 0.5 * (riskFreeRate + dividendYield + volatility * volatility / 6);

  // Use Black-Scholes with adjusted parameters
  const adjustedParams = {
    spot,
    strike,
    timeToMaturity,
    riskFreeRate: adjustedRate,
    dividendYield,
    volatility: adjustedVol,
    optionType
  };

  // This is a simplified implementation - full analytical solution is more complex
  return null; // Fall back to Monte Carlo
}

/**
 * Control variate for Asian option variance reduction
 */
export function asianControlVariate(
  params: AsianParams,
  mcConfig: { numPaths: number; numSteps: number; seed?: number }
): AsianResult {
  // Use geometric Asian as control variate for arithmetic Asian
  if (params.averagingType !== 'ARITHMETIC') {
    return monteCarloAsianOption(params, mcConfig);
  }

  const pathGenerator = new GBMPathGenerator(mcConfig.seed);
  
  const pathConfig: PathConfig = {
    numPaths: mcConfig.numPaths,
    numSteps: mcConfig.numSteps,
    timeToMaturity: params.timeToMaturity,
    spot: params.spot,
    rate: params.riskFreeRate,
    dividend: params.dividendYield,
    volatility: params.volatility,
    antithetic: true
  };

  const paths = pathGenerator.generatePaths(pathConfig);
  const timeSteps = Array(mcConfig.numSteps + 1).fill(0).map((_, i) => i * params.timeToMaturity / mcConfig.numSteps);
  
  const avgStartIndex = timeSteps.findIndex(t => t >= params.averagingPeriod.start);
  const avgEndIndex = timeSteps.findIndex(t => t >= params.averagingPeriod.end);
  
  let totalArithPayoff = 0;
  let totalGeomPayoff = 0;
  let totalCrossProduct = 0;
  
  const discountFactor = Math.exp(-params.riskFreeRate * params.timeToMaturity);

  for (const path of paths) {
    const avgPrices = path.slice(Math.max(0, avgStartIndex), avgEndIndex + 1);
    
    const arithAverage = PathAnalyzer.getArithmeticAverage(avgPrices);
    const geomAverage = PathAnalyzer.getGeometricAverage(avgPrices);

    const arithPayoff = params.optionType === 'CALL'
      ? Math.max(arithAverage - (params.strike || 0), 0)
      : Math.max((params.strike || 0) - arithAverage, 0);
    
    const geomPayoff = params.optionType === 'CALL'
      ? Math.max(geomAverage - (params.strike || 0), 0)
      : Math.max((params.strike || 0) - geomAverage, 0);

    totalArithPayoff += arithPayoff;
    totalGeomPayoff += geomPayoff;
    totalCrossProduct += arithPayoff * geomPayoff;
  }

  const arithPrice = (totalArithPayoff / mcConfig.numPaths) * discountFactor;
  const geomPrice = (totalGeomPayoff / mcConfig.numPaths) * discountFactor;
  
  // Control variate coefficient
  const covariance = (totalCrossProduct / mcConfig.numPaths) - (totalArithPayoff / mcConfig.numPaths) * (totalGeomPayoff / mcConfig.numPaths);
  const geomVariance = (totalGeomPayoff * totalGeomPayoff / mcConfig.numPaths) - (totalGeomPayoff / mcConfig.numPaths) ** 2;
  
  const beta = geomVariance > 0 ? covariance / geomVariance : 0;
  
  // Get theoretical geometric price (if available)
  const geomTheoretical = geometricAsianOption(params);
  const controlVariatePrice = geomTheoretical 
    ? arithPrice - beta * (geomPrice - geomTheoretical.price)
    : arithPrice;

  // Calculate Greeks using finite differences
  const bumpSize = 0.01;
  const upParams = { ...params, spot: params.spot * (1 + bumpSize) };
  const downParams = { ...params, spot: params.spot * (1 - bumpSize) };
  
  const upResult = asianControlVariate(upParams, { ...mcConfig, numPaths: Math.min(mcConfig.numPaths, 10000) });
  const downResult = asianControlVariate(downParams, { ...mcConfig, numPaths: Math.min(mcConfig.numPaths, 10000) });
  
  const delta = (upResult.price - downResult.price) / (2 * params.spot * bumpSize);
  const gamma = (upResult.price - 2 * controlVariatePrice + downResult.price) / ((params.spot * bumpSize) * (params.spot * bumpSize));

  // Vega
  const volBump = 0.01;
  const upVolParams = { ...params, volatility: params.volatility + volBump };
  const upVolResult = asianControlVariate(upVolParams, { ...mcConfig, numPaths: Math.min(mcConfig.numPaths, 10000) });
  const vega = (upVolResult.price - controlVariatePrice) / volBump / 100;

  // Theta
  const timeBump = 1 / 365;
  let theta = 0;
  if (params.timeToMaturity > timeBump) {
    const thetaParams = { ...params, timeToMaturity: params.timeToMaturity - timeBump };
    const thetaResult = asianControlVariate(thetaParams, { ...mcConfig, numPaths: Math.min(mcConfig.numPaths, 10000) });
    theta = -(thetaResult.price - controlVariatePrice) / timeBump / 365;
  }

  // Estimate convergence error
  const arithVariance = (totalArithPayoff * totalArithPayoff / mcConfig.numPaths) - (totalArithPayoff / mcConfig.numPaths) ** 2;
  const standardError = Math.sqrt(arithVariance / mcConfig.numPaths) * discountFactor;
  const convergenceError = 1.96 * standardError;

  return {
    price: controlVariatePrice,
    delta,
    gamma,
    theta,
    rho: 0, // Simplified
    vega,
    averageDelta: 0, // Would require special calculation
    convergenceError,
    numPaths: mcConfig.numPaths
  };
}

/**
 * Likelihood Ratio Method (LRM) Greeks for Asian options
 */
export function asianLRMGreeks(
  params: AsianParams,
  mcConfig: { numPaths: number; numSteps: number; seed?: number }
): {
  delta: number;
  vega: number;
  rho: number;
  convergenceErrors: { delta: number; vega: number; rho: number };
} {
  const pathGenerator = new GBMPathGenerator(mcConfig.seed);
  
  const pathConfig: PathConfig = {
    numPaths: mcConfig.numPaths,
    numSteps: mcConfig.numSteps,
    timeToMaturity: params.timeToMaturity,
    spot: params.spot,
    rate: params.riskFreeRate,
    dividend: params.dividendYield,
    volatility: params.volatility,
    antithetic: true
  };

  const paths = pathGenerator.generatePaths(pathConfig);
  const timeSteps = Array(mcConfig.numSteps + 1).fill(0).map((_, i) => i * params.timeToMaturity / mcConfig.numSteps);
  
  const avgStartIndex = timeSteps.findIndex(t => t >= params.averagingPeriod.start);
  const avgEndIndex = timeSteps.findIndex(t => t >= params.averagingPeriod.end);
  
  let sumPayoff = 0;
  let sumDeltaLR = 0;
  let sumVegaLR = 0;
  let sumRhoLR = 0;
  
  let sumPayoffSquared = 0;
  let sumDeltaLRSquared = 0;
  let sumVegaLRSquared = 0;
  
  const discountFactor = Math.exp(-params.riskFreeRate * params.timeToMaturity);
  const dt = params.timeToMaturity / mcConfig.numSteps;

  for (const path of paths) {
    const avgPrices = path.slice(Math.max(0, avgStartIndex), avgEndIndex + 1);
    
    const average = params.averagingType === 'ARITHMETIC'
      ? PathAnalyzer.getArithmeticAverage(avgPrices)
      : PathAnalyzer.getGeometricAverage(avgPrices);

    const payoff = params.strike !== undefined
      ? (params.optionType === 'CALL' 
          ? Math.max(average - params.strike, 0)
          : Math.max(params.strike - average, 0))
      : (params.optionType === 'CALL'
          ? Math.max(path[path.length - 1] - average, 0)
          : Math.max(average - path[path.length - 1], 0));

    // LRM weights
    let deltaWeight = 0;
    let vegaWeight = 0;
    let rhoWeight = 0;

    // Calculate LRM weights based on path
    for (let i = 1; i < path.length; i++) {
      const logReturn = Math.log(path[i] / path[i - 1]);
      const expectedLogReturn = (params.riskFreeRate - params.dividendYield - 0.5 * params.volatility * params.volatility) * dt;
      const innovation = (logReturn - expectedLogReturn) / (params.volatility * Math.sqrt(dt));
      
      // Delta weight: d(log S_T)/dS_0
      deltaWeight += innovation / (params.spot * params.volatility * Math.sqrt(dt));
      
      // Vega weight: d(log S_T)/dσ
      vegaWeight += innovation / params.volatility - Math.sqrt(dt);
      
      // Rho weight: d(log S_T)/dr
      rhoWeight += dt;
    }

    const deltaLR = payoff * deltaWeight;
    const vegaLR = payoff * vegaWeight;
    const rhoLR = payoff * rhoWeight;

    sumPayoff += payoff;
    sumDeltaLR += deltaLR;
    sumVegaLR += vegaLR;
    sumRhoLR += rhoLR;
    
    sumPayoffSquared += payoff * payoff;
    sumDeltaLRSquared += deltaLR * deltaLR;
    sumVegaLRSquared += vegaLR * vegaLR;
  }

  const delta = (sumDeltaLR / mcConfig.numPaths) * discountFactor;
  const vega = (sumVegaLR / mcConfig.numPaths) * discountFactor / 100;
  const rho = (sumRhoLR / mcConfig.numPaths) * discountFactor / 100;

  // Calculate convergence errors
  const deltaVariance = (sumDeltaLRSquared / mcConfig.numPaths - (sumDeltaLR / mcConfig.numPaths) ** 2);
  const vegaVariance = (sumVegaLRSquared / mcConfig.numPaths - (sumVegaLR / mcConfig.numPaths) ** 2);
  
  const deltaError = 1.96 * Math.sqrt(deltaVariance / mcConfig.numPaths) * discountFactor;
  const vegaError = 1.96 * Math.sqrt(vegaVariance / mcConfig.numPaths) * discountFactor / 100;

  return {
    delta,
    vega,
    rho,
    convergenceErrors: {
      delta: deltaError,
      vega: vegaError,
      rho: 0 // Simplified
    }
  };
}

/**
 * Asian option with discrete monitoring
 */
export function discreteAsianOption(
  params: AsianParams & { observationDates: Date[] },
  mcConfig: { numPaths: number; seed?: number }
): AsianResult {
  const { observationDates } = params;
  
  // Convert observation dates to time fractions
  const now = new Date();
  const maturityTime = params.timeToMaturity * 365 * 24 * 60 * 60 * 1000; // Convert to milliseconds
  
  const observationTimes = observationDates
    .map(date => (date.getTime() - now.getTime()) / (365 * 24 * 60 * 60 * 1000))
    .filter(t => t >= 0 && t <= params.timeToMaturity)
    .sort((a, b) => a - b);

  if (observationTimes.length === 0) {
    throw new Error('No valid observation dates found');
  }

  const pathGenerator = new GBMPathGenerator(mcConfig.seed);
  
  let totalPayoff = 0;
  let totalPayoffSquared = 0;
  const discountFactor = Math.exp(-params.riskFreeRate * params.timeToMaturity);

  for (let i = 0; i < mcConfig.numPaths; i++) {
    // Generate path only at observation times
    const observedPrices = [params.spot];
    let currentSpot = params.spot;
    let currentTime = 0;

    for (const obsTime of observationTimes) {
      const dt = obsTime - currentTime;
      if (dt > 0) {
        const drift = (params.riskFreeRate - params.dividendYield - 0.5 * params.volatility * params.volatility) * dt;
        const diffusion = params.volatility * Math.sqrt(dt);
        const z = (pathGenerator as any).rng.nextGaussian();
        
        currentSpot = currentSpot * Math.exp(drift + diffusion * z);
        observedPrices.push(currentSpot);
        currentTime = obsTime;
      }
    }

    // Calculate average
    const average = params.averagingType === 'ARITHMETIC'
      ? PathAnalyzer.getArithmeticAverage(observedPrices.slice(1)) // Exclude initial spot
      : PathAnalyzer.getGeometricAverage(observedPrices.slice(1));

    // Calculate payoff
    const payoff = params.strike !== undefined
      ? (params.optionType === 'CALL' 
          ? Math.max(average - params.strike, 0)
          : Math.max(params.strike - average, 0))
      : (params.optionType === 'CALL'
          ? Math.max(currentSpot - average, 0)
          : Math.max(average - currentSpot, 0));

    totalPayoff += payoff;
    totalPayoffSquared += payoff * payoff;
  }

  const price = (totalPayoff / mcConfig.numPaths) * discountFactor;
  
  // Estimate convergence
  const variance = (totalPayoffSquared / mcConfig.numPaths - (totalPayoff / mcConfig.numPaths) ** 2);
  const convergenceError = 1.96 * Math.sqrt(variance / mcConfig.numPaths) * discountFactor;

  // Simplified Greeks calculation
  const bumpSize = 0.01;
  const upParams = { ...params, spot: params.spot * (1 + bumpSize) };
  const upResult = discreteAsianOption(upParams, { ...mcConfig, numPaths: Math.min(mcConfig.numPaths, 10000) });
  const delta = (upResult.price - price) / (params.spot * bumpSize);

  return {
    price,
    delta,
    gamma: 0, // Simplified
    theta: 0, // Simplified
    rho: 0,
    vega: 0, // Simplified
    averageDelta: 0,
    convergenceError,
    numPaths: mcConfig.numPaths
  };
}

