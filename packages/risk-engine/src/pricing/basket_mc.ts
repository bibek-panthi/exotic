import { GBMPathGenerator, MultiAssetPathConfig } from '../paths';
import { BSParams } from './blackscholes';

/**
 * Basket option parameters
 */
export interface BasketParams {
  spots: number[];
  weights: number[];
  strike: number;
  timeToMaturity: number;
  riskFreeRates: number[];
  dividendYields: number[];
  volatilities: number[];
  correlationMatrix: number[][];
  optionType: 'CALL' | 'PUT';
  basketType: 'WEIGHTED_SUM' | 'BEST_OF' | 'WORST_OF' | 'AVERAGE_OF' | 'OUTPERFORMANCE';
  currencies: string[];
}

/**
 * Basket option result with multi-asset Greeks
 */
export interface BasketResult {
  price: number;
  deltas: number[]; // Delta for each underlying
  gammas: number[][]; // Gamma matrix (cross-gammas)
  vegas: number[]; // Vega for each underlying
  theta: number;
  rho: number;
  // Correlation sensitivities
  correlationSensitivities: number[][]; // d(Price)/d(correlation_ij)
  convergenceError: number;
  numPaths: number;
}

/**
 * Monte Carlo pricing for basket options
 */
export function monteCarloBasketOption(
  params: BasketParams,
  mcConfig: { numPaths: number; numSteps: number; seed?: number }
): BasketResult {
  const {
    spots,
    weights,
    strike,
    timeToMaturity,
    riskFreeRates,
    dividendYields,
    volatilities,
    correlationMatrix,
    optionType,
    basketType
  } = params;

  const { numPaths, numSteps, seed } = mcConfig;
  const numAssets = spots.length;
  
  const pathGenerator = new GBMPathGenerator(seed);
  
  const pathConfig: MultiAssetPathConfig = {
    numPaths,
    numSteps,
    timeToMaturity,
    spots,
    rates: riskFreeRates,
    dividends: dividendYields,
    volatilities,
    correlationMatrix,
    antithetic: true
  };

  const paths = pathGenerator.generateMultiAssetPaths(pathConfig);
  
  let totalPayoff = 0;
  let totalPayoffSquared = 0;
  const totalDeltas = Array(numAssets).fill(0);
  
  const discountFactor = Math.exp(-riskFreeRates[0] * timeToMaturity); // Use first rate for discounting

  for (const path of paths) {
    // Get final prices for each asset
    const finalPrices = path.map(assetPath => assetPath[assetPath.length - 1]);
    
    // Calculate basket value based on type
    let basketValue: number;
    let pathwiseDeltas: number[];

    switch (basketType) {
      case 'WEIGHTED_SUM':
        basketValue = finalPrices.reduce((sum, price, i) => sum + weights[i] * price, 0);
        pathwiseDeltas = weights.map((weight, i) => weight * finalPrices[i] / spots[i]);
        break;
        
      case 'BEST_OF':
        const bestIndex = finalPrices.reduce((maxIdx, price, idx, arr) => 
          price > arr[maxIdx] ? idx : maxIdx, 0);
        basketValue = finalPrices[bestIndex];
        pathwiseDeltas = Array(numAssets).fill(0);
        pathwiseDeltas[bestIndex] = finalPrices[bestIndex] / spots[bestIndex];
        break;
        
      case 'WORST_OF':
        const worstIndex = finalPrices.reduce((minIdx, price, idx, arr) => 
          price < arr[minIdx] ? idx : minIdx, 0);
        basketValue = finalPrices[worstIndex];
        pathwiseDeltas = Array(numAssets).fill(0);
        pathwiseDeltas[worstIndex] = finalPrices[worstIndex] / spots[worstIndex];
        break;
        
      case 'AVERAGE_OF':
        basketValue = finalPrices.reduce((sum, price) => sum + price, 0) / numAssets;
        pathwiseDeltas = finalPrices.map((price, i) => price / (numAssets * spots[i]));
        break;
        
      case 'OUTPERFORMANCE':
        if (numAssets !== 2) {
          throw new Error('Outperformance basket requires exactly 2 assets');
        }
        basketValue = finalPrices[0] / finalPrices[1];
        pathwiseDeltas = [
          basketValue / spots[0],
          -basketValue / spots[1]
        ];
        break;
        
      default:
        throw new Error(`Unsupported basket type: ${basketType}`);
    }

    // Calculate option payoff
    const payoff = optionType === 'CALL'
      ? Math.max(basketValue - strike, 0)
      : Math.max(strike - basketValue, 0);

    // Apply pathwise deltas only if option is in the money
    const effectiveDeltas = payoff > 0 ? pathwiseDeltas : Array(numAssets).fill(0);

    totalPayoff += payoff;
    totalPayoffSquared += payoff * payoff;
    
    for (let i = 0; i < numAssets; i++) {
      totalDeltas[i] += effectiveDeltas[i];
    }
  }

  const price = (totalPayoff / numPaths) * discountFactor;
  const deltas = totalDeltas.map(delta => (delta / numPaths) * discountFactor);
  
  // Calculate convergence error
  const variance = (totalPayoffSquared / numPaths - (totalPayoff / numPaths) ** 2);
  const standardError = Math.sqrt(variance / numPaths) * discountFactor;
  const convergenceError = 1.96 * standardError;

  // Calculate cross-gammas using finite differences (simplified)
  const gammas: number[][] = Array(numAssets).fill(null).map(() => Array(numAssets).fill(0));
  
  for (let i = 0; i < numAssets; i++) {
    const bumpSize = 0.01;
    const upSpots = [...spots];
    const downSpots = [...spots];
    upSpots[i] *= (1 + bumpSize);
    downSpots[i] *= (1 - bumpSize);
    
    const upParams = { ...params, spots: upSpots };
    const downParams = { ...params, spots: downSpots };
    
    const upResult = monteCarloBasketOption(upParams, { ...mcConfig, numPaths: Math.min(numPaths, 5000) });
    const downResult = monteCarloBasketOption(downParams, { ...mcConfig, numPaths: Math.min(numPaths, 5000) });
    
    gammas[i][i] = (upResult.price - 2 * price + downResult.price) / ((spots[i] * bumpSize) * (spots[i] * bumpSize));
  }

  // Calculate vegas
  const vegas: number[] = Array(numAssets).fill(0);
  for (let i = 0; i < numAssets; i++) {
    const volBump = 0.01;
    const upVols = [...volatilities];
    upVols[i] += volBump;
    
    const upVolParams = { ...params, volatilities: upVols };
    const upVolResult = monteCarloBasketOption(upVolParams, { ...mcConfig, numPaths: Math.min(numPaths, 5000) });
    
    vegas[i] = (upVolResult.price - price) / volBump / 100;
  }

  // Theta (simplified)
  const timeBump = 1 / 365;
  let theta = 0;
  if (timeToMaturity > timeBump) {
    const thetaParams = { ...params, timeToMaturity: timeToMaturity - timeBump };
    const thetaResult = monteCarloBasketOption(thetaParams, { ...mcConfig, numPaths: Math.min(numPaths, 5000) });
    theta = -(thetaResult.price - price) / timeBump / 365;
  }

  return {
    price,
    deltas,
    gammas,
    vegas,
    theta,
    rho: 0, // Simplified
    correlationSensitivities: [], // Would require correlation bumps
    convergenceError,
    numPaths
  };
}

/**
 * Rainbow option pricing (best-of/worst-of with enhanced features)
 */
export function rainbowOption(
  params: BasketParams & {
    rainbowType: 'BEST_OF_CALLS' | 'WORST_OF_CALLS' | 'BEST_OF_PUTS' | 'WORST_OF_PUTS' | 'CALL_ON_MAX' | 'PUT_ON_MIN';
    strikes?: number[]; // Individual strikes for each asset
  },
  mcConfig: { numPaths: number; numSteps: number; seed?: number }
): BasketResult {
  const { strikes, rainbowType } = params;
  
  const pathGenerator = new GBMPathGenerator(mcConfig.seed);
  
  const pathConfig: MultiAssetPathConfig = {
    numPaths: mcConfig.numPaths,
    numSteps: mcConfig.numSteps,
    timeToMaturity: params.timeToMaturity,
    spots: params.spots,
    rates: params.riskFreeRates,
    dividends: params.dividendYields,
    volatilities: params.volatilities,
    correlationMatrix: params.correlationMatrix,
    antithetic: true
  };

  const paths = pathGenerator.generateMultiAssetPaths(pathConfig);
  
  let totalPayoff = 0;
  let totalPayoffSquared = 0;
  const totalDeltas = Array(params.spots.length).fill(0);
  
  const discountFactor = Math.exp(-params.riskFreeRates[0] * params.timeToMaturity);

  for (const path of paths) {
    const finalPrices = path.map(assetPath => assetPath[assetPath.length - 1]);
    
    let payoff: number;
    const pathwiseDeltas = Array(params.spots.length).fill(0);

    switch (rainbowType) {
      case 'BEST_OF_CALLS': {
        // Best of individual call payoffs
        const callPayoffs = finalPrices.map((price, i) => 
          Math.max(price - (strikes?.[i] || params.strike), 0)
        );
        const bestIndex = callPayoffs.reduce((maxIdx, payoff, idx, arr) => 
          payoff > arr[maxIdx] ? idx : maxIdx, 0);
        payoff = callPayoffs[bestIndex];
        if (payoff > 0) pathwiseDeltas[bestIndex] = finalPrices[bestIndex] / params.spots[bestIndex];
        break;
      }
      
      case 'WORST_OF_CALLS': {
        const callPayoffs = finalPrices.map((price, i) => 
          Math.max(price - (strikes?.[i] || params.strike), 0)
        );
        const worstIndex = callPayoffs.reduce((minIdx, payoff, idx, arr) => 
          payoff < arr[minIdx] ? idx : minIdx, 0);
        payoff = callPayoffs[worstIndex];
        if (payoff > 0) pathwiseDeltas[worstIndex] = finalPrices[worstIndex] / params.spots[worstIndex];
        break;
      }
      
      case 'CALL_ON_MAX': {
        const maxIndex = finalPrices.reduce((maxIdx, price, idx, arr) => 
          price > arr[maxIdx] ? idx : maxIdx, 0);
        const maxPrice = finalPrices[maxIndex];
        payoff = Math.max(maxPrice - params.strike, 0);
        if (payoff > 0) pathwiseDeltas[maxIndex] = maxPrice / params.spots[maxIndex];
        break;
      }
      
      case 'PUT_ON_MIN': {
        const minIndex = finalPrices.reduce((minIdx, price, idx, arr) => 
          price < arr[minIdx] ? idx : minIdx, 0);
        const minPrice = finalPrices[minIndex];
        payoff = Math.max(params.strike - minPrice, 0);
        if (payoff > 0) pathwiseDeltas[minIndex] = -minPrice / params.spots[minIndex];
        break;
      }
      
      default:
        throw new Error(`Unsupported rainbow type: ${rainbowType}`);
    }

    totalPayoff += payoff;
    totalPayoffSquared += payoff * payoff;
    
    for (let i = 0; i < params.spots.length; i++) {
      totalDeltas[i] += pathwiseDeltas[i];
    }
  }

  const price = (totalPayoff / mcConfig.numPaths) * discountFactor;
  const deltas = totalDeltas.map(delta => (delta / mcConfig.numPaths) * discountFactor);
  
  // Calculate convergence error
  const variance = (totalPayoffSquared / mcConfig.numPaths - (totalPayoff / mcConfig.numPaths) ** 2);
  const standardError = Math.sqrt(variance / mcConfig.numPaths) * discountFactor;
  const convergenceError = 1.96 * standardError;

  // Simplified other Greeks
  const gammas: number[][] = Array(params.spots.length).fill(null).map(() => Array(params.spots.length).fill(0));
  const vegas: number[] = Array(params.spots.length).fill(0);

  return {
    price,
    deltas,
    gammas,
    vegas,
    theta: 0, // Simplified
    rho: 0, // Simplified
    correlationSensitivities: [],
    convergenceError,
    numPaths: mcConfig.numPaths
  };
}

/**
 * Spread option pricing (option on S1 - S2)
 */
export function basketSpreadOption(
  params: {
    spot1: number;
    spot2: number;
    strike: number;
    timeToMaturity: number;
    riskFreeRate: number;
    dividendYield1: number;
    dividendYield2: number;
    volatility1: number;
    volatility2: number;
    correlation: number;
    optionType: 'CALL' | 'PUT';
  },
  mcConfig: { numPaths: number; numSteps: number; seed?: number }
): BasketResult {
  // Convert to basket format
  const basketParams: BasketParams = {
    spots: [params.spot1, params.spot2],
    weights: [1, -1], // Long first asset, short second asset
    strike: params.strike,
    timeToMaturity: params.timeToMaturity,
    riskFreeRates: [params.riskFreeRate, params.riskFreeRate],
    dividendYields: [params.dividendYield1, params.dividendYield2],
    volatilities: [params.volatility1, params.volatility2],
    correlationMatrix: [
      [1, params.correlation],
      [params.correlation, 1]
    ],
    optionType: params.optionType,
    basketType: 'WEIGHTED_SUM',
    currencies: ['USD', 'USD'] // Simplified
  };

  return monteCarloBasketOption(basketParams, mcConfig);
}

/**
 * Outperformance option pricing (option on S1/S2 - K)
 */
export function outperformanceOption(
  params: {
    spot1: number;
    spot2: number;
    strike: number;
    timeToMaturity: number;
    riskFreeRate: number;
    dividendYield1: number;
    dividendYield2: number;
    volatility1: number;
    volatility2: number;
    correlation: number;
    optionType: 'CALL' | 'PUT';
  },
  mcConfig: { numPaths: number; numSteps: number; seed?: number }
): BasketResult {
  const pathGenerator = new GBMPathGenerator(mcConfig.seed);
  
  const pathConfig: MultiAssetPathConfig = {
    numPaths: mcConfig.numPaths,
    numSteps: mcConfig.numSteps,
    timeToMaturity: params.timeToMaturity,
    spots: [params.spot1, params.spot2],
    rates: [params.riskFreeRate, params.riskFreeRate],
    dividends: [params.dividendYield1, params.dividendYield2],
    volatilities: [params.volatility1, params.volatility2],
    correlationMatrix: [
      [1, params.correlation],
      [params.correlation, 1]
    ],
    antithetic: true
  };

  const paths = pathGenerator.generateMultiAssetPaths(pathConfig);
  
  let totalPayoff = 0;
  let totalPayoffSquared = 0;
  let totalDelta1 = 0;
  let totalDelta2 = 0;
  
  const discountFactor = Math.exp(-params.riskFreeRate * params.timeToMaturity);

  for (const path of paths) {
    const final1 = path[0][path[0].length - 1];
    const final2 = path[1][path[1].length - 1];
    
    const ratio = final1 / final2;
    
    const payoff = params.optionType === 'CALL'
      ? Math.max(ratio - params.strike, 0)
      : Math.max(params.strike - ratio, 0);

    // Pathwise deltas for ratio option
    let pathwiseDelta1 = 0;
    let pathwiseDelta2 = 0;
    
    if (payoff > 0) {
      pathwiseDelta1 = (final1 / final2) / params.spot1;
      pathwiseDelta2 = -(final1 / final2) / params.spot2;
      
      if (params.optionType === 'PUT') {
        pathwiseDelta1 *= -1;
        pathwiseDelta2 *= -1;
      }
    }

    totalPayoff += payoff;
    totalPayoffSquared += payoff * payoff;
    totalDelta1 += pathwiseDelta1;
    totalDelta2 += pathwiseDelta2;
  }

  const price = (totalPayoff / mcConfig.numPaths) * discountFactor;
  const delta1 = (totalDelta1 / mcConfig.numPaths) * discountFactor;
  const delta2 = (totalDelta2 / mcConfig.numPaths) * discountFactor;
  
  // Calculate convergence error
  const variance = (totalPayoffSquared / mcConfig.numPaths - (totalPayoff / mcConfig.numPaths) ** 2);
  const standardError = Math.sqrt(variance / mcConfig.numPaths) * discountFactor;
  const convergenceError = 1.96 * standardError;

  return {
    price,
    deltas: [delta1, delta2],
    gammas: [[0, 0], [0, 0]], // Simplified
    vegas: [0, 0], // Simplified
    theta: 0,
    rho: 0,
    correlationSensitivities: [],
    convergenceError,
    numPaths: mcConfig.numPaths
  };
}

/**
 * Basket option with correlation sensitivity analysis
 */
export function basketWithCorrelationGreeks(
  params: BasketParams,
  mcConfig: { numPaths: number; numSteps: number; seed?: number }
): BasketResult & { correlationMatrix: number[][]; correlationGreeks: number[][] } {
  const baseResult = monteCarloBasketOption(params, mcConfig);
  
  // Calculate correlation sensitivities
  const numAssets = params.spots.length;
  const correlationGreeks: number[][] = Array(numAssets).fill(null).map(() => Array(numAssets).fill(0));
  
  const corrBump = 0.01;
  
  for (let i = 0; i < numAssets; i++) {
    for (let j = i + 1; j < numAssets; j++) {
      // Bump correlation between assets i and j
      const bumpedCorrelationMatrix = params.correlationMatrix.map(row => [...row]);
      bumpedCorrelationMatrix[i][j] = Math.min(0.999, bumpedCorrelationMatrix[i][j] + corrBump);
      bumpedCorrelationMatrix[j][i] = bumpedCorrelationMatrix[i][j];
      
      const bumpedParams = { ...params, correlationMatrix: bumpedCorrelationMatrix };
      const bumpedResult = monteCarloBasketOption(bumpedParams, { 
        ...mcConfig, 
        numPaths: Math.min(mcConfig.numPaths, 10000) 
      });
      
      const correlationSensitivity = (bumpedResult.price - baseResult.price) / corrBump;
      correlationGreeks[i][j] = correlationSensitivity;
      correlationGreeks[j][i] = correlationSensitivity; // Symmetric
    }
  }

  return {
    ...baseResult,
    correlationMatrix: params.correlationMatrix,
    correlationGreeks
  };
}

/**
 * Quanto basket option (basket in foreign currency, payoff in domestic)
 */
export function quantoBasketOption(
  params: BasketParams & {
    domesticCurrency: string;
    foreignCurrency: string;
    fxSpot: number; // domestic per unit foreign
    fxVolatility: number;
    fxCorrelations: number[]; // correlation between FX and each asset
  },
  mcConfig: { numPaths: number; numSteps: number; seed?: number }
): BasketResult {
  // Adjust drift for quanto effect
  const quantoAdjustment = params.fxCorrelations.map((fxCorr, i) => 
    -params.fxVolatility * params.volatilities[i] * fxCorr
  );
  
  const adjustedRates = params.riskFreeRates.map((rate, i) => rate + quantoAdjustment[i]);
  
  const quantoParams = {
    ...params,
    riskFreeRates: adjustedRates
  };

  return monteCarloBasketOption(quantoParams, mcConfig);
}

/**
 * Basket option utilities
 */
export class BasketUtils {
  /**
   * Validate correlation matrix
   */
  static validateCorrelationMatrix(matrix: number[][]): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    const n = matrix.length;
    
    // Check dimensions
    if (!matrix.every(row => row.length === n)) {
      errors.push('Correlation matrix must be square');
    }
    
    // Check diagonal elements
    for (let i = 0; i < n; i++) {
      if (Math.abs(matrix[i][i] - 1) > 1e-6) {
        errors.push(`Diagonal element [${i}][${i}] must be 1`);
      }
    }
    
    // Check symmetry
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (Math.abs(matrix[i][j] - matrix[j][i]) > 1e-6) {
          errors.push(`Matrix must be symmetric: [${i}][${j}] != [${j}][${i}]`);
        }
      }
    }
    
    // Check bounds
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (matrix[i][j] < -1 || matrix[i][j] > 1) {
          errors.push(`Correlation [${i}][${j}] = ${matrix[i][j]} is out of bounds [-1, 1]`);
        }
      }
    }
    
    // Check positive semi-definite (simplified check)
    try {
      // This is a simplified check - full eigenvalue decomposition would be more robust
      const det = this.determinant(matrix);
      if (det < -1e-6) {
        errors.push('Correlation matrix is not positive semi-definite');
      }
    } catch {
      errors.push('Failed to validate positive semi-definiteness');
    }

    return { isValid: errors.length === 0, errors };
  }

  /**
   * Calculate determinant (simplified for small matrices)
   */
  private static determinant(matrix: number[][]): number {
    const n = matrix.length;
    
    if (n === 1) return matrix[0][0];
    if (n === 2) return matrix[0][0] * matrix[1][1] - matrix[0][1] * matrix[1][0];
    
    // For larger matrices, use Gaussian elimination (simplified)
    let det = 1;
    const temp = matrix.map(row => [...row]);
    
    for (let i = 0; i < n; i++) {
      // Find pivot
      let maxRow = i;
      for (let k = i + 1; k < n; k++) {
        if (Math.abs(temp[k][i]) > Math.abs(temp[maxRow][i])) {
          maxRow = k;
        }
      }
      
      // Swap rows
      if (maxRow !== i) {
        [temp[i], temp[maxRow]] = [temp[maxRow], temp[i]];
        det *= -1;
      }
      
      det *= temp[i][i];
      
      if (Math.abs(temp[i][i]) < 1e-10) {
        return 0; // Singular matrix
      }
      
      // Eliminate column
      for (let k = i + 1; k < n; k++) {
        const factor = temp[k][i] / temp[i][i];
        for (let j = i; j < n; j++) {
          temp[k][j] -= factor * temp[i][j];
        }
      }
    }
    
    return det;
  }

  /**
   * Generate random correlation matrix
   */
  static generateRandomCorrelationMatrix(size: number, seed?: number): number[][] {
    const rng = new GBMPathGenerator(seed);
    const matrix = Array(size).fill(null).map(() => Array(size).fill(0));
    
    // Initialize diagonal
    for (let i = 0; i < size; i++) {
      matrix[i][i] = 1;
    }
    
    // Fill upper triangle with random correlations
    for (let i = 0; i < size; i++) {
      for (let j = i + 1; j < size; j++) {
        const correlation = (Math.random() - 0.5) * 1.8; // Range [-0.9, 0.9]
        matrix[i][j] = correlation;
        matrix[j][i] = correlation;
      }
    }
    
    // Ensure positive semi-definite (simplified approach)
    // In practice, would use eigenvalue decomposition and projection
    return matrix;
  }

  /**
   * Calculate effective correlation for basket
   */
  static calculateEffectiveCorrelation(
    weights: number[],
    volatilities: number[],
    correlationMatrix: number[][]
  ): number {
    const n = weights.length;
    let weightedVarSum = 0;
    let weightedCovSum = 0;
    
    for (let i = 0; i < n; i++) {
      weightedVarSum += weights[i] * weights[i] * volatilities[i] * volatilities[i];
      
      for (let j = 0; j < n; j++) {
        if (i !== j) {
          weightedCovSum += weights[i] * weights[j] * volatilities[i] * volatilities[j] * correlationMatrix[i][j];
        }
      }
    }
    
    const basketVariance = weightedVarSum + weightedCovSum;
    const basketVol = Math.sqrt(basketVariance);
    
    // Effective correlation approximation
    return weightedCovSum / (basketVol * basketVol - weightedVarSum);
  }
}

