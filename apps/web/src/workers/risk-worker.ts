import { RiskAnalytics } from '@exotic/risk-engine';
import { Position, Market, RiskConfig, RiskMetrics } from '@exotic/shared-schemas';

/**
 * Web Worker for risk computation to avoid blocking the main thread
 */

// Worker message types
interface RiskComputeMessage {
  type: 'COMPUTE_RISK';
  payload: {
    positions: Position[];
    market: Market;
    config: RiskConfig;
    requestId: string;
  };
}

interface RiskResultMessage {
  type: 'RISK_RESULT';
  payload: {
    results: Record<string, RiskMetrics>;
    portfolioRisk: any;
    requestId: string;
    computationTime: number;
  };
}

interface RiskErrorMessage {
  type: 'RISK_ERROR';
  payload: {
    error: string;
    requestId: string;
  };
}

interface ProgressMessage {
  type: 'PROGRESS';
  payload: {
    completed: number;
    total: number;
    currentPosition: string;
    requestId: string;
  };
}

type WorkerMessage = RiskComputeMessage;
type WorkerResponse = RiskResultMessage | RiskErrorMessage | ProgressMessage;

// Global analytics instance
let analytics: RiskAnalytics | null = null;

/**
 * Initialize analytics engine with configuration
 */
function initializeAnalytics(config: RiskConfig): void {
  analytics = new RiskAnalytics(config);
}

/**
 * Compute risk for all positions
 */
async function computeRisk(
  positions: Position[],
  market: Market,
  config: RiskConfig,
  requestId: string
): Promise<void> {
  const startTime = Date.now();
  
  try {
    // Initialize or update analytics engine
    if (!analytics) {
      initializeAnalytics(config);
    } else {
      analytics.updateConfig(config);
    }

    const results: Record<string, RiskMetrics> = {};
    const total = positions.length;

    // Process positions in batches for better progress reporting
    const batchSize = Math.max(1, Math.floor(total / 10)); // 10 progress updates
    
    for (let i = 0; i < positions.length; i++) {
      const position = positions[i];
      
      try {
        // Report progress
        if (i % batchSize === 0 || i === positions.length - 1) {
          const progressMessage: ProgressMessage = {
            type: 'PROGRESS',
            payload: {
              completed: i + 1,
              total,
              currentPosition: position.id,
              requestId
            }
          };
          self.postMessage(progressMessage);
        }

        // Compute risk for this position
        const riskMetrics = await analytics!.calculatePositionRisk(position, market);
        results[position.id] = riskMetrics;

      } catch (error) {
        // Log error but continue with other positions
        console.error(`Error computing risk for position ${position.id}:`, error);
        
        // Create error risk metrics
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

    // Compute portfolio-level risk
    const portfolioRisk = await analytics!.calculatePortfolioRisk(positions, market);
    
    const computationTime = Date.now() - startTime;

    // Send results back to main thread
    const resultMessage: RiskResultMessage = {
      type: 'RISK_RESULT',
      payload: {
        results,
        portfolioRisk,
        requestId,
        computationTime
      }
    };

    self.postMessage(resultMessage);

  } catch (error) {
    const errorMessage: RiskErrorMessage = {
      type: 'RISK_ERROR',
      payload: {
        error: error instanceof Error ? error.message : 'Unknown error in risk computation',
        requestId
      }
    };

    self.postMessage(errorMessage);
  }
}

/**
 * Handle messages from main thread
 */
self.onmessage = async (event: MessageEvent<WorkerMessage>) => {
  const { type, payload } = event.data;

  switch (type) {
    case 'COMPUTE_RISK':
      await computeRisk(
        payload.positions,
        payload.market,
        payload.config,
        payload.requestId
      );
      break;

    default:
      console.warn('Unknown message type in risk worker:', type);
  }
};

// Export types for main thread
export type { WorkerMessage, WorkerResponse, RiskComputeMessage, RiskResultMessage, RiskErrorMessage, ProgressMessage };

