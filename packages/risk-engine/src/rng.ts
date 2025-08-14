/**
 * Deterministic random number generator for reproducible Monte Carlo simulations
 * Uses a Linear Congruential Generator (LCG) for simplicity and speed
 */
export class DeterministicRNG {
  private seed: number;
  private current: number;
  
  // LCG parameters (from Numerical Recipes)
  private readonly a = 1664525;
  private readonly c = 1013904223;
  private readonly m = Math.pow(2, 32);

  constructor(seed: number = 12345) {
    this.seed = seed;
    this.current = seed;
  }

  /**
   * Generate next random number in [0, 1)
   */
  next(): number {
    this.current = (this.a * this.current + this.c) % this.m;
    return this.current / this.m;
  }

  /**
   * Generate standard normal random variable using Box-Muller transform
   */
  nextGaussian(): number {
    // Box-Muller transform
    const u1 = this.next();
    const u2 = this.next();
    
    const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return z0;
  }

  /**
   * Generate array of correlated normal random variables
   */
  nextCorrelatedGaussian(correlationMatrix: number[][]): number[] {
    const n = correlationMatrix.length;
    const independent = Array(n).fill(0).map(() => this.nextGaussian());
    
    // Cholesky decomposition for correlation
    const cholesky = this.choleskyDecomposition(correlationMatrix);
    const correlated = Array(n).fill(0);
    
    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= i; j++) {
        correlated[i] += cholesky[i][j] * independent[j];
      }
    }
    
    return correlated;
  }

  /**
   * Reset to original seed
   */
  reset(): void {
    this.current = this.seed;
  }

  /**
   * Set new seed
   */
  setSeed(newSeed: number): void {
    this.seed = newSeed;
    this.current = newSeed;
  }

  /**
   * Cholesky decomposition for correlation matrix
   */
  private choleskyDecomposition(matrix: number[][]): number[][] {
    const n = matrix.length;
    const L = Array(n).fill(null).map(() => Array(n).fill(0));

    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= i; j++) {
        if (i === j) {
          // Diagonal elements
          let sum = 0;
          for (let k = 0; k < j; k++) {
            sum += L[j][k] * L[j][k];
          }
          L[j][j] = Math.sqrt(matrix[j][j] - sum);
        } else {
          // Non-diagonal elements
          let sum = 0;
          for (let k = 0; k < j; k++) {
            sum += L[i][k] * L[j][k];
          }
          L[i][j] = (matrix[i][j] - sum) / L[j][j];
        }
      }
    }

    return L;
  }
}

/**
 * Random number generator factory
 */
export class RNGFactory {
  static create(seed?: number): DeterministicRNG {
    return new DeterministicRNG(seed);
  }

  static createMultiple(count: number, baseSeed = 12345): DeterministicRNG[] {
    return Array(count).fill(0).map((_, i) => new DeterministicRNG(baseSeed + i * 1000));
  }
}

/**
 * Common random numbers for variance reduction
 */
export class CommonRandomNumbers {
  private baseRng: DeterministicRNG;
  private antitheticRng: DeterministicRNG;

  constructor(seed: number = 12345) {
    this.baseRng = new DeterministicRNG(seed);
    this.antitheticRng = new DeterministicRNG(seed + 1);
  }

  /**
   * Generate pair of antithetic normal variables
   */
  nextAntitheticPair(): [number, number] {
    const z = this.baseRng.nextGaussian();
    return [z, -z];
  }

  /**
   * Generate multiple paths using common random numbers
   */
  generatePaths(numPaths: number, numSteps: number): number[][] {
    const paths: number[][] = [];
    
    for (let i = 0; i < numPaths; i++) {
      const path: number[] = [];
      for (let j = 0; j < numSteps; j++) {
        path.push(this.baseRng.nextGaussian());
      }
      paths.push(path);
    }
    
    return paths;
  }

  /**
   * Reset both generators
   */
  reset(): void {
    this.baseRng.reset();
    this.antitheticRng.reset();
  }
}

