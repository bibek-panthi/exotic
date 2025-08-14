import { Position, Market, RiskConfig, AssetClass, ProductType } from '@exotic/shared-schemas';

/**
 * Sample data loader for development and testing
 */
export class SampleDataLoader {
  /**
   * Load sample positions from CSV
   */
  static async loadSamplePositions(): Promise<Position[]> {
    try {
      const response = await fetch('/samples/positions.csv');
      const csvText = await response.text();
      
      return this.parsePositionsCSV(csvText);
    } catch (error) {
      console.error('Failed to load sample positions:', error);
      return [];
    }
  }

  /**
   * Load sample market data
   */
  static async loadSampleMarket(): Promise<Market> {
    try {
      const [quotesResponse, ratesResponse, volResponse] = await Promise.all([
        fetch('/samples/quotes.csv'),
        fetch('/samples/rates.csv'),
        fetch('/samples/volsurface.csv')
      ]);

      const [quotesText, ratesText, volText] = await Promise.all([
        quotesResponse.text(),
        ratesResponse.text(),
        volResponse.text()
      ]);

      const spots = this.parseQuotesCSV(quotesText);
      const rateCurves = this.parseRatesCSV(ratesText);
      const volSurfaces = this.parseVolSurfaceCSV(volText);

      return {
        asOf: new Date(),
        spots,
        forwards: [],
        volSurfaces,
        rateCurves,
        dividendCurves: [],
        fxRates: [],
        correlations: [
          { asset1: 'SPY', asset2: 'QQQ', correlation: 0.85, period: '1Y', method: 'HISTORICAL' },
          { asset1: 'AAPL', asset2: 'MSFT', correlation: 0.65, period: '1Y', method: 'HISTORICAL' },
          { asset1: 'AAPL', asset2: 'SPY', correlation: 0.75, period: '1Y', method: 'HISTORICAL' },
          { asset1: 'TSLA', asset2: 'SPY', correlation: 0.45, period: '1Y', method: 'HISTORICAL' }
        ],
        calendars: []
      };
    } catch (error) {
      console.error('Failed to load sample market data:', error);
      throw error;
    }
  }

  /**
   * Parse positions CSV
   */
  private static parsePositionsCSV(csvText: string): Position[] {
    const lines = csvText.trim().split('\n');
    const headers = lines[0].split(',');
    
    return lines.slice(1).map((line, index) => {
      const values = this.parseCSVLine(line);
      const row: Record<string, string> = {};
      
      headers.forEach((header, idx) => {
        row[header.trim()] = values[idx]?.trim() || '';
      });

      try {
        const payoffParams = row.PayoffParams ? JSON.parse(row.PayoffParams) : {};
        
        return {
          id: row.ID,
          book: row.Book,
          desk: row.Book.split('_')[0], // Extract desk from book
          trader: row.Trader,
          underlying: {
            ticker: row.Underlying,
            assetClass: this.getAssetClassFromTicker(row.Underlying),
            currency: this.getCurrencyFromTicker(row.Underlying),
            description: row.Underlying
          },
          productType: row.ProductType as ProductType,
          quantity: parseInt(row.Quantity),
          sign: row.Sign as 'LONG' | 'SHORT',
          strike: row.Strike ? parseFloat(row.Strike) : undefined,
          maturity: new Date(row.Maturity),
          premium: row.Premium ? parseFloat(row.Premium) : undefined,
          payoffParams,
          asOf: row.AsOf ? new Date(row.AsOf) : new Date(),
          tags: []
        };
      } catch (error) {
        console.error(`Error parsing position row ${index + 2}:`, error);
        throw new Error(`Invalid position data at row ${index + 2}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    });
  }

  /**
   * Parse quotes CSV
   */
  private static parseQuotesCSV(csvText: string) {
    const lines = csvText.trim().split('\n');
    const headers = lines[0].split(',');
    
    return lines.slice(1).map(line => {
      const values = this.parseCSVLine(line);
      const row: Record<string, string> = {};
      
      headers.forEach((header, idx) => {
        row[header.trim()] = values[idx]?.trim() || '';
      });

      return {
        ticker: row.Ticker,
        spot: parseFloat(row.Spot),
        bid: parseFloat(row.Bid),
        ask: parseFloat(row.Ask),
        volume: parseFloat(row.Volume),
        change: parseFloat(row.Change),
        changePercent: parseFloat(row.ChangePercent),
        timestamp: new Date()
      };
    });
  }

  /**
   * Parse rates CSV
   */
  private static parseRatesCSV(csvText: string) {
    const lines = csvText.trim().split('\n');
    const headers = lines[0].split(',');
    
    const rateData = lines.slice(1).map(line => {
      const values = this.parseCSVLine(line);
      const row: Record<string, string> = {};
      
      headers.forEach((header, idx) => {
        row[header.trim()] = values[idx]?.trim() || '';
      });

      return {
        currency: row.Currency,
        tenor: row.Tenor,
        rate: parseFloat(row.Rate)
      };
    });

    // Group by currency
    const currencies = [...new Set(rateData.map(r => r.currency))];
    
    return currencies.map(currency => ({
      currency,
      asOf: new Date(),
      points: rateData
        .filter(r => r.currency === currency)
        .map(r => ({
          tenor: r.tenor,
          rate: r.rate
        })),
      interpolationMethod: 'LOG_LINEAR' as const
    }));
  }

  /**
   * Parse volatility surface CSV
   */
  private static parseVolSurfaceCSV(csvText: string) {
    const lines = csvText.trim().split('\n');
    const headers = lines[0].split(',');
    
    const volData = lines.slice(1).map(line => {
      const values = this.parseCSVLine(line);
      const row: Record<string, string> = {};
      
      headers.forEach((header, idx) => {
        row[header.trim()] = values[idx]?.trim() || '';
      });

      return {
        ticker: row.Ticker,
        tenor: row.Tenor,
        strike: parseFloat(row.Strike),
        moneyness: parseFloat(row.Moneyness),
        impliedVol: parseFloat(row.ImpliedVol)
      };
    });

    // Group by ticker
    const tickers = [...new Set(volData.map(v => v.ticker))];
    
    return tickers.map(ticker => {
      const tickerData = volData.filter(v => v.ticker === ticker);
      const atmVol = tickerData.find(v => Math.abs(v.moneyness - 1.0) < 0.01)?.impliedVol || 0.2;
      
      return {
        ticker,
        asOf: new Date(),
        atmVol,
        points: tickerData.map(v => ({
          tenor: v.tenor,
          strike: v.strike,
          moneyness: v.moneyness,
          impliedVol: v.impliedVol
        })),
        interpolationMethod: 'CUBIC_SPLINE' as const,
        extrapolationMethod: 'FLAT' as const
      };
    });
  }

  /**
   * Parse CSV line handling quoted fields
   */
  private static parseCSVLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current);
        current = '';
      } else {
        current += char;
      }
    }
    
    result.push(current); // Add last field
    return result;
  }

  /**
   * Get currency from ticker
   */
  private static getCurrencyFromTicker(ticker: string): string {
    if (ticker.includes('USD')) return 'USD';
    if (ticker.includes('EUR')) return 'EUR';
    if (ticker.includes('GBP')) return 'GBP';
    if (ticker.includes('JPY')) return 'JPY';
    if (ticker.includes('CHF')) return 'CHF';
    
    // Default to USD for equity tickers
    return 'USD';
  }

  /**
   * Get asset class from ticker
   */
  private static getAssetClassFromTicker(ticker: string): AssetClass {
    if (ticker.includes('USD') || ticker.includes('EUR') || ticker.includes('GBP') || ticker.includes('JPY') || ticker.includes('CHF') || ticker.includes('CAD')) {
      return 'FX';
    }
    if (ticker === 'GLD' || ticker === 'SLV' || ticker === 'USO' || ticker === 'UNG') {
      return 'COMMODITY';
    }
    return 'EQUITY';
  }

  /**
   * Get default risk configuration
   */
  static getDefaultRiskConfig(): RiskConfig {
    return {
      numPaths: 50000,
      numTimeSteps: 252,
      antithetic: true,
      controlVariates: true,
      seed: 42,
      bumpSize: {
        spot: 0.01,
        vol: 0.01,
        rate: 0.0001,
        time: 1/365
      },
      varHorizon: 1,
      varConfidence: 0.95,
      varMethod: 'DELTA_NORMAL',
      useParallelComputation: true,
      maxWorkers: 4,
      convergenceTolerance: 1e-6,
      maxIterations: 1000,
      barrierCheckFrequency: 'CONTINUOUS',
      barrierAlertThreshold: 0.05
    };
  }

  /**
   * Load all sample data
   */
  static async loadAllSampleData(): Promise<{
    positions: Position[];
    market: Market;
    config: RiskConfig;
  }> {
    const [positions, market] = await Promise.all([
      this.loadSamplePositions(),
      this.loadSampleMarket()
    ]);

    return {
      positions,
      market,
      config: this.getDefaultRiskConfig()
    };
  }
}
