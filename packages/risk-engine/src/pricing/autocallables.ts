import { GBMPathGenerator } from '../paths';
import { DeterministicRNG } from '../rng';

/**
 * Autocallable note parameters
 */
export interface AutocallableParams {
  spot: number;
  timeToMaturity: number;
  riskFreeRate: number;
  dividendYield: number;
  volatility: number;
  notional: number;
  
  // Autocall structure
  autocallLevels: number[]; // Barrier levels for each observation
  autocallCoupons: number[]; // Coupon rates for each observation
  observationDates: Date[]; // Observation dates
  
  // Protection features
  protectionBarrier?: number; // Knock-in barrier
  protectionType: 'EUROPEAN' | 'AMERICAN' | 'BERMUDAN';
  
  // Memory features
  hasMemory: boolean; // Memory on missed coupons
  
  // Final payoff
  participationRate: number; // Participation in final performance
  isWorstOf?: boolean; // For multi-asset autocallables
  
  // Additional features
  isReverse?: boolean; // Reverse autocallable
  isPhoenix?: boolean; // Phoenix autocallable (memory + barrier)
  stepDownSchedule?: number[]; // Step-down barriers
}

/**
 * Multi-asset autocallable parameters
 */
export interface MultiAssetAutocallableParams extends Omit<AutocallableParams, 'spot' | 'volatility' | 'dividendYield'> {
  spots: number[];
  volatilities: number[];
  dividendYields: number[];
  correlationMatrix: number[][];
  basketType: 'WORST_OF' | 'BEST_OF' | 'RAINBOW_AVERAGE';
  basketWeights?: number[];
}

/**
 * Autocallable pricing result
 */
export interface AutocallableResult {
  price: number;
  couponPV: number;
  protectionValue: number;
  autocallProbability: number[];
  knockInProbability: number;
  averageLife: number;
  delta: number;
  gamma: number;
  vega: number;
  theta: number;
  rho: number;
  pathStats: {
    autocallPaths: number;
    knockInPaths: number;
    survivalPaths: number;
  };
}

/**
 * Price single-asset autocallable note using Monte Carlo
 */
export function priceAutocallableNote(
  params: AutocallableParams,
  mcConfig: {
    numPaths: number;
    numSteps: number;
    seed?: number;
    useAntithetic?: boolean;
  } = { numPaths: 100000, numSteps: 252 }
): AutocallableResult {
  const {
    spot,
    timeToMaturity,
    riskFreeRate,
    dividendYield,
    volatility,
    notional,
    autocallLevels,
    autocallCoupons,
    observationDates,
    protectionBarrier,
    protectionType,
    hasMemory,
    participationRate,
    isReverse = false,
    isPhoenix = false,
    stepDownSchedule
  } = params;

  const { numPaths, numSteps, seed, useAntithetic } = mcConfig;
  const pathGenerator = new GBMPathGenerator(seed);
  const dt = timeToMaturity / numSteps;
  
  let totalPayoff = 0;
  let autocallCount = Array(autocallLevels.length).fill(0);
  let knockInCount = 0;
  let survivalCount = 0;
  
  const numSimPaths = useAntithetic ? numPaths / 2 : numPaths;
  
  for (let pathIdx = 0; pathIdx < numSimPaths; pathIdx++) {
    // Generate primary path
    const paths = pathGenerator.generatePaths({
      numPaths: 1,
      numSteps,
      timeToMaturity,
      spot,
      rate: riskFreeRate,
      dividend: dividendYield,
      volatility
    });
    const path = paths[0];
    const pathPayoff = calculateAutocallablePayoff(path, params, observationDates, dt);
    totalPayoff += pathPayoff.payoff;
    
    // Update statistics
    if (pathPayoff.autocallIndex >= 0) {
      autocallCount[pathPayoff.autocallIndex]++;
    } else if (pathPayoff.knockedIn) {
      knockInCount++;
    } else {
      survivalCount++;
    }
    
    // Antithetic path if enabled
    if (useAntithetic) {
      const antitheticPath = generateAntitheticPath(path, spot);
      const antitheticPayoff = calculateAutocallablePayoff(antitheticPath, params, observationDates, dt);
      totalPayoff += antitheticPayoff.payoff;
      
      if (antitheticPayoff.autocallIndex >= 0) {
        autocallCount[antitheticPayoff.autocallIndex]++;
      } else if (antitheticPayoff.knockedIn) {
        knockInCount++;
      } else {
        survivalCount++;
      }
    }
  }
  
  const effectivePaths = useAntithetic ? numPaths : numSimPaths;
  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);
  const price = (totalPayoff / effectivePaths) * discountFactor * notional;
  
  // Calculate statistics
  const autocallProbability = autocallCount.map(count => count / effectivePaths);
  const knockInProbability = knockInCount / effectivePaths;
  const averageLife = calculateAverageLife(autocallProbability, observationDates);
  
  // Calculate coupon PV and protection value
  const couponPV = calculateCouponPV(params, autocallProbability);
  const protectionValue = calculateProtectionValue(params, knockInProbability);
  
  // Calculate Greeks using finite differences
  const greeks = calculateAutocallableGreeks(params, mcConfig);
  
  return {
    price,
    couponPV,
    protectionValue,
    autocallProbability,
    knockInProbability,
    averageLife,
    ...greeks,
    pathStats: {
      autocallPaths: autocallCount.reduce((sum, count) => sum + count, 0),
      knockInPaths: knockInCount,
      survivalPaths: survivalCount
    }
  };
}

/**
 * Price multi-asset autocallable note
 */
export function priceMultiAssetAutocallable(
  params: MultiAssetAutocallableParams,
  mcConfig: {
    numPaths: number;
    numSteps: number;
    seed?: number;
    useAntithetic?: boolean;
  } = { numPaths: 100000, numSteps: 252 }
): AutocallableResult {
  const {
    spots,
    timeToMaturity,
    riskFreeRate,
    volatilities,
    dividendYields,
    correlationMatrix,
    basketType,
    basketWeights,
    autocallLevels,
    autocallCoupons,
    observationDates,
    protectionBarrier,
    hasMemory,
    participationRate
  } = params;

  const { numPaths, numSteps, seed, useAntithetic } = mcConfig;
  const pathGenerator = new GBMPathGenerator(seed);
  const dt = timeToMaturity / numSteps;
  const numAssets = spots.length;
  
  let totalPayoff = 0;
  let autocallCount = Array(autocallLevels.length).fill(0);
  let knockInCount = 0;
  let survivalCount = 0;
  
  const numSimPaths = useAntithetic ? numPaths / 2 : numPaths;
  
  for (let pathIdx = 0; pathIdx < numSimPaths; pathIdx++) {
    // Generate correlated paths for all assets (simplified)
    const paths = spots.map((spot, i) => 
      pathGenerator.generatePaths({
        numPaths: 1,
        numSteps,
        timeToMaturity,
        spot,
        rate: riskFreeRate,
        dividend: dividendYields[i],
        volatility: volatilities[i]
      })[0]
    );
    
    // Calculate basket performance at each observation
    const basketPath = calculateBasketPerformance(paths, basketType, basketWeights);
    
    const pathPayoff = calculateAutocallablePayoff(basketPath, {
      ...params,
      spot: 100, // Normalized basket initial value
      volatility: 0.2, // Will be overridden
      dividendYield: 0
    }, observationDates, dt);
    
    totalPayoff += pathPayoff.payoff;
    
    // Update statistics
    if (pathPayoff.autocallIndex >= 0) {
      autocallCount[pathPayoff.autocallIndex]++;
    } else if (pathPayoff.knockedIn) {
      knockInCount++;
    } else {
      survivalCount++;
    }
  }
  
  const effectivePaths = useAntithetic ? numPaths : numSimPaths;
  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);
  const price = (totalPayoff / effectivePaths) * discountFactor * params.notional;
  
  // Calculate statistics
  const autocallProbability = autocallCount.map(count => count / effectivePaths);
  const knockInProbability = knockInCount / effectivePaths;
  const averageLife = calculateAverageLife(autocallProbability, observationDates);
  
  // Calculate coupon PV and protection value (simplified for multi-asset)
  const couponPV = 0; // Would calculate based on multi-asset params
  const protectionValue = 0; // Would calculate based on multi-asset params
  
  return {
    price,
    couponPV,
    protectionValue,
    autocallProbability,
    knockInProbability,
    averageLife,
    delta: 0, // Would need multi-asset Greeks calculation
    gamma: 0,
    vega: 0,
    theta: 0,
    rho: 0,
    pathStats: {
      autocallPaths: autocallCount.reduce((sum, count) => sum + count, 0),
      knockInPaths: knockInCount,
      survivalPaths: survivalCount
    }
  };
}

/**
 * Calculate autocallable payoff for a single path
 */
function calculateAutocallablePayoff(
  path: number[],
  params: AutocallableParams,
  observationDates: Date[],
  dt: number
): {
  payoff: number;
  autocallIndex: number;
  knockedIn: boolean;
} {
  const {
    spot,
    autocallLevels,
    autocallCoupons,
    protectionBarrier,
    protectionType,
    hasMemory,
    participationRate,
    isReverse = false,
    isPhoenix = false,
    stepDownSchedule
  } = params;

  let knockedIn = false;
  let missedCoupons = 0;
  
  // Check for knock-in throughout the path if American protection
  if (protectionType === 'AMERICAN' && protectionBarrier) {
    for (const price of path) {
      if (price <= protectionBarrier * spot) {
        knockedIn = true;
        break;
      }
    }
  }
  
  // Check autocall conditions at observation dates
  for (let i = 0; i < observationDates.length; i++) {
    const obsIndex = Math.floor((i + 1) * path.length / observationDates.length);
    const obsPrice = path[Math.min(obsIndex, path.length - 1)];
    
    // Determine autocall barrier (with step-down if applicable)
    let autocallBarrier = autocallLevels[i];
    if (stepDownSchedule && stepDownSchedule[i]) {
      autocallBarrier = stepDownSchedule[i];
    }
    
    const performance = obsPrice / spot;
    const autocallCondition = isReverse ? 
      performance <= autocallBarrier : 
      performance >= autocallBarrier;
    
    if (autocallCondition) {
      // Autocall triggered
      let couponPayment = autocallCoupons[i];
      
      // Add memory coupons if applicable
      if (hasMemory) {
        couponPayment += missedCoupons;
      }
      
      return {
        payoff: 1 + couponPayment, // Return notional + coupon
        autocallIndex: i,
        knockedIn: false
      };
    } else {
      // Missed autocall
      if (hasMemory) {
        missedCoupons += autocallCoupons[i];
      }
    }
    
    // Check for knock-in at observation date if European/Bermudan protection
    if ((protectionType === 'EUROPEAN' || protectionType === 'BERMUDAN') && 
        protectionBarrier && obsPrice <= protectionBarrier * spot) {
      knockedIn = true;
    }
  }
  
  // Final payoff if no autocall
  const finalPrice = path[path.length - 1];
  const finalPerformance = finalPrice / spot;
  
  if (knockedIn) {
    // Protection breached - participate in downside
    const downside = Math.min(finalPerformance, 1);
    return {
      payoff: downside * participationRate,
      autocallIndex: -1,
      knockedIn: true
    };
  } else {
    // No knock-in - capital protected with participation
    const upside = Math.max(finalPerformance - 1, 0);
    let finalCoupon = 0;
    
    if (hasMemory) {
      finalCoupon = missedCoupons;
    }
    
    return {
      payoff: 1 + upside * participationRate + finalCoupon,
      autocallIndex: -1,
      knockedIn: false
    };
  }
}

/**
 * Calculate basket performance for multi-asset autocallables
 */
function calculateBasketPerformance(
  paths: number[][],
  basketType: 'WORST_OF' | 'BEST_OF' | 'RAINBOW_AVERAGE',
  basketWeights?: number[]
): number[] {
  const numSteps = paths[0].length;
  const numAssets = paths.length;
  const basketPath: number[] = [];
  
  for (let step = 0; step < numSteps; step++) {
    const prices = paths.map(path => path[step]);
    let basketValue: number;
    
    switch (basketType) {
      case 'WORST_OF':
        basketValue = Math.min(...prices);
        break;
      case 'BEST_OF':
        basketValue = Math.max(...prices);
        break;
      case 'RAINBOW_AVERAGE':
        if (basketWeights) {
          basketValue = prices.reduce((sum, price, i) => sum + price * basketWeights[i], 0);
        } else {
          basketValue = prices.reduce((sum, price) => sum + price, 0) / numAssets;
        }
        break;
      default:
        basketValue = prices[0];
    }
    
    basketPath.push(basketValue);
  }
  
  return basketPath;
}

/**
 * Generate antithetic path
 */
function generateAntitheticPath(originalPath: number[], spot: number): number[] {
  const antitheticPath = [spot];
  
  for (let i = 1; i < originalPath.length; i++) {
    const originalReturn = Math.log(originalPath[i] / originalPath[i - 1]);
    const antitheticReturn = -originalReturn;
    const antitheticPrice = antitheticPath[i - 1] * Math.exp(antitheticReturn);
    antitheticPath.push(antitheticPrice);
  }
  
  return antitheticPath;
}

/**
 * Calculate average life of autocallable
 */
function calculateAverageLife(
  autocallProbability: number[],
  observationDates: Date[]
): number {
  let averageLife = 0;
  
  for (let i = 0; i < autocallProbability.length; i++) {
    const timeToObs = (observationDates[i].getTime() - Date.now()) / (365.25 * 24 * 60 * 60 * 1000);
    averageLife += autocallProbability[i] * Math.max(timeToObs, 0);
  }
  
  return averageLife;
}

/**
 * Calculate present value of coupons
 */
function calculateCouponPV(
  params: AutocallableParams,
  autocallProbability: number[]
): number {
  const { riskFreeRate, autocallCoupons, observationDates } = params;
  let couponPV = 0;
  
  for (let i = 0; i < autocallCoupons.length; i++) {
    const timeToObs = (observationDates[i].getTime() - Date.now()) / (365.25 * 24 * 60 * 60 * 1000);
    const discountFactor = Math.exp(-riskFreeRate * Math.max(timeToObs, 0));
    couponPV += autocallProbability[i] * autocallCoupons[i] * discountFactor;
  }
  
  return couponPV;
}

/**
 * Calculate protection value
 */
function calculateProtectionValue(
  params: AutocallableParams,
  knockInProbability: number
): number {
  const { riskFreeRate, timeToMaturity, participationRate } = params;
  const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);
  
  // Simplified protection value calculation
  const expectedLoss = knockInProbability * 0.5 * participationRate; // Assume 50% loss on average
  return expectedLoss * discountFactor;
}

/**
 * Calculate Greeks for autocallable using finite differences
 */
function calculateAutocallableGreeks(
  params: AutocallableParams,
  mcConfig: any
): {
  delta: number;
  gamma: number;
  vega: number;
  theta: number;
  rho: number;
} {
  const { spot, volatility, timeToMaturity, riskFreeRate } = params;
  
  // Bump sizes
  const spotBump = 0.01 * spot;
  const volBump = 0.01;
  const timeBump = 1 / 365;
  const rateBump = 0.0001;
  
  // Base price
  const baseResult = priceAutocallableNote(params, { ...mcConfig, numPaths: 50000 });
  const basePrice = baseResult.price;
  
  // Delta
  const upSpotParams = { ...params, spot: spot + spotBump };
  const downSpotParams = { ...params, spot: spot - spotBump };
  const upSpotPrice = priceAutocallableNote(upSpotParams, { ...mcConfig, numPaths: 50000 }).price;
  const downSpotPrice = priceAutocallableNote(downSpotParams, { ...mcConfig, numPaths: 50000 }).price;
  const delta = (upSpotPrice - downSpotPrice) / (2 * spotBump);
  
  // Gamma
  const gamma = (upSpotPrice - 2 * basePrice + downSpotPrice) / (spotBump * spotBump);
  
  // Vega
  const upVolParams = { ...params, volatility: volatility + volBump };
  const downVolParams = { ...params, volatility: volatility - volBump };
  const upVolPrice = priceAutocallableNote(upVolParams, { ...mcConfig, numPaths: 50000 }).price;
  const downVolPrice = priceAutocallableNote(downVolParams, { ...mcConfig, numPaths: 50000 }).price;
  const vega = (upVolPrice - downVolPrice) / (2 * volBump);
  
  // Theta
  const thetaParams = { ...params, timeToMaturity: timeToMaturity - timeBump };
  const thetaPrice = priceAutocallableNote(thetaParams, { ...mcConfig, numPaths: 50000 }).price;
  const theta = (thetaPrice - basePrice) / timeBump;
  
  // Rho
  const rhoParams = { ...params, riskFreeRate: riskFreeRate + rateBump };
  const rhoPrice = priceAutocallableNote(rhoParams, { ...mcConfig, numPaths: 50000 }).price;
  const rho = (rhoPrice - basePrice) / rateBump;
  
  return { delta, gamma, vega, theta, rho };
}

/**
 * Price Phoenix autocallable (memory + barrier protection)
 */
export function pricePhoenixAutocallable(
  params: AutocallableParams,
  mcConfig: any = { numPaths: 100000, numSteps: 252 }
): AutocallableResult {
  return priceAutocallableNote(
    { ...params, isPhoenix: true, hasMemory: true },
    mcConfig
  );
}

/**
 * Price reverse autocallable
 */
export function priceReverseAutocallable(
  params: AutocallableParams,
  mcConfig: any = { numPaths: 100000, numSteps: 252 }
): AutocallableResult {
  return priceAutocallableNote(
    { ...params, isReverse: true },
    mcConfig
  );
}

/**
 * Calculate step-down autocallable barriers
 */
export function generateStepDownSchedule(
  initialBarrier: number,
  finalBarrier: number,
  numObservations: number,
  stepType: 'LINEAR' | 'EXPONENTIAL'
): number[] {
  const schedule: number[] = [];
  
  for (let i = 0; i < numObservations; i++) {
    const progress = i / (numObservations - 1);
    let barrier: number;
    
    if (stepType === 'LINEAR') {
      barrier = initialBarrier + (finalBarrier - initialBarrier) * progress;
    } else {
      // Exponential decay
      const decayRate = Math.log(finalBarrier / initialBarrier);
      barrier = initialBarrier * Math.exp(decayRate * progress);
    }
    
    schedule.push(barrier);
  }
  
  return schedule;
}
