import { Market, SpotQuote, VolatilitySurface, RateCurve } from '@exotic/shared-schemas';
import { IMarketAdapter } from './types';

/**
 * Yahoo Finance-style adapter for simulated market data
 * Provides realistic market data for testing without external API dependencies
 */
export class YahooAdapter implements IMarketAdapter {
  name = 'Yahoo Finance (Simulated)';
  description = 'Simulated Yahoo Finance-style market data for testing';

  async loadFromFiles(files: File[]): Promise<{
    market: Market;
    positions: any[];
    warnings: string[];
    errors: string[];
  }> {
    // This adapter doesn't load positions from files
    return {
      market: this.createEmptyMarket(),
      positions: [],
      warnings: ['Yahoo adapter does not support position loading from files'],
      errors: []
    };
  }

  /**
   * Load quotes for specified symbols with simulated Yahoo-style data
   */
  async loadQuotes(symbols: string[]): Promise<Market> {
    const market = this.createEmptyMarket();
    
    // Generate realistic spot quotes
    market.spots = symbols.map(symbol => this.generateSpotQuote(symbol));
    
    // Generate volatility surfaces
    market.volSurfaces = symbols.map(symbol => this.generateVolatilitySurface(symbol));
    
    // Generate rate curves for major currencies
    const currencies = ['USD', 'EUR', 'GBP', 'JPY', 'CHF'];
    market.rateCurves = currencies.map(ccy => this.generateRateCurve(ccy));
    
    // Generate correlations
    market.correlations = this.generateCorrelations(symbols);
    
    return market;
  }

  /**
   * Generate realistic spot quote for a symbol
   */
  private generateSpotQuote(symbol: string): SpotQuote {
    const basePrice = this.getBasePriceForSymbol(symbol);
    const volatility = this.getVolatilityForSymbol(symbol);
    
    // Add some random movement
    const randomMove = (Math.random() - 0.5) * 0.02; // ±1% random move
    const spot = basePrice * (1 + randomMove);
    
    // Generate bid/ask spread
    const spreadBps = this.getSpreadForSymbol(symbol);
    const spreadAmount = spot * spreadBps / 10000;
    
    return {
      ticker: symbol,
      spot,
      bid: spot - spreadAmount / 2,
      ask: spot + spreadAmount / 2,
      timestamp: new Date(),
      volume: Math.floor(Math.random() * 1000000) + 100000,
      change: randomMove * basePrice,
      changePercent: randomMove * 100
    };
  }

  /**
   * Generate volatility surface for a symbol
   */
  private generateVolatilitySurface(symbol: string): VolatilitySurface {
    const baseVol = this.getVolatilityForSymbol(symbol);
    const tenors = ['1W', '1M', '3M', '6M', '1Y', '2Y'];
    const moneyness = [0.8, 0.9, 0.95, 1.0, 1.05, 1.1, 1.2];
    
    const points = [];
    
    for (const tenor of tenors) {
      const timeToMaturity = this.tenorToYears(tenor);
      const termStructureAdj = this.getTermStructureAdjustment(timeToMaturity);
      
      for (const money of moneyness) {
        const skewAdj = this.getSkewAdjustment(money);
        const vol = baseVol * termStructureAdj * skewAdj;
        
        points.push({
          tenor,
          moneyness: money,
          impliedVol: vol,
          delta: this.approximateDelta(money, vol, timeToMaturity)
        });
      }
    }

    return {
      ticker: symbol,
      asOf: new Date(),
      points,
      atmVol: baseVol,
      skew: this.getSkewForSymbol(symbol),
      interpolationMethod: 'CUBIC_SPLINE' as const,
      extrapolationMethod: 'FLAT' as const
    };
  }

  /**
   * Generate rate curve for a currency
   */
  private generateRateCurve(currency: string): RateCurve {
    const baseRate = this.getBaseRateForCurrency(currency);
    const tenors = ['1M', '3M', '6M', '1Y', '2Y', '5Y', '10Y', '30Y'];
    
    const points = tenors.map(tenor => {
      const timeToMaturity = this.tenorToYears(tenor);
      const curveAdj = this.getYieldCurveAdjustment(timeToMaturity);
      
      return {
        tenor,
        rate: baseRate * curveAdj,
        discount: Math.exp(-baseRate * curveAdj * timeToMaturity)
      };
    });

    return {
      currency,
      asOf: new Date(),
      points,
      interpolationMethod: 'LOG_LINEAR' as const
    };
  }

  /**
   * Generate correlations between symbols
   */
  private generateCorrelations(symbols: string[]): Array<{
    asset1: string;
    asset2: string;
    correlation: number;
    period: string;
    method: 'HISTORICAL' | 'IMPLIED' | 'MODEL';
  }> {
    const correlations = [];
    
    for (let i = 0; i < symbols.length; i++) {
      for (let j = i + 1; j < symbols.length; j++) {
        const correlation = this.getCorrelationBetweenSymbols(symbols[i], symbols[j]);
        
        correlations.push({
          asset1: symbols[i],
          asset2: symbols[j],
          correlation,
          period: '1Y',
          method: 'HISTORICAL' as const
        });
      }
    }
    
    return correlations;
  }

  /**
   * Get base price for symbol (realistic values)
   */
  private getBasePriceForSymbol(symbol: string): number {
    const priceMap: Record<string, number> = {
      'SPY': 450,
      'QQQ': 380,
      'IWM': 200,
      'AAPL': 180,
      'MSFT': 380,
      'GOOGL': 140,
      'AMZN': 150,
      'TSLA': 200,
      'NVDA': 450,
      'META': 320,
      'GLD': 200,
      'SLV': 22,
      'USO': 75,
      'UNG': 12,
      'EURUSD': 1.08,
      'GBPUSD': 1.27,
      'USDJPY': 150,
      'USDCHF': 0.90,
      'USDCAD': 1.35
    };
    
    return priceMap[symbol.toUpperCase()] || 100; // Default price
  }

  /**
   * Get volatility for symbol
   */
  private getVolatilityForSymbol(symbol: string): number {
    const volMap: Record<string, number> = {
      'SPY': 0.18,
      'QQQ': 0.22,
      'IWM': 0.25,
      'AAPL': 0.30,
      'MSFT': 0.28,
      'GOOGL': 0.32,
      'AMZN': 0.35,
      'TSLA': 0.55,
      'NVDA': 0.45,
      'META': 0.40,
      'GLD': 0.15,
      'SLV': 0.25,
      'USO': 0.40,
      'UNG': 0.50,
      'EURUSD': 0.08,
      'GBPUSD': 0.10,
      'USDJPY': 0.09,
      'USDCHF': 0.08,
      'USDCAD': 0.07
    };
    
    return volMap[symbol.toUpperCase()] || 0.25; // Default 25% vol
  }

  /**
   * Get bid/ask spread for symbol (in basis points)
   */
  private getSpreadForSymbol(symbol: string): number {
    const spreadMap: Record<string, number> = {
      'SPY': 1,    // 1 bp
      'QQQ': 2,
      'IWM': 5,
      'AAPL': 3,
      'MSFT': 3,
      'GOOGL': 5,
      'AMZN': 5,
      'TSLA': 10,
      'NVDA': 8,
      'META': 6,
      'GLD': 3,
      'SLV': 10,
      'USO': 15,
      'UNG': 20,
      'EURUSD': 0.5, // 0.5 pip
      'GBPUSD': 1,
      'USDJPY': 1,
      'USDCHF': 2,
      'USDCAD': 2
    };
    
    return spreadMap[symbol.toUpperCase()] || 5; // Default 5 bps
  }

  /**
   * Get skew for symbol
   */
  private getSkewForSymbol(symbol: string): number {
    // Equity indices typically have negative skew
    if (['SPY', 'QQQ', 'IWM'].includes(symbol.toUpperCase())) {
      return -0.05; // -5% skew
    }
    
    // Individual stocks have varying skew
    if (['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'META'].includes(symbol.toUpperCase())) {
      return -0.03; // -3% skew
    }
    
    // High vol stocks
    if (['TSLA', 'NVDA'].includes(symbol.toUpperCase())) {
      return -0.08; // -8% skew
    }
    
    // Commodities
    if (['GLD', 'SLV', 'USO', 'UNG'].includes(symbol.toUpperCase())) {
      return 0.02; // +2% skew
    }
    
    // FX typically has low skew
    if (symbol.includes('USD')) {
      return 0.01; // +1% skew
    }
    
    return 0; // Default no skew
  }

  /**
   * Get base interest rate for currency
   */
  private getBaseRateForCurrency(currency: string): number {
    const rateMap: Record<string, number> = {
      'USD': 0.05,   // 5%
      'EUR': 0.04,   // 4%
      'GBP': 0.045,  // 4.5%
      'JPY': 0.005,  // 0.5%
      'CHF': 0.015,  // 1.5%
      'CAD': 0.045,  // 4.5%
      'AUD': 0.04,   // 4%
      'NZD': 0.055   // 5.5%
    };
    
    return rateMap[currency] || 0.03; // Default 3%
  }

  /**
   * Get correlation between two symbols
   */
  private getCorrelationBetweenSymbols(symbol1: string, symbol2: string): number {
    // Simplified correlation matrix
    const s1 = symbol1.toUpperCase();
    const s2 = symbol2.toUpperCase();
    
    // Same asset
    if (s1 === s2) return 1.0;
    
    // Equity indices
    const equityIndices = ['SPY', 'QQQ', 'IWM'];
    if (equityIndices.includes(s1) && equityIndices.includes(s2)) {
      return 0.75; // High correlation between indices
    }
    
    // Tech stocks
    const techStocks = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'META', 'TSLA', 'NVDA'];
    if (techStocks.includes(s1) && techStocks.includes(s2)) {
      return 0.60; // Moderate correlation between tech stocks
    }
    
    // Commodities
    const commodities = ['GLD', 'SLV', 'USO', 'UNG'];
    if (commodities.includes(s1) && commodities.includes(s2)) {
      if ((s1 === 'GLD' && s2 === 'SLV') || (s1 === 'SLV' && s2 === 'GLD')) {
        return 0.70; // Gold-Silver correlation
      }
      return 0.30; // Other commodity correlations
    }
    
    // FX pairs
    if (s1.includes('USD') && s2.includes('USD')) {
      return -0.25; // Negative correlation for USD pairs
    }
    
    // Cross-asset correlations
    if (equityIndices.includes(s1) && commodities.includes(s2)) {
      return -0.10; // Slight negative correlation
    }
    
    if (techStocks.includes(s1) && equityIndices.includes(s2)) {
      return 0.50; // Moderate positive correlation
    }
    
    // Default correlation
    return 0.20;
  }

  /**
   * Convert tenor string to years
   */
  private tenorToYears(tenor: string): number {
    const tenorMap: Record<string, number> = {
      '1W': 1/52,
      '2W': 2/52,
      '1M': 1/12,
      '2M': 2/12,
      '3M': 0.25,
      '6M': 0.5,
      '9M': 0.75,
      '1Y': 1,
      '18M': 1.5,
      '2Y': 2,
      '3Y': 3,
      '5Y': 5,
      '7Y': 7,
      '10Y': 10,
      '15Y': 15,
      '20Y': 20,
      '30Y': 30
    };
    
    return tenorMap[tenor] || 1; // Default 1 year
  }

  /**
   * Get term structure adjustment
   */
  private getTermStructureAdjustment(timeToMaturity: number): number {
    // Typical volatility term structure (decreasing with time for equity)
    return Math.exp(-0.1 * timeToMaturity) + 0.8;
  }

  /**
   * Get skew adjustment for moneyness
   */
  private getSkewAdjustment(moneyness: number): number {
    // Typical equity skew (higher vol for OTM puts)
    const logMoneyness = Math.log(moneyness);
    return 1 + 0.3 * logMoneyness + 0.1 * logMoneyness * logMoneyness;
  }

  /**
   * Get yield curve adjustment
   */
  private getYieldCurveAdjustment(timeToMaturity: number): number {
    // Typical upward sloping yield curve
    return 1 + 0.02 * Math.log(1 + timeToMaturity);
  }

  /**
   * Approximate delta from moneyness
   */
  private approximateDelta(moneyness: number, vol: number, timeToMaturity: number): number {
    // Simplified Black-Scholes delta approximation
    const d1 = Math.log(moneyness) / (vol * Math.sqrt(timeToMaturity)) + 0.5 * vol * Math.sqrt(timeToMaturity);
    return this.normalCDF(d1);
  }

  /**
   * Standard normal CDF approximation
   */
  private normalCDF(x: number): number {
    const a1 = 0.254829592;
    const a2 = -0.284496736;
    const a3 = 1.421413741;
    const a4 = -1.453152027;
    const a5 = 1.061405429;
    const p = 0.3275911;

    const sign = x >= 0 ? 1 : -1;
    const absX = Math.abs(x);

    const t = 1.0 / (1.0 + p * absX);
    const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);

    return 0.5 * (1.0 + sign * y);
  }

  /**
   * Create empty market structure
   */
  private createEmptyMarket(): Market {
    return {
      asOf: new Date(),
      spots: [],
      forwards: [],
      volSurfaces: [],
      rateCurves: [],
      dividendCurves: [],
      fxRates: [],
      correlations: [],
      calendars: []
    };
  }

  /**
   * Generate sample market data for common symbols
   */
  async generateSampleMarket(): Promise<Market> {
    const commonSymbols = [
      'SPY', 'QQQ', 'IWM', // Indices
      'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA', // Tech
      'JPM', 'BAC', 'WFC', // Financials
      'GLD', 'SLV', // Commodities
      'EURUSD', 'GBPUSD', 'USDJPY' // FX
    ];
    
    return this.loadQuotes(commonSymbols);
  }

  /**
   * Simulate market data updates (for live feed simulation)
   */
  simulateMarketUpdate(market: Market, volatilityFactor = 1.0): Market {
    const updatedMarket = { ...market };
    
    // Update spot prices with random moves
    updatedMarket.spots = market.spots.map(quote => {
      const vol = this.getVolatilityForSymbol(quote.ticker);
      const randomMove = (Math.random() - 0.5) * vol * volatilityFactor * 0.1; // Small intraday move
      const newSpot = quote.spot * (1 + randomMove);
      
      const spreadBps = this.getSpreadForSymbol(quote.ticker);
      const spreadAmount = newSpot * spreadBps / 10000;
      
      return {
        ...quote,
        spot: newSpot,
        bid: newSpot - spreadAmount / 2,
        ask: newSpot + spreadAmount / 2,
        timestamp: new Date(),
        change: randomMove * quote.spot,
        changePercent: randomMove * 100
      };
    });
    
    updatedMarket.asOf = new Date();
    return updatedMarket;
  }

  /**
   * Export market data to Yahoo-style CSV format
   */
  exportToYahooCSV(market: Market): { quotes: string; historical: string } {
    // Current quotes format
    const quotesHeaders = ['Symbol', 'Price', 'Change', 'Change%', 'Volume', 'Bid', 'Ask'];
    const quotesRows = market.spots.map(quote => [
      quote.ticker,
      quote.spot.toFixed(2),
      (quote.change || 0).toFixed(2),
      (quote.changePercent || 0).toFixed(2) + '%',
      quote.volume || 0,
      (quote.bid || 0).toFixed(2),
      (quote.ask || 0).toFixed(2)
    ]);
    
    const quotes = [quotesHeaders, ...quotesRows]
      .map(row => row.join(','))
      .join('\n');

    // Historical data format (simplified)
    const historicalHeaders = ['Date', 'Open', 'High', 'Low', 'Close', 'Adj Close', 'Volume'];
    const historicalRows = market.spots.map(quote => {
      const basePrice = quote.spot;
      const dailyVol = this.getVolatilityForSymbol(quote.ticker) / Math.sqrt(252);
      
      // Generate 5 days of fake historical data
      const rows = [];
      for (let i = 4; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        
        const randomMove = (Math.random() - 0.5) * dailyVol * 2;
        const close = basePrice * (1 + randomMove);
        const open = close * (1 + (Math.random() - 0.5) * dailyVol);
        const high = Math.max(open, close) * (1 + Math.random() * dailyVol);
        const low = Math.min(open, close) * (1 - Math.random() * dailyVol);
        
        rows.push([
          date.toISOString().split('T')[0],
          open.toFixed(2),
          high.toFixed(2),
          low.toFixed(2),
          close.toFixed(2),
          close.toFixed(2), // Adj Close = Close for simplicity
          Math.floor(Math.random() * 1000000) + 100000
        ]);
      }
      return rows;
    }).flat();
    
    const historical = [historicalHeaders, ...historicalRows]
      .map(row => Array.isArray(row) ? row.join(',') : row)
      .join('\n');

    return { quotes, historical };
  }

  /**
   * Create sample CSV templates
   */
  createSampleTemplates(): {
    positions: string;
    quotes: string;
    volSurface: string;
    rates: string;
  } {
    // Positions template
    const positionsTemplate = [
      'ID,Book,Trader,Underlying,ProductType,Quantity,Sign,Strike,Maturity,Premium,PayoffParams',
      'POS001,EQUITY_EXOTICS,JOHN_DOE,SPY,VANILLA_EU,1000,LONG,450,2024-12-20,15.50,',
      'POS002,EQUITY_EXOTICS,JANE_SMITH,SPY,BARRIER_UP_AND_OUT,500,LONG,440,2024-12-20,8.25,"{""barriers"":[{""level"":480,""type"":""UP_AND_OUT"",""rebate"":0,""monitoring"":""CONTINUOUS""}]}"',
      'POS003,RATES_STRUCTURED,BOB_WILSON,AAPL,ASIAN_ARITH_PRICE,2000,SHORT,180,2024-09-15,12.75,"{""averagingType"":""ARITHMETIC"",""averagingWindows"":[{""startDate"":""2024-08-01"",""endDate"":""2024-09-15"",""frequency"":""DAILY""}]}"'
    ].join('\n');

    // Quotes template
    const quotesTemplate = [
      'Ticker,Spot,Bid,Ask,Volume,Change,ChangePercent',
      'SPY,450.25,450.20,450.30,1250000,2.15,0.48',
      'AAPL,180.50,180.45,180.55,850000,-1.25,-0.69',
      'MSFT,380.75,380.70,380.80,650000,3.50,0.93'
    ].join('\n');

    // Vol surface template
    const volSurfaceTemplate = [
      'Ticker,Tenor,Strike,Moneyness,ImpliedVol',
      'SPY,1M,430,0.95,0.22',
      'SPY,1M,450,1.00,0.18',
      'SPY,1M,470,1.05,0.16',
      'SPY,3M,430,0.95,0.20',
      'SPY,3M,450,1.00,0.18',
      'SPY,3M,470,1.05,0.17'
    ].join('\n');

    // Rates template
    const ratesTemplate = [
      'Currency,Tenor,Rate',
      'USD,1M,0.045',
      'USD,3M,0.048',
      'USD,6M,0.050',
      'USD,1Y,0.052',
      'USD,2Y,0.048',
      'USD,5Y,0.045',
      'EUR,1M,0.035',
      'EUR,3M,0.038',
      'EUR,1Y,0.040'
    ].join('\n');

    return {
      positions: positionsTemplate,
      quotes: quotesTemplate,
      volSurface: volSurfaceTemplate,
      rates: ratesTemplate
    };
  }
}

