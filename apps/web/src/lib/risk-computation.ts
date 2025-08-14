import { Position, Market, RiskConfig, RiskMetrics } from '@exotic/shared-schemas';
import { smartComputeRisk } from './workers';
import { usePortfolioStore } from '@/stores/portfolio-store';
import { useToast } from '@/hooks/use-toast';

/**
 * Risk computation orchestrator
 */
export class RiskComputationManager {
  private static instance: RiskComputationManager;
  private isComputing = false;
  private abortController: AbortController | null = null;

  static getInstance(): RiskComputationManager {
    if (!this.instance) {
      this.instance = new RiskComputationManager();
    }
    return this.instance;
  }

  /**
   * Compute risk for all positions in the portfolio
   */
  async computePortfolioRisk(
    positions: Position[],
    market: Market,
    config: RiskConfig,
    onProgress?: (progress: { completed: number; total: number; currentPosition: string }) => void
  ): Promise<{
    results: Record<string, RiskMetrics>;
    portfolioRisk: any;
    computationTime: number;
  }> {
    if (this.isComputing) {
      throw new Error('Risk computation already in progress');
    }

    this.isComputing = true;
    this.abortController = new AbortController();

    try {
      const result = await smartComputeRisk(positions, market, config, onProgress);
      return result;
    } finally {
      this.isComputing = false;
      this.abortController = null;
    }
  }

  /**
   * Cancel current computation
   */
  cancelComputation(): void {
    if (this.abortController) {
      this.abortController.abort();
    }
    this.isComputing = false;
  }

  /**
   * Check if computation is in progress
   */
  isComputationInProgress(): boolean {
    return this.isComputing;
  }
}

/**
 * Hook for risk computation with progress tracking
 */
export function useRiskComputation() {
  const { 
    positions, 
    market, 
    setPositionRisks, 
    setPortfolioRisk, 
    setLoading 
  } = usePortfolioStore();
  const { toast } = useToast();
  
  const computeRisk = async (
    customPositions?: Position[],
    customMarket?: Market,
    customConfig?: RiskConfig
  ) => {
    const positionsToUse = customPositions || positions;
    const marketToUse = customMarket || market;
    
    if (positionsToUse.length === 0) {
      toast({
        title: 'No Positions',
        description: 'Please load positions before computing risk.',
        variant: 'destructive'
      });
      return;
    }

    if (!marketToUse) {
      toast({
        title: 'No Market Data',
        description: 'Please load market data before computing risk.',
        variant: 'destructive'
      });
      return;
    }

    const config = customConfig || {
      numPaths: 10000,
      numTimeSteps: 252,
      antithetic: true,
      controlVariates: false,
      seed: 42,
      bumpSize: {
        spot: 0.01,
        vol: 0.01,
        rate: 0.0001,
        time: 1/365
      },
      varHorizon: 1,
      varConfidence: 0.95,
      varMethod: 'DELTA_NORMAL' as const,
      useParallelComputation: true,
      maxWorkers: 2,
      convergenceTolerance: 1e-6,
      maxIterations: 1000,
      barrierCheckFrequency: 'CONTINUOUS' as const,
      barrierAlertThreshold: 0.05
    };

    setLoading(true);
    
    try {
      const manager = RiskComputationManager.getInstance();
      
      const result = await manager.computePortfolioRisk(
        positionsToUse,
        marketToUse,
        config,
        (progress) => {
          console.log(`Risk computation progress: ${progress.completed}/${progress.total} (${progress.currentPosition})`);
        }
      );

      // Update store with results
      setPositionRisks(result.results);
      setPortfolioRisk(result.portfolioRisk);

      toast({
        title: 'Risk Computation Complete',
        description: `Computed risk for ${positionsToUse.length} positions in ${(result.computationTime / 1000).toFixed(1)}s`
      });

      return result;
    } catch (error) {
      console.error('Risk computation failed:', error);
      toast({
        title: 'Risk Computation Failed',
        description: error instanceof Error ? error.message : 'Unknown error occurred',
        variant: 'destructive'
      });
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const cancelComputation = () => {
    const manager = RiskComputationManager.getInstance();
    manager.cancelComputation();
    setLoading(false);
    
    toast({
      title: 'Computation Cancelled',
      description: 'Risk computation has been cancelled.'
    });
  };

  const isComputing = () => {
    const manager = RiskComputationManager.getInstance();
    return manager.isComputationInProgress();
  };

  return {
    computeRisk,
    cancelComputation,
    isComputing
  };
}

/**
 * Batch risk computation for large portfolios
 */
export async function batchComputeRisk(
  positions: Position[],
  market: Market,
  config: RiskConfig,
  batchSize = 50,
  onBatchComplete?: (batchIndex: number, totalBatches: number, results: Record<string, RiskMetrics>) => void
): Promise<Record<string, RiskMetrics>> {
  const totalBatches = Math.ceil(positions.length / batchSize);
  const allResults: Record<string, RiskMetrics> = {};

  for (let i = 0; i < totalBatches; i++) {
    const start = i * batchSize;
    const end = Math.min(start + batchSize, positions.length);
    const batch = positions.slice(start, end);

    const manager = RiskComputationManager.getInstance();
    const batchResult = await manager.computePortfolioRisk(batch, market, config);
    
    Object.assign(allResults, batchResult.results);
    
    if (onBatchComplete) {
      onBatchComplete(i + 1, totalBatches, batchResult.results);
    }
  }

  return allResults;
}

/**
 * Risk computation utilities
 */
export const RiskUtils = {
  /**
   * Validate positions before computation
   */
  validatePositions(positions: Position[]): { valid: Position[]; invalid: { position: Position; errors: string[] }[] } {
    const valid: Position[] = [];
    const invalid: { position: Position; errors: string[] }[] = [];

    positions.forEach(position => {
      const errors: string[] = [];

      if (!position.id) errors.push('Missing position ID');
      if (!position.underlying?.ticker) errors.push('Missing underlying ticker');
      if (!position.productType) errors.push('Missing product type');
      if (position.quantity === 0) errors.push('Zero quantity');
      if (!position.maturity) errors.push('Missing maturity date');
      
      // Product-specific validations
      if (position.productType.includes('VANILLA') && !position.strike) {
        errors.push('Missing strike for vanilla option');
      }
      
      if (position.productType.includes('BARRIER') && !position.payoffParams?.barriers) {
        errors.push('Missing barrier parameters');
      }

      if (errors.length > 0) {
        invalid.push({ position, errors });
      } else {
        valid.push(position);
      }
    });

    return { valid, invalid };
  },

  /**
   * Validate market data
   */
  validateMarket(market: Market): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!market.spots || market.spots.length === 0) {
      errors.push('No spot prices available');
    }

    if (!market.rateCurves || market.rateCurves.length === 0) {
      errors.push('No rate curves available');
    }

    if (!market.volSurfaces || market.volSurfaces.length === 0) {
      errors.push('No volatility surfaces available');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  },

  /**
   * Get computation statistics
   */
  getComputationStats(results: Record<string, RiskMetrics>): {
    totalPositions: number;
    successfulComputations: number;
    failedComputations: number;
    averageComputationTime: number;
    totalComputationTime: number;
  } {
    const values = Object.values(results);
    const successful = values.filter(r => !r.alerts?.some(a => a.level === 'ERROR'));
    const failed = values.filter(r => r.alerts?.some(a => a.level === 'ERROR'));
    
    const totalTime = values.reduce((sum, r) => sum + (r.computationTime || 0), 0);
    const avgTime = values.length > 0 ? totalTime / values.length : 0;

    return {
      totalPositions: values.length,
      successfulComputations: successful.length,
      failedComputations: failed.length,
      averageComputationTime: avgTime,
      totalComputationTime: totalTime
    };
  }
};
