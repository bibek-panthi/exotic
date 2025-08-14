import { Position, Market, RiskConfig, RiskMetrics } from '@exotic/shared-schemas';
import { RiskAnalytics } from '@exotic/risk-engine';

/**
 * Worker pool manager for parallel risk computation
 */
export class WorkerPool {
  private workers: Worker[] = [];
  private activeJobs = new Map<string, { worker: Worker; resolve: Function; reject: Function }>();
  private jobQueue: Array<{ id: string; data: any; resolve: Function; reject: Function }> = [];
  private maxWorkers: number;

  constructor(maxWorkers = 4) {
    this.maxWorkers = Math.min(maxWorkers, navigator.hardwareConcurrency || 4);
    this.initializeWorkers();
  }

  private initializeWorkers(): void {
    for (let i = 0; i < this.maxWorkers; i++) {
      const worker = new Worker(
        new URL('../workers/risk-worker.ts', import.meta.url),
        { type: 'module' }
      );
      
      worker.onmessage = (event) => this.handleWorkerMessage(worker, event);
      worker.onerror = (error) => this.handleWorkerError(worker, error);
      
      this.workers.push(worker);
    }
  }

  private handleWorkerMessage(worker: Worker, event: MessageEvent): void {
    const { type, payload } = event.data;
    
    switch (type) {
      case 'RISK_RESULT':
      case 'RISK_ERROR':
        const job = this.activeJobs.get(payload.requestId);
        if (job) {
          this.activeJobs.delete(payload.requestId);
          
          if (type === 'RISK_RESULT') {
            job.resolve(payload);
          } else {
            job.reject(new Error(payload.error));
          }
          
          // Process next job in queue
          this.processNextJob(worker);
        }
        break;
        
      case 'PROGRESS':
        // Forward progress updates to any listeners
        this.onProgress?.(payload);
        break;
    }
  }

  private handleWorkerError(worker: Worker, error: ErrorEvent): void {
    console.error('Worker error:', error);
    
    // Find and reject any active job for this worker
    for (const [requestId, job] of this.activeJobs.entries()) {
      if (job.worker === worker) {
        this.activeJobs.delete(requestId);
        job.reject(new Error(`Worker error: ${error.message}`));
        break;
      }
    }
    
    // Recreate the worker
    const index = this.workers.indexOf(worker);
    if (index !== -1) {
      worker.terminate();
      const newWorker = new Worker(
        new URL('../workers/risk-worker.ts', import.meta.url),
        { type: 'module' }
      );
      
      newWorker.onmessage = (event) => this.handleWorkerMessage(newWorker, event);
      newWorker.onerror = (error) => this.handleWorkerError(newWorker, error);
      
      this.workers[index] = newWorker;
    }
  }

  private processNextJob(worker: Worker): void {
    if (this.jobQueue.length > 0) {
      const job = this.jobQueue.shift()!;
      this.activeJobs.set(job.id, { worker, resolve: job.resolve, reject: job.reject });
      worker.postMessage(job.data);
    }
  }

  private getAvailableWorker(): Worker | null {
    return this.workers.find(worker => 
      !Array.from(this.activeJobs.values()).some(job => job.worker === worker)
    ) || null;
  }

  /**
   * Compute risk for positions using worker pool
   */
  async computeRisk(
    positions: Position[],
    market: Market,
    config: RiskConfig
  ): Promise<{
    results: Record<string, RiskMetrics>;
    portfolioRisk: any;
    computationTime: number;
  }> {
    const requestId = `risk_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const message = {
      type: 'COMPUTE_RISK' as const,
      payload: {
        positions,
        market,
        config,
        requestId
      }
    };

    return new Promise((resolve, reject) => {
      const availableWorker = this.getAvailableWorker();
      
      if (availableWorker) {
        // Worker is available, start immediately
        this.activeJobs.set(requestId, { worker: availableWorker, resolve, reject });
        availableWorker.postMessage(message);
      } else {
        // Queue the job
        this.jobQueue.push({
          id: requestId,
          data: message,
          resolve,
          reject
        });
      }
    });
  }

  /**
   * Cancel all active computations
   */
  cancelAll(): void {
    // Reject all active jobs
    for (const [requestId, job] of this.activeJobs.entries()) {
      job.reject(new Error('Computation cancelled'));
    }
    this.activeJobs.clear();
    
    // Clear job queue
    for (const job of this.jobQueue) {
      job.reject(new Error('Computation cancelled'));
    }
    this.jobQueue.length = 0;
    
    // Terminate and recreate all workers
    this.workers.forEach(worker => worker.terminate());
    this.workers.length = 0;
    this.initializeWorkers();
  }

  /**
   * Terminate all workers
   */
  terminate(): void {
    this.cancelAll();
    this.workers.forEach(worker => worker.terminate());
    this.workers.length = 0;
  }

  /**
   * Progress callback
   */
  onProgress?: (progress: {
    completed: number;
    total: number;
    currentPosition: string;
    requestId: string;
  }) => void;
}

/**
 * Singleton worker pool instance
 */
let workerPool: WorkerPool | null = null;

/**
 * Get or create worker pool
 */
export function getWorkerPool(): WorkerPool {
  if (!workerPool) {
    workerPool = new WorkerPool();
  }
  return workerPool;
}

/**
 * Compute risk using worker pool with progress tracking
 */
export async function computePositionRisk(
  positions: Position[],
  market: Market,
  config: RiskConfig,
  onProgress?: (progress: { completed: number; total: number; currentPosition: string }) => void
): Promise<{
  results: Record<string, RiskMetrics>;
  portfolioRisk: any;
  computationTime: number;
}> {
  const pool = getWorkerPool();
  
  if (onProgress) {
    pool.onProgress = onProgress;
  }
  
  try {
    const result = await pool.computeRisk(positions, market, config);
    return result;
  } finally {
    // Clear progress callback
    pool.onProgress = undefined;
  }
}

/**
 * Cancel all risk computations
 */
export function cancelRiskComputation(): void {
  if (workerPool) {
    workerPool.cancelAll();
  }
}

/**
 * Cleanup worker pool (call on app unmount)
 */
export function cleanupWorkers(): void {
  if (workerPool) {
    workerPool.terminate();
    workerPool = null;
  }
}

/**
 * Check if Web Workers are supported
 */
export function isWorkerSupported(): boolean {
  return typeof Worker !== 'undefined';
}

/**
 * Fallback risk computation for environments without Web Worker support
 */
export async function computeRiskFallback(
  positions: Position[],
  market: Market,
  config: RiskConfig,
  onProgress?: (progress: { completed: number; total: number; currentPosition: string }) => void
): Promise<{
  results: Record<string, RiskMetrics>;
  portfolioRisk: any;
  computationTime: number;
}> {
  const startTime = Date.now();
  const analytics = new RiskAnalytics(config);
  const results: Record<string, RiskMetrics> = {};
  
  for (let i = 0; i < positions.length; i++) {
    const position = positions[i];
    
    // Report progress
    if (onProgress) {
      onProgress({
        completed: i + 1,
        total: positions.length,
        currentPosition: position.id
      });
    }
    
    try {
      const riskMetrics = await analytics.calculatePositionRisk(position, market);
      results[position.id] = riskMetrics;
    } catch (error) {
      console.error(`Error computing risk for position ${position.id}:`, error);
      
      // Create error metrics
      results[position.id] = {
        positionId: position.id,
        asOf: new Date(),
        price: 0,
        marketValue: 0,
        primaryGreeks: {
          delta: 0,
          gamma: 0,
          theta: 0,
          rho: 0,
          vega: 0
        },
        alerts: [{
          level: 'ERROR',
          message: `Risk computation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
          timestamp: new Date()
        }]
      };
    }
  }
  
  // Compute portfolio risk
  const portfolioRisk = await analytics.calculatePortfolioRisk(positions, market);
  
  const computationTime = Date.now() - startTime;
  
  return {
    results,
    portfolioRisk,
    computationTime
  };
}

/**
 * Smart risk computation that uses workers when available, fallback otherwise
 */
export async function smartComputeRisk(
  positions: Position[],
  market: Market,
  config: RiskConfig,
  onProgress?: (progress: { completed: number; total: number; currentPosition: string }) => void
): Promise<{
  results: Record<string, RiskMetrics>;
  portfolioRisk: any;
  computationTime: number;
}> {
  if (isWorkerSupported() && positions.length > 10) {
    // Use workers for larger computations
    return computePositionRisk(positions, market, config, onProgress);
  } else {
    // Use fallback for smaller computations or when workers not supported
    return computeRiskFallback(positions, market, config, onProgress);
  }
}

