import Papa from 'papaparse';
import { Position, Market, ProductType, validatePosition } from '@exotic/shared-schemas';
import { IMarketAdapter, ColumnDetection, ValidationError } from './types';

/**
 * CSV adapter for parsing CSV files with schema validation
 */
export class CsvAdapter implements IMarketAdapter {
  name = 'CSV';
  description = 'Parse CSV files with automatic delimiter detection and schema validation';

  async loadFromFiles(files: File[]): Promise<{
    market: Market;
    positions: Position[];
    warnings: string[];
    errors: string[];
  }> {
    const warnings: string[] = [];
    const errors: string[] = [];
    let positions: Position[] = [];
    let market: Market = this.createEmptyMarket();

    for (const file of files) {
      try {
        if (!file.name.toLowerCase().endsWith('.csv')) {
          warnings.push(`Skipping non-CSV file: ${file.name}`);
          continue;
        }

        const result = await this.parseCsvFile(file);
        
        if (result.positions.length > 0) {
          positions = positions.concat(result.positions);
        }
        
        if (result.market) {
          market = this.mergeMarketData(market, result.market);
        }
        
        warnings.push(...result.warnings);
        errors.push(...result.errors);
        
      } catch (error) {
        errors.push(`Failed to parse ${file.name}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return { market, positions, warnings, errors };
  }

  /**
   * Parse individual CSV file
   */
  private async parseCsvFile(file: File): Promise<{
    positions: Position[];
    market?: Market;
    warnings: string[];
    errors: string[];
  }> {
    const text = await file.text();
    const warnings: string[] = [];
    const errors: string[] = [];
    
    // Parse CSV with automatic delimiter detection
    const parseResult = Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true,
      transformHeader: (header: string) => header.trim()
    });

    if (parseResult.errors.length > 0) {
      parseResult.errors.forEach(error => {
        errors.push(`CSV parse error: ${error.message} at row ${error.row}`);
      });
    }

    const data = parseResult.data as Record<string, any>[];
    const headers = Object.keys(data[0] || {});
    
    // Detect file type based on filename and headers
    const fileType = this.detectCsvFileType(file.name, headers);
    
    let positions: Position[] = [];
    let market: Market | undefined;

    switch (fileType) {
      case 'POSITIONS':
        const positionResult = this.parsePositionsData(data, headers, file.name);
        positions = positionResult.positions;
        warnings.push(...positionResult.warnings);
        errors.push(...positionResult.errors);
        break;
        
      case 'QUOTES':
        const quotesResult = this.parseQuotesData(data, headers, file.name);
        market = this.createEmptyMarket();
        market.spots = quotesResult.spots;
        warnings.push(...quotesResult.warnings);
        break;
        
      case 'VOL_SURFACE':
        const volResult = this.parseVolSurfaceData(data, headers, file.name);
        market = this.createEmptyMarket();
        market.volSurfaces = volResult.surfaces.map(surface => ({
          ...surface,
          interpolationMethod: 'CUBIC_SPLINE' as const,
          extrapolationMethod: 'FLAT' as const
        }));
        warnings.push(...volResult.warnings);
        break;
        
      case 'RATES':
        const ratesResult = this.parseRatesData(data, headers, file.name);
        market = this.createEmptyMarket();
        market.rateCurves = ratesResult.curves.map(curve => ({
          ...curve,
          interpolationMethod: 'LINEAR' as const
        }));
        warnings.push(...ratesResult.warnings);
        break;
        
      default:
        warnings.push(`Could not determine file type for ${file.name}, treating as positions`);
        const defaultResult = this.parsePositionsData(data, headers, file.name);
        positions = defaultResult.positions;
        warnings.push(...defaultResult.warnings);
        errors.push(...defaultResult.errors);
    }

    return { positions, market, warnings, errors };
  }

  /**
   * Detect CSV file type based on filename and headers
   */
  private detectCsvFileType(fileName: string, headers: string[]): string {
    const lowerName = fileName.toLowerCase();
    const lowerHeaders = headers.map(h => h.toLowerCase());
    
    // Filename patterns
    if (lowerName.includes('position') || lowerName.includes('trade') || lowerName.includes('book')) {
      return 'POSITIONS';
    }
    if (lowerName.includes('quote') || lowerName.includes('spot') || lowerName.includes('price')) {
      return 'QUOTES';
    }
    if (lowerName.includes('vol') || lowerName.includes('surface') || lowerName.includes('implied')) {
      return 'VOL_SURFACE';
    }
    if (lowerName.includes('rate') || lowerName.includes('curve') || lowerName.includes('yield')) {
      return 'RATES';
    }

    // Header patterns
    const positionScore = this.calculateHeaderScore(lowerHeaders, ['id', 'book', 'trader', 'underlying', 'producttype']);
    const quoteScore = this.calculateHeaderScore(lowerHeaders, ['ticker', 'spot', 'price']);
    const volScore = this.calculateHeaderScore(lowerHeaders, ['ticker', 'tenor', 'impliedvol', 'iv']);
    const rateScore = this.calculateHeaderScore(lowerHeaders, ['currency', 'tenor', 'rate']);

    const maxScore = Math.max(positionScore, quoteScore, volScore, rateScore);
    
    if (maxScore === positionScore) return 'POSITIONS';
    if (maxScore === quoteScore) return 'QUOTES';
    if (maxScore === volScore) return 'VOL_SURFACE';
    if (maxScore === rateScore) return 'RATES';

    return 'UNKNOWN';
  }

  /**
   * Calculate header matching score
   */
  private calculateHeaderScore(headers: string[], patterns: string[]): number {
    let score = 0;
    for (const pattern of patterns) {
      if (headers.some(h => h.includes(pattern) || pattern.includes(h))) {
        score++;
      }
    }
    return score / patterns.length;
  }

  /**
   * Parse positions from CSV data
   */
  private parsePositionsData(data: Record<string, any>[], headers: string[], fileName: string): {
    positions: Position[];
    warnings: string[];
    errors: string[];
  } {
    const warnings: string[] = [];
    const errors: string[] = [];
    const positions: Position[] = [];

    // Auto-detect column mappings
    const columnMapping = this.detectPositionColumns(headers);
    
    if (columnMapping.required.length > 0) {
      errors.push(`Missing required columns in ${fileName}: ${columnMapping.required.join(', ')}`);
      return { positions, warnings, errors };
    }

    // Process data rows
    data.forEach((row, index) => {
      try {
        const position = this.parsePositionFromCsvRow(row, columnMapping.detected, index + 2);
        
        if (position) {
          const validation = validatePosition(position);
          if (validation.success) {
            positions.push(position);
          } else {
            errors.push(`Row ${index + 2}: ${validation.errors.join(', ')}`);
          }
        }
      } catch (error) {
        errors.push(`Row ${index + 2}: ${error instanceof Error ? error.message : 'Parse error'}`);
      }
    });

    return { positions, warnings, errors };
  }

  /**
   * Detect position columns from CSV headers
   */
  private detectPositionColumns(headers: string[]): ColumnDetection {
    const lowerHeaders = headers.map(h => h.toLowerCase().trim());
    const detected: Record<string, string> = {};
    const confidence: Record<string, number> = {};
    const suggestions: Record<string, string[]> = {};
    
    // Column patterns for auto-detection
    const patterns = {
      id: ['id', 'position_id', 'trade_id', 'positionid', 'tradeid', 'ref'],
      book: ['book', 'trading_book', 'tradingbook', 'portfolio'],
      trader: ['trader', 'user', 'owner', 'salesperson', 'userid'],
      underlying: ['underlying', 'ticker', 'symbol', 'asset', 'instrument'],
      productType: ['product_type', 'producttype', 'product', 'type', 'instrument_type', 'option_type'],
      quantity: ['quantity', 'notional', 'size', 'amount', 'qty', 'volume'],
      sign: ['sign', 'direction', 'side', 'long_short', 'position'],
      strike: ['strike', 'strike_price', 'strikeprice', 'k', 'exercise_price'],
      maturity: ['maturity', 'expiry', 'expiration', 'maturity_date', 'exp_date', 'expiration_date'],
      premium: ['premium', 'price', 'cost', 'value', 'option_price'],
      payoffParams: ['payoff_params', 'payoffparams', 'parameters', 'payoff_json', 'structure', 'terms']
    };

    // Auto-detect columns
    for (const [field, possibleNames] of Object.entries(patterns)) {
      let bestMatch = '';
      let bestScore = 0;
      const candidates: string[] = [];

      for (let i = 0; i < headers.length; i++) {
        const header = lowerHeaders[i];
        for (const pattern of possibleNames) {
          const score = this.calculateColumnSimilarity(header, pattern);
          if (score > 0.6) {
            candidates.push(headers[i]); // Use original case
            if (score > bestScore) {
              bestScore = score;
              bestMatch = headers[i]; // Use original case
            }
          }
        }
      }

      if (bestMatch) {
        detected[field] = bestMatch;
        confidence[field] = bestScore;
        suggestions[field] = candidates;
      }
    }

    // Check required fields
    const requiredFields = ['id', 'book', 'trader', 'underlying', 'productType', 'quantity', 'maturity'];
    const missing = requiredFields.filter(field => !detected[field]);

    return { detected, confidence, suggestions, required: missing };
  }

  /**
   * Calculate column name similarity (same as Excel adapter)
   */
  private calculateColumnSimilarity(header: string, pattern: string): number {
    const h = header.toLowerCase().replace(/[^a-z0-9]/g, '');
    const p = pattern.toLowerCase().replace(/[^a-z0-9]/g, '');
    
    if (h === p) return 1.0;
    if (h.includes(p) || p.includes(h)) return 0.8;
    
    // Simple character matching
    const maxLen = Math.max(h.length, p.length);
    if (maxLen === 0) return 0;
    
    let matches = 0;
    for (let i = 0; i < Math.min(h.length, p.length); i++) {
      if (h[i] === p[i]) matches++;
    }
    
    return matches / maxLen;
  }

  /**
   * Parse position from CSV row
   */
  private parsePositionFromCsvRow(
    row: Record<string, any>,
    columnMapping: Record<string, string>,
    rowNumber: number
  ): Position | null {
    const getValue = (field: string): any => {
      const column = columnMapping[field];
      return column ? row[column] : undefined;
    };

    // Extract and validate basic fields
    const id = String(getValue('id') || `csv_pos_${rowNumber}`);
    const book = String(getValue('book') || 'DEFAULT');
    const trader = String(getValue('trader') || 'UNKNOWN');
    const underlyingTicker = String(getValue('underlying') || '').trim();
    const productTypeStr = String(getValue('productType') || '').trim();
    const quantity = Number(getValue('quantity') || 0);
    const signStr = String(getValue('sign') || 'LONG').toUpperCase();
    const strike = getValue('strike') ? Number(getValue('strike')) : undefined;
    const maturityStr = getValue('maturity');
    const premium = getValue('premium') ? Number(getValue('premium')) : undefined;

    // Validate required fields
    if (!underlyingTicker) {
      throw new Error('Underlying ticker is required');
    }

    if (!productTypeStr) {
      throw new Error('Product type is required');
    }

    if (quantity === 0) {
      throw new Error('Quantity cannot be zero');
    }

    // Parse and validate sign
    if (signStr !== 'LONG' && signStr !== 'SHORT') {
      throw new Error(`Invalid sign: ${signStr}. Must be LONG or SHORT`);
    }

    // Parse maturity date
    let maturity: Date;
    try {
      maturity = new Date(maturityStr);
      if (isNaN(maturity.getTime())) {
        throw new Error('Invalid maturity date format');
      }
    } catch {
      throw new Error(`Invalid maturity date: ${maturityStr}`);
    }

    // Validate product type
    const productTypeResult = ProductType.safeParse(productTypeStr);
    if (!productTypeResult.success) {
      throw new Error(`Invalid product type: ${productTypeStr}. Supported types: ${ProductType.options.join(', ')}`);
    }

    // Parse payoff parameters if available
    let payoffParams;
    const payoffParamsStr = getValue('payoffParams');
    if (payoffParamsStr) {
      try {
        payoffParams = JSON.parse(String(payoffParamsStr));
      } catch (error) {
        throw new Error(`Invalid payoff parameters JSON: ${error instanceof Error ? error.message : 'Parse error'}`);
      }
    }

    // Infer asset class and currency from ticker (simplified)
    const { assetClass, currency } = this.inferAssetDetails(underlyingTicker);

    // Create position object
    const position: Position = {
      id,
      book,
      desk: getValue('desk') || 'EXOTIC_DESK',
      trader,
      asOf: new Date(),
      underlying: {
        ticker: underlyingTicker,
        assetClass,
        currency
      },
      productType: productTypeResult.data,
      quantity,
      sign: signStr as 'LONG' | 'SHORT',
      maturity,
      strike,
      premium,
      payoffParams
    };

    return position;
  }

  /**
   * Parse quotes from CSV data
   */
  private parseQuotesData(data: Record<string, any>[], headers: string[], fileName: string): {
    spots: Array<{ ticker: string; spot: number; bid?: number; ask?: number; timestamp: Date }>;
    warnings: string[];
  } {
    const warnings: string[] = [];
    const spots: any[] = [];

    // Auto-detect quote columns
    const columnMapping = this.detectQuoteColumns(headers);
    
    if (!columnMapping.ticker || !columnMapping.spot) {
      warnings.push(`Could not detect ticker and spot columns in ${fileName}`);
      return { spots, warnings };
    }

    data.forEach((row, index) => {
      try {
        const ticker = String(row[columnMapping.ticker] || '').trim();
        const spot = Number(row[columnMapping.spot]);
        
        if (!ticker || !spot || spot <= 0) {
          warnings.push(`Row ${index + 2}: Invalid ticker or spot price`);
          return;
        }

        spots.push({
          ticker,
          spot,
          bid: columnMapping.bid ? Number(row[columnMapping.bid]) : undefined,
          ask: columnMapping.ask ? Number(row[columnMapping.ask]) : undefined,
          timestamp: new Date()
        });
      } catch (error) {
        warnings.push(`Row ${index + 2}: ${error instanceof Error ? error.message : 'Parse error'}`);
      }
    });

    return { spots, warnings };
  }

  /**
   * Parse volatility surface from CSV data
   */
  private parseVolSurfaceData(data: Record<string, any>[], headers: string[], fileName: string): {
    surfaces: Array<{
      ticker: string;
      asOf: Date;
      points: Array<{
        tenor: string;
        strike?: number;
        moneyness?: number;
        impliedVol: number;
      }>;
    }>;
    warnings: string[];
  } {
    const warnings: string[] = [];
    const surfaceMap = new Map<string, any>();

    // Auto-detect vol surface columns
    const columnMapping = this.detectVolSurfaceColumns(headers);
    
    if (!columnMapping.ticker || !columnMapping.tenor || !columnMapping.vol) {
      warnings.push(`Could not detect required vol surface columns in ${fileName}`);
      return { surfaces: [], warnings };
    }

    data.forEach((row, index) => {
      try {
        const ticker = String(row[columnMapping.ticker] || '').trim();
        const tenor = String(row[columnMapping.tenor] || '').trim();
        const impliedVol = Number(row[columnMapping.vol]);
        
        if (!ticker || !tenor || !impliedVol || impliedVol <= 0) {
          warnings.push(`Row ${index + 2}: Invalid vol surface data`);
          return;
        }

        if (!surfaceMap.has(ticker)) {
          surfaceMap.set(ticker, {
            ticker,
            asOf: new Date(),
            points: []
          });
        }

        const point: any = {
          tenor,
          impliedVol
        };

        if (columnMapping.strike && row[columnMapping.strike]) {
          point.strike = Number(row[columnMapping.strike]);
        }
        if (columnMapping.moneyness && row[columnMapping.moneyness]) {
          point.moneyness = Number(row[columnMapping.moneyness]);
        }

        surfaceMap.get(ticker).points.push(point);
      } catch (error) {
        warnings.push(`Row ${index + 2}: ${error instanceof Error ? error.message : 'Parse error'}`);
      }
    });

    return { surfaces: Array.from(surfaceMap.values()), warnings };
  }

  /**
   * Parse rates from CSV data
   */
  private parseRatesData(data: Record<string, any>[], headers: string[], fileName: string): {
    curves: Array<{
      currency: string;
      asOf: Date;
      points: Array<{
        tenor: string;
        rate: number;
      }>;
    }>;
    warnings: string[];
  } {
    const warnings: string[] = [];
    const curveMap = new Map<string, any>();

    // Auto-detect rate columns
    const columnMapping = this.detectRateColumns(headers);
    
    if (!columnMapping.currency || !columnMapping.tenor || !columnMapping.rate) {
      warnings.push(`Could not detect required rate columns in ${fileName}`);
      return { curves: [], warnings };
    }

    data.forEach((row, index) => {
      try {
        const currency = String(row[columnMapping.currency] || '').trim().toUpperCase();
        const tenor = String(row[columnMapping.tenor] || '').trim();
        const rate = Number(row[columnMapping.rate]);
        
        if (!currency || !tenor || isNaN(rate)) {
          warnings.push(`Row ${index + 2}: Invalid rate data`);
          return;
        }

        if (!curveMap.has(currency)) {
          curveMap.set(currency, {
            currency,
            asOf: new Date(),
            points: []
          });
        }

        curveMap.get(currency).points.push({
          tenor,
          rate
        });
      } catch (error) {
        warnings.push(`Row ${index + 2}: ${error instanceof Error ? error.message : 'Parse error'}`);
      }
    });

    return { curves: Array.from(curveMap.values()), warnings };
  }

  /**
   * Detect quote columns
   */
  private detectQuoteColumns(headers: string[]): Record<string, string> {
    const lowerHeaders = headers.map(h => h.toLowerCase());
    const mapping: Record<string, string> = {};

    // Find ticker column
    const tickerPatterns = ['ticker', 'symbol', 'instrument', 'asset'];
    for (const pattern of tickerPatterns) {
      const index = lowerHeaders.findIndex(h => h.includes(pattern));
      if (index >= 0) {
        mapping.ticker = headers[index];
        break;
      }
    }

    // Find spot column
    const spotPatterns = ['spot', 'price', 'last', 'close'];
    for (const pattern of spotPatterns) {
      const index = lowerHeaders.findIndex(h => h.includes(pattern) && !h.includes('strike'));
      if (index >= 0) {
        mapping.spot = headers[index];
        break;
      }
    }

    // Find bid/ask columns
    const bidIndex = lowerHeaders.findIndex(h => h.includes('bid'));
    if (bidIndex >= 0) mapping.bid = headers[bidIndex];
    
    const askIndex = lowerHeaders.findIndex(h => h.includes('ask'));
    if (askIndex >= 0) mapping.ask = headers[askIndex];

    return mapping;
  }

  /**
   * Detect vol surface columns
   */
  private detectVolSurfaceColumns(headers: string[]): Record<string, string> {
    const lowerHeaders = headers.map(h => h.toLowerCase());
    const mapping: Record<string, string> = {};

    // Ticker
    const tickerIndex = lowerHeaders.findIndex(h => h.includes('ticker') || h.includes('symbol'));
    if (tickerIndex >= 0) mapping.ticker = headers[tickerIndex];

    // Tenor
    const tenorIndex = lowerHeaders.findIndex(h => h.includes('tenor') || h.includes('maturity') || h.includes('expiry'));
    if (tenorIndex >= 0) mapping.tenor = headers[tenorIndex];

    // Volatility
    const volIndex = lowerHeaders.findIndex(h => h.includes('vol') || h.includes('iv') || h.includes('implied'));
    if (volIndex >= 0) mapping.vol = headers[volIndex];

    // Strike
    const strikeIndex = lowerHeaders.findIndex(h => h.includes('strike'));
    if (strikeIndex >= 0) mapping.strike = headers[strikeIndex];

    // Moneyness
    const moneynessIndex = lowerHeaders.findIndex(h => h.includes('moneyness') || h.includes('delta'));
    if (moneynessIndex >= 0) mapping.moneyness = headers[moneynessIndex];

    return mapping;
  }

  /**
   * Detect rate columns
   */
  private detectRateColumns(headers: string[]): Record<string, string> {
    const lowerHeaders = headers.map(h => h.toLowerCase());
    const mapping: Record<string, string> = {};

    // Currency
    const currencyIndex = lowerHeaders.findIndex(h => h.includes('currency') || h.includes('ccy') || h.includes('curr'));
    if (currencyIndex >= 0) mapping.currency = headers[currencyIndex];

    // Tenor
    const tenorIndex = lowerHeaders.findIndex(h => h.includes('tenor') || h.includes('maturity') || h.includes('term'));
    if (tenorIndex >= 0) mapping.tenor = headers[tenorIndex];

    // Rate
    const rateIndex = lowerHeaders.findIndex(h => h.includes('rate') || h.includes('yield') || h.includes('interest'));
    if (rateIndex >= 0) mapping.rate = headers[rateIndex];

    return mapping;
  }

  /**
   * Infer asset class and currency from ticker
   */
  private inferAssetDetails(ticker: string): { assetClass: any; currency: string } {
    const upperTicker = ticker.toUpperCase();
    
    // Simple heuristics for asset class detection
    let assetClass = 'EQUITY'; // Default
    
    if (upperTicker.includes('USD') || upperTicker.includes('EUR') || upperTicker.includes('GBP') || 
        upperTicker.includes('JPY') || upperTicker.includes('CHF') || upperTicker.includes('CAD') ||
        upperTicker.length === 6) {
      assetClass = 'FX';
    } else if (upperTicker.includes('GOLD') || upperTicker.includes('SILVER') || upperTicker.includes('OIL') ||
               upperTicker.includes('GAS') || upperTicker.includes('WHEAT') || upperTicker.includes('CORN')) {
      assetClass = 'COMMODITY';
    } else if (upperTicker.includes('BTC') || upperTicker.includes('ETH') || upperTicker.includes('CRYPTO')) {
      assetClass = 'CRYPTO';
    }

    // Simple currency detection
    let currency = 'USD'; // Default
    
    if (upperTicker.includes('EUR')) currency = 'EUR';
    else if (upperTicker.includes('GBP')) currency = 'GBP';
    else if (upperTicker.includes('JPY')) currency = 'JPY';
    else if (upperTicker.includes('CHF')) currency = 'CHF';
    else if (upperTicker.includes('CAD')) currency = 'CAD';

    return { assetClass, currency };
  }

  /**
   * Create empty market data structure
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
   * Merge market data
   */
  private mergeMarketData(market1: Market, market2: Market): Market {
    return {
      asOf: new Date(),
      spots: [...market1.spots, ...market2.spots],
      forwards: [...market1.forwards, ...market2.forwards],
      volSurfaces: [...market1.volSurfaces, ...market2.volSurfaces],
      rateCurves: [...market1.rateCurves, ...market2.rateCurves],
      dividendCurves: [...market1.dividendCurves, ...market2.dividendCurves],
      fxRates: [...market1.fxRates, ...market2.fxRates],
      correlations: [...market1.correlations, ...market2.correlations],
      calendars: [...market1.calendars, ...market2.calendars]
    };
  }

  /**
   * Export positions to CSV
   */
  exportPositionsToCSV(positions: Position[]): string {
    const headers = [
      'ID', 'Book', 'Trader', 'Underlying', 'ProductType', 'Quantity', 'Sign',
      'Strike', 'Maturity', 'Premium', 'PayoffParams', 'AsOf'
    ];

    const rows = positions.map(pos => [
      pos.id,
      pos.book,
      pos.trader,
      pos.underlying.ticker,
      pos.productType,
      pos.quantity,
      pos.sign,
      pos.strike || '',
      pos.maturity.toISOString().split('T')[0],
      pos.premium || '',
      pos.payoffParams ? JSON.stringify(pos.payoffParams) : '',
      pos.asOf.toISOString().split('T')[0]
    ]);

    return Papa.unparse([headers, ...rows]);
  }

  /**
   * Export market data to CSV
   */
  exportMarketToCSV(market: Market): { quotes: string; volSurface: string; rates: string } {
    // Export quotes
    const quotesHeaders = ['Ticker', 'Spot', 'Bid', 'Ask', 'Timestamp'];
    const quotesRows = market.spots.map(quote => [
      quote.ticker,
      quote.spot,
      quote.bid || '',
      quote.ask || '',
      quote.timestamp.toISOString()
    ]);
    const quotes = Papa.unparse([quotesHeaders, ...quotesRows]);

    // Export vol surface
    const volHeaders = ['Ticker', 'Tenor', 'Strike', 'Moneyness', 'ImpliedVol'];
    const volRows: any[] = [];
    market.volSurfaces.forEach(surface => {
      surface.points.forEach(point => {
        volRows.push([
          surface.ticker,
          point.tenor,
          point.strike || '',
          point.moneyness || '',
          point.impliedVol
        ]);
      });
    });
    const volSurface = Papa.unparse([volHeaders, ...volRows]);

    // Export rates
    const ratesHeaders = ['Currency', 'Tenor', 'Rate'];
    const ratesRows: any[] = [];
    market.rateCurves.forEach(curve => {
      curve.points.forEach(point => {
        ratesRows.push([
          curve.currency,
          point.tenor,
          point.rate
        ]);
      });
    });
    const rates = Papa.unparse([ratesHeaders, ...ratesRows]);

    return { quotes, volSurface, rates };
  }

  /**
   * Generate CSV template for positions
   */
  generatePositionTemplate(): string {
    const templateData = [
      {
        ID: 'POS001',
        Book: 'EQUITY_EXOTICS',
        Trader: 'JOHN_DOE',
        Underlying: 'SPY',
        ProductType: 'VANILLA_EU',
        Quantity: 1000,
        Sign: 'LONG',
        Strike: 450,
        Maturity: '2024-12-20',
        Premium: 15.50,
        PayoffParams: '',
        AsOf: new Date().toISOString().split('T')[0]
      },
      {
        ID: 'POS002',
        Book: 'EQUITY_EXOTICS',
        Trader: 'JANE_SMITH',
        Underlying: 'SPY',
        ProductType: 'BARRIER_UP_AND_OUT',
        Quantity: 500,
        Sign: 'LONG',
        Strike: 440,
        Maturity: '2024-12-20',
        Premium: 8.25,
        PayoffParams: '{"barriers":[{"level":480,"type":"UP_AND_OUT","rebate":0,"monitoring":"CONTINUOUS"}]}',
        AsOf: new Date().toISOString().split('T')[0]
      },
      {
        ID: 'POS003',
        Book: 'RATES_STRUCTURED',
        Trader: 'BOB_WILSON',
        Underlying: 'AAPL',
        ProductType: 'ASIAN_ARITH_PRICE',
        Quantity: 2000,
        Sign: 'SHORT',
        Strike: 180,
        Maturity: '2024-09-15',
        Premium: 12.75,
        PayoffParams: '{"averagingType":"ARITHMETIC","averagingWindows":[{"startDate":"2024-08-01","endDate":"2024-09-15","frequency":"DAILY"}]}',
        AsOf: new Date().toISOString().split('T')[0]
      }
    ];

    return Papa.unparse(templateData);
  }

  /**
   * Validate CSV structure and provide suggestions
   */
  validateCsvStructure(csvText: string): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
    columnSuggestions: Record<string, string[]>;
  } {
    const errors: string[] = [];
    const warnings: string[] = [];
    const columnSuggestions: Record<string, string[]> = {};

    try {
      const parseResult = Papa.parse(csvText, { header: true, preview: 5 });
      
      if (parseResult.errors.length > 0) {
        parseResult.errors.forEach(error => {
          errors.push(`Parse error: ${error.message}`);
        });
      }

      const headers = Object.keys(parseResult.data[0] || {});
      const columnDetection = this.detectPositionColumns(headers);
      
      // Check for missing required columns
      if (columnDetection.required.length > 0) {
        errors.push(`Missing required columns: ${columnDetection.required.join(', ')}`);
        
        // Provide suggestions for missing columns
        columnDetection.required.forEach(field => {
          if (columnDetection.suggestions[field]) {
            columnSuggestions[field] = columnDetection.suggestions[field];
          }
        });
      }

      // Check confidence levels
      Object.entries(columnDetection.confidence).forEach(([field, conf]) => {
        if (conf < 0.8) {
          warnings.push(`Low confidence (${(conf * 100).toFixed(0)}%) for column mapping: ${field}`);
        }
      });

      return {
        isValid: errors.length === 0,
        errors,
        warnings,
        columnSuggestions
      };
    } catch (error) {
      errors.push(`Failed to validate CSV: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return { isValid: false, errors, warnings, columnSuggestions };
    }
  }
}

