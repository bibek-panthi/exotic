import { Position, Market } from '@exotic/shared-schemas';

/**
 * Generic market data adapter interface
 */
export interface IMarketAdapter {
  name: string;
  description: string;
  
  /**
   * Load positions and market data from files
   */
  loadFromFiles(files: File[]): Promise<{
    market: Market;
    positions: Position[];
    warnings: string[];
    errors: string[];
  }>;
  
  /**
   * Load market quotes for specific symbols
   */
  loadQuotes?(symbols: string[]): Promise<Market>;
  
  /**
   * Subscribe to live market data updates
   */
  subscribe?(symbols: string[], callback: (market: Market) => void): () => void;
  
  /**
   * Validate adapter configuration
   */
  validate?(): Promise<{ isValid: boolean; errors: string[] }>;
}

/**
 * File mapping configuration for upload wizard
 */
export interface FileMapping {
  fileName: string;
  fileType: 'POSITIONS' | 'QUOTES' | 'VOL_SURFACE' | 'RATES' | 'CORRELATIONS';
  columnMappings: Record<string, string>; // internal field -> file column
  sheetName?: string; // For Excel files
  skipRows?: number;
  dateFormat?: string;
  delimiter?: string; // For CSV files
}

/**
 * Upload result with validation details
 */
export interface UploadResult {
  success: boolean;
  positions: Position[];
  market: Market;
  warnings: string[];
  errors: string[];
  
  // Validation details
  totalRows: number;
  validRows: number;
  invalidRows: number;
  
  // Preview for user confirmation
  preview: {
    positions: Position[];
    marketSample: {
      spotsCount: number;
      volSurfaceCount: number;
      ratesCount: number;
    };
  };
}

/**
 * Column detection result
 */
export interface ColumnDetection {
  detected: Record<string, string>; // internal field -> detected column
  confidence: Record<string, number>; // confidence score 0-1
  suggestions: Record<string, string[]>; // alternative column suggestions
  required: string[]; // missing required fields
}

/**
 * Data validation error
 */
export interface ValidationError {
  row: number;
  column: string;
  value: any;
  message: string;
  severity: 'WARNING' | 'ERROR';
}

/**
 * Market data source configuration
 */
export interface DataSourceConfig {
  name: string;
  type: 'FILE' | 'API' | 'LIVE';
  endpoint?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  rateLimit?: {
    requests: number;
    period: number; // milliseconds
  };
  timeout?: number; // milliseconds
  retryPolicy?: {
    maxRetries: number;
    backoffMs: number;
  };
}

/**
 * Real-time market data update
 */
export interface MarketUpdate {
  timestamp: Date;
  updates: {
    spots?: Array<{ ticker: string; spot: number; bid?: number; ask?: number }>;
    volatilities?: Array<{ ticker: string; tenor: string; impliedVol: number }>;
    rates?: Array<{ currency: string; tenor: string; rate: number }>;
    correlations?: Array<{ asset1: string; asset2: string; correlation: number }>;
  };
}

/**
 * Adapter registry for runtime configuration
 */
export class AdapterRegistry {
  private static adapters = new Map<string, IMarketAdapter>();
  
  static register(name: string, adapter: IMarketAdapter): void {
    this.adapters.set(name, adapter);
  }
  
  static get(name: string): IMarketAdapter | undefined {
    return this.adapters.get(name);
  }
  
  static list(): string[] {
    return Array.from(this.adapters.keys());
  }
  
  static getAll(): Record<string, IMarketAdapter> {
    return Object.fromEntries(this.adapters);
  }
}

