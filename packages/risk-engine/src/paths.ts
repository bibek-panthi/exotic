import { DeterministicRNG } from './rng';

/**
 * Configuration for path generation
 */
export interface PathConfig {
  numPaths: number;
  numSteps: number;
  timeToMaturity: number; // in years
  spot: number;
  rate: number;
  dividend: number;
  volatility: number;
  seed?: number;
  antithetic?: boolean;
}

/**
 * Multi-asset path configuration
 */
export interface MultiAssetPathConfig {
  numPaths: number;
  numSteps: number;
  timeToMaturity: number;
  spots: number[];
  rates: number[];
  dividends: number[];
  volatilities: number[];
  correlationMatrix: number[][];
  seed?: number;
  antithetic?: boolean;
}

/**
 * Geometric Brownian Motion path generator
 */
export class GBMPathGenerator {
  protected rng: DeterministicRNG;

  constructor(seed?: number) {
    this.rng = new DeterministicRNG(seed);
  }

  /**
   * Generate single-asset GBM paths
   */
  generatePaths(config: PathConfig): number[][] {
    const {
      numPaths,
      numSteps,
      timeToMaturity,
      spot,
      rate,
      dividend,
      volatility,
      antithetic = true
    } = config;

    const dt = timeToMaturity / numSteps;
    const drift = (rate - dividend - 0.5 * volatility * volatility) * dt;
    const diffusion = volatility * Math.sqrt(dt);

    const paths: number[][] = [];
    const actualPaths = antithetic ? Math.floor(numPaths / 2) : numPaths;

    for (let i = 0; i < actualPaths; i++) {
      const path = [spot];
      const antiPath = antithetic ? [spot] : null;

      for (let j = 1; j <= numSteps; j++) {
        const z = this.rng.nextGaussian();
        const logReturn = drift + diffusion * z;
        
        path.push(path[j - 1] * Math.exp(logReturn));
        
        if (antithetic && antiPath) {
          const antiLogReturn = drift + diffusion * (-z);
          antiPath.push(antiPath[j - 1] * Math.exp(antiLogReturn));
        }
      }

      paths.push(path);
      if (antithetic && antiPath) {
        paths.push(antiPath);
      }
    }

    return paths;
  }

  /**
   * Generate multi-asset correlated GBM paths
   */
  generateMultiAssetPaths(config: MultiAssetPathConfig): number[][][] {
    const {
      numPaths,
      numSteps,
      timeToMaturity,
      spots,
      rates,
      dividends,
      volatilities,
      correlationMatrix,
      antithetic = true
    } = config;

    const numAssets = spots.length;
    const dt = timeToMaturity / numSteps;
    
    // Calculate drifts for each asset
    const drifts = spots.map((_, i) => 
      (rates[i] - dividends[i] - 0.5 * volatilities[i] * volatilities[i]) * dt
    );
    
    const diffusions = volatilities.map(vol => vol * Math.sqrt(dt));

    const paths: number[][][] = []; // [path][asset][step]
    const actualPaths = antithetic ? Math.floor(numPaths / 2) : numPaths;

    for (let i = 0; i < actualPaths; i++) {
      const path = spots.map(spot => [spot]);
      const antiPath = antithetic ? spots.map(spot => [spot]) : null;

      for (let j = 1; j <= numSteps; j++) {
        // Generate correlated random variables
        const correlatedZ = this.rng.nextCorrelatedGaussian(correlationMatrix);
        
        for (let k = 0; k < numAssets; k++) {
          const logReturn = drifts[k] + diffusions[k] * correlatedZ[k];
          path[k].push(path[k][j - 1] * Math.exp(logReturn));
          
          if (antithetic && antiPath) {
            const antiLogReturn = drifts[k] + diffusions[k] * (-correlatedZ[k]);
            antiPath[k].push(antiPath[k][j - 1] * Math.exp(antiLogReturn));
          }
        }
      }

      paths.push(path);
      if (antithetic && antiPath) {
        paths.push(antiPath);
      }
    }

    return paths;
  }

  /**
   * Generate Brownian bridge for barrier crossing detection
   * Used for continuous barrier monitoring
   */
  generateBrownianBridge(
    start: number,
    end: number,
    startTime: number,
    endTime: number,
    numSteps: number
  ): number[] {
    const dt = (endTime - startTime) / numSteps;
    const bridge = [start];
    
    for (let i = 1; i < numSteps; i++) {
      const t = startTime + i * dt;
      const remaining = endTime - t;
      const totalTime = endTime - startTime;
      
      // Bridge mean and variance
      const bridgeMean = bridge[i - 1] + (end - bridge[i - 1]) * (dt / remaining);
      const bridgeVar = dt * remaining / totalTime;
      
      const z = this.rng.nextGaussian();
      bridge.push(bridgeMean + Math.sqrt(bridgeVar) * z);
    }
    
    bridge.push(end);
    return bridge;
  }

  /**
   * Check if path crosses barrier using Brownian bridge
   */
  checkBarrierCrossing(
    path: number[],
    barrierLevel: number,
    isUpBarrier: boolean,
    timeSteps: number[]
  ): { crossed: boolean; crossingTime?: number; crossingIndex?: number } {
    for (let i = 1; i < path.length; i++) {
      const start = path[i - 1];
      const end = path[i];
      
      // Quick check if barrier could be crossed
      const minVal = Math.min(start, end);
      const maxVal = Math.max(start, end);
      
      if (isUpBarrier && barrierLevel <= maxVal && barrierLevel >= minVal) {
        // Use Brownian bridge to check crossing probability
        const crossingProb = this.barrierCrossingProbability(
          start, end, barrierLevel, timeSteps[i] - timeSteps[i - 1]
        );
        
        if (this.rng.next() < crossingProb) {
          return {
            crossed: true,
            crossingTime: timeSteps[i - 1] + (timeSteps[i] - timeSteps[i - 1]) * this.rng.next(),
            crossingIndex: i
          };
        }
      } else if (!isUpBarrier && barrierLevel >= minVal && barrierLevel <= maxVal) {
        const crossingProb = this.barrierCrossingProbability(
          start, end, barrierLevel, timeSteps[i] - timeSteps[i - 1]
        );
        
        if (this.rng.next() < crossingProb) {
          return {
            crossed: true,
            crossingTime: timeSteps[i - 1] + (timeSteps[i] - timeSteps[i - 1]) * this.rng.next(),
            crossingIndex: i
          };
        }
      }
    }
    
    return { crossed: false };
  }

  /**
   * Calculate probability of barrier crossing using Brownian bridge
   */
  private barrierCrossingProbability(
    start: number,
    end: number,
    barrier: number,
    timeStep: number
  ): number {
    if ((start >= barrier && end >= barrier) || (start <= barrier && end <= barrier)) {
      return 0;
    }

    // Approximate crossing probability using reflection principle
    const logStart = Math.log(start);
    const logEnd = Math.log(end);
    const logBarrier = Math.log(barrier);
    
    // Simplified calculation - in practice would use more sophisticated methods
    const distance1 = Math.abs(logStart - logBarrier);
    const distance2 = Math.abs(logEnd - logBarrier);
    const totalDistance = Math.abs(logEnd - logStart);
    
    if (totalDistance < 1e-10) return 0;
    
    // Linear approximation
    const crossingProb = Math.min(distance1, distance2) / totalDistance;
    return Math.min(crossingProb, 1.0);
  }

  /**
   * Generate variance gamma paths (for variance swaps)
   */
  generateVarianceGammaPaths(config: PathConfig & { 
    nu: number; // variance gamma parameter
    theta: number; // drift parameter
  }): number[][] {
    const { numPaths, numSteps, timeToMaturity, spot, nu, theta } = config;
    const dt = timeToMaturity / numSteps;
    
    const paths: number[][] = [];

    for (let i = 0; i < numPaths; i++) {
      const path = [spot];
      
      for (let j = 1; j <= numSteps; j++) {
        // Generate gamma random variable (simplified)
        const gamma = this.generateGamma(dt / nu, nu);
        const z = this.rng.nextGaussian();
        
        const logReturn = theta * gamma + Math.sqrt(gamma) * z;
        path.push(path[j - 1] * Math.exp(logReturn));
      }
      
      paths.push(path);
    }

    return paths;
  }

  /**
   * Simple gamma distribution generator (using acceptance-rejection)
   */
  private generateGamma(shape: number, scale: number): number {
    // Simplified gamma generation - in practice use more efficient methods
    if (shape < 1) {
      const u = this.rng.next();
      return this.generateGamma(1 + shape, scale) * Math.pow(u, 1 / shape);
    }

    const d = shape - 1 / 3;
    const c = 1 / Math.sqrt(9 * d);

    while (true) {
      const x = this.rng.nextGaussian();
      const v = 1 + c * x;
      
      if (v <= 0) continue;
      
      const v3 = v * v * v;
      const u = this.rng.next();
      
      if (u < 1 - 0.0331 * x * x * x * x) {
        return d * v3 * scale;
      }
      
      if (Math.log(u) < 0.5 * x * x + d * (1 - v3 + Math.log(v3))) {
        return d * v3 * scale;
      }
    }
  }
}

/**
 * Path statistics and analysis
 */
export class PathAnalyzer {
  /**
   * Calculate realized variance from a price path
   */
  static calculateRealizedVariance(path: number[], annualizationFactor = 252): number {
    if (path.length < 2) return 0;

    let sumSquaredReturns = 0;
    for (let i = 1; i < path.length; i++) {
      const logReturn = Math.log(path[i] / path[i - 1]);
      sumSquaredReturns += logReturn * logReturn;
    }

    return sumSquaredReturns * annualizationFactor;
  }

  /**
   * Calculate realized volatility from a price path
   */
  static calculateRealizedVolatility(path: number[], annualizationFactor = 252): number {
    return Math.sqrt(this.calculateRealizedVariance(path, annualizationFactor));
  }

  /**
   * Calculate path maximum
   */
  static getMaximum(path: number[]): number {
    return Math.max(...path);
  }

  /**
   * Calculate path minimum
   */
  static getMinimum(path: number[]): number {
    return Math.min(...path);
  }

  /**
   * Calculate arithmetic average
   */
  static getArithmeticAverage(path: number[]): number {
    return path.reduce((sum, price) => sum + price, 0) / path.length;
  }

  /**
   * Calculate geometric average
   */
  static getGeometricAverage(path: number[]): number {
    const logSum = path.reduce((sum, price) => sum + Math.log(price), 0);
    return Math.exp(logSum / path.length);
  }

  /**
   * Check if barrier was touched
   */
  static wasBarrierTouched(
    path: number[], 
    barrierLevel: number, 
    isUpBarrier: boolean
  ): boolean {
    return path.some(price => 
      isUpBarrier ? price >= barrierLevel : price <= barrierLevel
    );
  }

  /**
   * Find first barrier touch time
   */
  static getFirstTouchTime(
    path: number[],
    timeSteps: number[],
    barrierLevel: number,
    isUpBarrier: boolean
  ): number | null {
    for (let i = 0; i < path.length; i++) {
      if (isUpBarrier ? path[i] >= barrierLevel : path[i] <= barrierLevel) {
        return timeSteps[i];
      }
    }
    return null;
  }

  /**
   * Calculate correlation between two price paths
   */
  static calculatePathCorrelation(path1: number[], path2: number[]): number {
    if (path1.length !== path2.length || path1.length < 2) return 0;

    // Calculate log returns
    const returns1 = [];
    const returns2 = [];
    
    for (let i = 1; i < path1.length; i++) {
      returns1.push(Math.log(path1[i] / path1[i - 1]));
      returns2.push(Math.log(path2[i] / path2[i - 1]));
    }

    // Calculate correlation
    const mean1 = returns1.reduce((sum, r) => sum + r, 0) / returns1.length;
    const mean2 = returns2.reduce((sum, r) => sum + r, 0) / returns2.length;

    let numerator = 0;
    let sumSq1 = 0;
    let sumSq2 = 0;

    for (let i = 0; i < returns1.length; i++) {
      const dev1 = returns1[i] - mean1;
      const dev2 = returns2[i] - mean2;
      
      numerator += dev1 * dev2;
      sumSq1 += dev1 * dev1;
      sumSq2 += dev2 * dev2;
    }

    const denominator = Math.sqrt(sumSq1 * sumSq2);
    return denominator === 0 ? 0 : numerator / denominator;
  }
}

/**
 * Advanced path generation techniques
 */
export class AdvancedPathGenerator extends GBMPathGenerator {
  /**
   * Generate paths with jump diffusion (Merton model)
   */
  generateJumpDiffusionPaths(config: PathConfig & {
    jumpIntensity: number;
    jumpMean: number;
    jumpStd: number;
  }): number[][] {
    const {
      numPaths,
      numSteps,
      timeToMaturity,
      spot,
      rate,
      dividend,
      volatility,
      jumpIntensity,
      jumpMean,
      jumpStd
    } = config;

    const dt = timeToMaturity / numSteps;
    const drift = (rate - dividend - 0.5 * volatility * volatility) * dt;
    const diffusion = volatility * Math.sqrt(dt);

    const paths: number[][] = [];

    for (let i = 0; i < numPaths; i++) {
      const path = [spot];

      for (let j = 1; j <= numSteps; j++) {
        const z = this.rng.nextGaussian();
        let logReturn = drift + diffusion * z;

        // Add jumps
        const numJumps = this.generatePoisson(jumpIntensity * dt);
        for (let k = 0; k < numJumps; k++) {
          const jumpSize = jumpMean + jumpStd * this.rng.nextGaussian();
          logReturn += jumpSize;
        }

        path.push(path[j - 1] * Math.exp(logReturn));
      }

      paths.push(path);
    }

    return paths;
  }

  /**
   * Generate Heston stochastic volatility paths
   */
  generateHestonPaths(config: PathConfig & {
    v0: number; // initial variance
    kappa: number; // mean reversion speed
    theta: number; // long-term variance
    sigma: number; // vol of vol
    rho: number; // correlation between price and vol
  }): { pricePaths: number[][]; volPaths: number[][] } {
    const {
      numPaths,
      numSteps,
      timeToMaturity,
      spot,
      rate,
      dividend,
      v0,
      kappa,
      theta,
      sigma,
      rho
    } = config;

    const dt = timeToMaturity / numSteps;
    const pricePaths: number[][] = [];
    const volPaths: number[][] = [];

    for (let i = 0; i < numPaths; i++) {
      const pricePath = [spot];
      const volPath = [Math.sqrt(v0)];
      let currentV = v0;

      for (let j = 1; j <= numSteps; j++) {
        const z1 = this.rng.nextGaussian();
        const z2 = this.rng.nextGaussian();
        
        // Correlated random variables
        const w1 = z1;
        const w2 = rho * z1 + Math.sqrt(1 - rho * rho) * z2;

        // Variance process (Feller scheme)
        const dV = kappa * (theta - Math.max(currentV, 0)) * dt + 
                   sigma * Math.sqrt(Math.max(currentV, 0)) * Math.sqrt(dt) * w2;
        currentV = Math.max(currentV + dV, 0);

        // Price process
        const dS = (rate - dividend) * dt + 
                   Math.sqrt(Math.max(currentV, 0)) * Math.sqrt(dt) * w1;
        
        const newPrice = pricePath[j - 1] * Math.exp(dS - 0.5 * currentV * dt);
        pricePath.push(newPrice);
        volPath.push(Math.sqrt(currentV));
      }

      pricePaths.push(pricePath);
      volPaths.push(volPath);
    }

    return { pricePaths, volPaths };
  }

  /**
   * Generate Poisson random variable
   */
  private generatePoisson(lambda: number): number {
    if (lambda < 0) return 0;
    if (lambda > 30) {
      // Use normal approximation for large lambda
      const z = this.rng.nextGaussian();
      return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * z));
    }

    // Knuth's algorithm
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1;

    do {
      k++;
      p *= this.rng.next();
    } while (p > L);

    return k - 1;
  }
}

