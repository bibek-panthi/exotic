import * as XLSX from 'xlsx';
import { Position, Market, ProductType, validatePosition } from '@exotic/shared-schemas';
import { IMarketAdapter, FileMapping, UploadResult, ColumnDetection, ValidationError } from './types';

/**
 * Excel adapter for parsing .xlsx files with mapping wizard support
 */
export class ExcelAdapter implements IMarketAdapter {
  name = 'Excel';
  description = 'Parse Excel (.xlsx) files with automatic column detection and mapping wizard';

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
        if (!file.name.toLowerCase().endsWith('.xlsx') && !file.name.toLowerCase().endsWith('.xls')) {
          warnings.push(`Skipping non-Excel file: ${file.name}`);
          continue;
        }

        const result = await this.parseExcelFile(file);
        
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
   * Parse individual Excel file
   */
  private async parseExcelFile(file: File): Promise<{
    positions: Position[];
    market?: Market;
    warnings: string[];
    errors: string[];
  }> {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    
    const warnings: string[] = [];
    const errors: string[] = [];
    let positions: Position[] = [];
    let market: Market | undefined;

    // Process each worksheet
    for (const sheetName of workbook.SheetNames) {
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];
      
      if (data.length < 2) {
        warnings.push(`Sheet '${sheetName}' has insufficient data`);
        continue;
      }

      // Detect sheet type and content
      const sheetType = this.detectSheetType(data, sheetName);
      
      try {
        switch (sheetType) {
          case 'POSITIONS':
            const positionResult = this.parsePositionsSheet(data, sheetName);
            positions = positions.concat(positionResult.positions);
            warnings.push(...positionResult.warnings);
            errors.push(...positionResult.errors);
            break;
            
          case 'QUOTES':
            const quotesResult = this.parseQuotesSheet(data, sheetName);
            if (!market) market = this.createEmptyMarket();
            market.spots = market.spots.concat(quotesResult.spots);
            warnings.push(...quotesResult.warnings);
            break;
            
          case 'VOL_SURFACE':
            const volResult = this.parseVolSurfaceSheet(data, sheetName);
            if (!market) market = this.createEmptyMarket();
            const transformedSurfaces = volResult.surfaces.map(surface => ({
              ...surface,
              interpolationMethod: 'CUBIC_SPLINE' as const,
              extrapolationMethod: 'FLAT' as const
            }));
            market.volSurfaces = market.volSurfaces.concat(transformedSurfaces);
            warnings.push(...volResult.warnings);
            break;
            
          case 'RATES':
            const ratesResult = this.parseRatesSheet(data, sheetName);
            if (!market) market = this.createEmptyMarket();
            const transformedCurves = ratesResult.curves.map(curve => ({
              ...curve,
              interpolationMethod: 'LINEAR' as const
            }));
            market.rateCurves = market.rateCurves.concat(transformedCurves);
            warnings.push(...ratesResult.warnings);
            break;
            
          default:
            warnings.push(`Unknown sheet type for '${sheetName}', skipping`);
        }
      } catch (error) {
        errors.push(`Error processing sheet '${sheetName}': ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return { positions, market, warnings, errors };
  }

  /**
   * Detect sheet type based on content and name
   */
  private detectSheetType(data: any[][], sheetName: string): string {
    const lowerName = sheetName.toLowerCase();
    const headers = data[0]?.map(h => String(h).toLowerCase()) || [];
    
    // Check sheet name patterns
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

    // Check header patterns
    const positionHeaders = ['id', 'book', 'trader', 'underlying', 'producttype', 'quantity', 'strike'];
    const quoteHeaders = ['ticker', 'spot', 'price', 'bid', 'ask'];
    const volHeaders = ['ticker', 'tenor', 'strike', 'moneyness', 'impliedvol', 'iv'];
    const rateHeaders = ['currency', 'tenor', 'rate', 'yield'];

    const hasPositionHeaders = positionHeaders.some(h => headers.includes(h));
    const hasQuoteHeaders = quoteHeaders.some(h => headers.includes(h));
    const hasVolHeaders = volHeaders.some(h => headers.includes(h));
    const hasRateHeaders = rateHeaders.some(h => headers.includes(h));

    if (hasPositionHeaders) return 'POSITIONS';
    if (hasQuoteHeaders) return 'QUOTES';
    if (hasVolHeaders) return 'VOL_SURFACE';
    if (hasRateHeaders) return 'RATES';

    return 'UNKNOWN';
  }

  /**
   * Parse positions sheet with automatic column detection
   */
  private parsePositionsSheet(data: any[][], sheetName: string): {
    positions: Position[];
    warnings: string[];
    errors: string[];
  } {
    const headers = data[0].map(h => String(h).toLowerCase().trim());
    const warnings: string[] = [];
    const errors: string[] = [];
    const positions: Position[] = [];

    // Auto-detect column mappings
    const columnMapping = this.detectPositionColumns(headers);
    
    if (columnMapping.required.length > 0) {
      errors.push(`Missing required columns in ${sheetName}: ${columnMapping.required.join(', ')}`);
      return { positions, warnings, errors };
    }

    // Process data rows
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      
      try {
        const position = this.parsePositionRow(row, headers, columnMapping.detected, i + 1);
        
        if (position) {
          const validation = validatePosition(position);
          if (validation.success) {
            positions.push(position);
          } else {
            errors.push(`Row ${i + 1}: ${validation.errors.join(', ')}`);
          }
        }
      } catch (error) {
        errors.push(`Row ${i + 1}: ${error instanceof Error ? error.message : 'Parse error'}`);
      }
    }

    return { positions, warnings, errors };
  }

  /**
   * Detect position columns automatically
   */
  private detectPositionColumns(headers: string[]): ColumnDetection {
    const detected: Record<string, string> = {};
    const confidence: Record<string, number> = {};
    const suggestions: Record<string, string[]> = {};
    
    // Column patterns for auto-detection
    const patterns = {
      id: ['id', 'position_id', 'trade_id', 'positionid', 'tradeid'],
      book: ['book', 'trading_book', 'tradingbook', 'portfolio'],
      trader: ['trader', 'user', 'owner', 'salesperson'],
      underlying: ['underlying', 'ticker', 'symbol', 'asset', 'instrument'],
      productType: ['product_type', 'producttype', 'product', 'type', 'instrument_type'],
      quantity: ['quantity', 'notional', 'size', 'amount', 'qty'],
      sign: ['sign', 'direction', 'side', 'long_short'],
      strike: ['strike', 'strike_price', 'strikeprice', 'k'],
      maturity: ['maturity', 'expiry', 'expiration', 'maturity_date', 'exp_date'],
      premium: ['premium', 'price', 'cost', 'value'],
      payoffParams: ['payoff_params', 'payoffparams', 'parameters', 'payoff_json', 'structure']
    };

    // Auto-detect columns
    for (const [field, possibleNames] of Object.entries(patterns)) {
      let bestMatch = '';
      let bestScore = 0;
      const candidates: string[] = [];

      for (const header of headers) {
        for (const pattern of possibleNames) {
          const score = this.calculateColumnSimilarity(header, pattern);
          if (score > 0.7) {
            candidates.push(header);
            if (score > bestScore) {
              bestScore = score;
              bestMatch = header;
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
   * Calculate column name similarity
   */
  private calculateColumnSimilarity(header: string, pattern: string): number {
    const h = header.toLowerCase().replace(/[^a-z0-9]/g, '');
    const p = pattern.toLowerCase().replace(/[^a-z0-9]/g, '');
    
    if (h === p) return 1.0;
    if (h.includes(p) || p.includes(h)) return 0.8;
    
    // Levenshtein distance approximation
    const maxLen = Math.max(h.length, p.length);
    if (maxLen === 0) return 0;
    
    let matches = 0;
    for (let i = 0; i < Math.min(h.length, p.length); i++) {
      if (h[i] === p[i]) matches++;
    }
    
    return matches / maxLen;
  }

  /**
   * Parse individual position row
   */
  private parsePositionRow(
    row: any[],
    headers: string[],
    columnMapping: Record<string, string>,
    rowNumber: number
  ): Position | null {
    const getValue = (field: string): any => {
      const column = columnMapping[field];
      if (!column) return undefined;
      
      const index = headers.indexOf(column);
      return index >= 0 ? row[index] : undefined;
    };

    // Extract basic fields
    const id = String(getValue('id') || `pos_${rowNumber}`);
    const book = String(getValue('book') || 'DEFAULT');
    const trader = String(getValue('trader') || 'UNKNOWN');
    const underlyingTicker = String(getValue('underlying') || '');
    const productTypeStr = String(getValue('productType') || '');
    const quantity = Number(getValue('quantity') || 0);
    const sign = String(getValue('sign') || 'LONG').toUpperCase() as 'LONG' | 'SHORT';
    const strike = getValue('strike') ? Number(getValue('strike')) : undefined;
    const maturityStr = getValue('maturity');
    const premium = getValue('premium') ? Number(getValue('premium')) : undefined;

    // Parse maturity date
    let maturity: Date;
    try {
      maturity = new Date(maturityStr);
      if (isNaN(maturity.getTime())) {
        throw new Error('Invalid maturity date');
      }
    } catch {
      throw new Error(`Invalid maturity date: ${maturityStr}`);
    }

    // Validate and parse product type
    const productTypeResult = ProductType.safeParse(productTypeStr);
    if (!productTypeResult.success) {
      throw new Error(`Invalid product type: ${productTypeStr}`);
    }

    // Parse payoff parameters if available
    let payoffParams;
    const payoffParamsStr = getValue('payoffParams');
    if (payoffParamsStr) {
      try {
        payoffParams = JSON.parse(String(payoffParamsStr));
      } catch {
        // Ignore JSON parse errors for payoff params
      }
    }

    // Create position object
    const position: Position = {
      id,
      book,
      desk: 'EXOTIC_DESK', // Default desk for Excel imports
      trader,
      asOf: new Date(),
      underlying: {
        ticker: underlyingTicker,
        assetClass: 'EQUITY', // Default - would be detected from ticker
        currency: 'USD' // Default - would be detected from ticker
      },
      productType: productTypeResult.data,
      quantity,
      sign,
      maturity,
      strike,
      premium,
      payoffParams
    };

    return position;
  }

  /**
   * Parse quotes sheet
   */
  private parseQuotesSheet(data: any[][], sheetName: string): {
    spots: Array<{ ticker: string; spot: number; bid?: number; ask?: number; timestamp: Date }>;
    warnings: string[];
  } {
    const headers = data[0].map(h => String(h).toLowerCase().trim());
    const warnings: string[] = [];
    const spots: any[] = [];

    // Auto-detect quote columns
    const tickerCol = headers.findIndex(h => h.includes('ticker') || h.includes('symbol'));
    const spotCol = headers.findIndex(h => h.includes('spot') || h.includes('price'));
    const bidCol = headers.findIndex(h => h.includes('bid'));
    const askCol = headers.findIndex(h => h.includes('ask'));

    if (tickerCol === -1 || spotCol === -1) {
      warnings.push(`Could not detect ticker and spot columns in ${sheetName}`);
      return { spots, warnings };
    }

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      
      try {
        const ticker = String(row[tickerCol] || '').trim();
        const spot = Number(row[spotCol]);
        
        if (!ticker || !spot || spot <= 0) {
          warnings.push(`Row ${i + 1}: Invalid ticker or spot price`);
          continue;
        }

        spots.push({
          ticker,
          spot,
          bid: bidCol >= 0 ? Number(row[bidCol]) : undefined,
          ask: askCol >= 0 ? Number(row[askCol]) : undefined,
          timestamp: new Date()
        });
      } catch (error) {
        warnings.push(`Row ${i + 1}: ${error instanceof Error ? error.message : 'Parse error'}`);
      }
    }

    return { spots, warnings };
  }

  /**
   * Parse volatility surface sheet
   */
  private parseVolSurfaceSheet(data: any[][], sheetName: string): {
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
    const headers = data[0].map(h => String(h).toLowerCase().trim());
    const warnings: string[] = [];
    const surfaceMap = new Map<string, any>();

    // Auto-detect vol surface columns
    const tickerCol = headers.findIndex(h => h.includes('ticker') || h.includes('symbol'));
    const tenorCol = headers.findIndex(h => h.includes('tenor') || h.includes('maturity'));
    const strikeCol = headers.findIndex(h => h.includes('strike'));
    const moneynessCol = headers.findIndex(h => h.includes('moneyness'));
    const volCol = headers.findIndex(h => h.includes('vol') || h.includes('iv'));

    if (tickerCol === -1 || tenorCol === -1 || volCol === -1) {
      warnings.push(`Could not detect required columns in vol surface sheet ${sheetName}`);
      return { surfaces: [], warnings };
    }

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      
      try {
        const ticker = String(row[tickerCol] || '').trim();
        const tenor = String(row[tenorCol] || '').trim();
        const impliedVol = Number(row[volCol]);
        
        if (!ticker || !tenor || !impliedVol || impliedVol <= 0) {
          warnings.push(`Row ${i + 1}: Invalid vol surface data`);
          continue;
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

        if (strikeCol >= 0 && row[strikeCol]) {
          point.strike = Number(row[strikeCol]);
        }
        if (moneynessCol >= 0 && row[moneynessCol]) {
          point.moneyness = Number(row[moneynessCol]);
        }

        surfaceMap.get(ticker).points.push(point);
      } catch (error) {
        warnings.push(`Row ${i + 1}: ${error instanceof Error ? error.message : 'Parse error'}`);
      }
    }

    return { surfaces: Array.from(surfaceMap.values()), warnings };
  }

  /**
   * Parse rates sheet
   */
  private parseRatesSheet(data: any[][], sheetName: string): {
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
    const headers = data[0].map(h => String(h).toLowerCase().trim());
    const warnings: string[] = [];
    const curveMap = new Map<string, any>();

    // Auto-detect rate columns
    const currencyCol = headers.findIndex(h => h.includes('currency') || h.includes('ccy'));
    const tenorCol = headers.findIndex(h => h.includes('tenor') || h.includes('maturity'));
    const rateCol = headers.findIndex(h => h.includes('rate') || h.includes('yield'));

    if (currencyCol === -1 || tenorCol === -1 || rateCol === -1) {
      warnings.push(`Could not detect required columns in rates sheet ${sheetName}`);
      return { curves: [], warnings };
    }

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      
      try {
        const currency = String(row[currencyCol] || '').trim().toUpperCase();
        const tenor = String(row[tenorCol] || '').trim();
        const rate = Number(row[rateCol]);
        
        if (!currency || !tenor || isNaN(rate)) {
          warnings.push(`Row ${i + 1}: Invalid rate data`);
          continue;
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
        warnings.push(`Row ${i + 1}: ${error instanceof Error ? error.message : 'Parse error'}`);
      }
    }

    return { curves: Array.from(curveMap.values()), warnings };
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
   * Merge two market data objects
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
   * Export positions to Excel format
   */
  async exportToExcel(positions: Position[], fileName: string = 'positions.xlsx'): Promise<Blob> {
    const workbook = XLSX.utils.book_new();
    
    // Convert positions to worksheet data
    const positionData = positions.map(pos => ({
      ID: pos.id,
      Book: pos.book,
      Trader: pos.trader,
      Underlying: pos.underlying.ticker,
      ProductType: pos.productType,
      Quantity: pos.quantity,
      Sign: pos.sign,
      Strike: pos.strike || '',
      Maturity: pos.maturity.toISOString().split('T')[0],
      Premium: pos.premium || '',
      PayoffParams: pos.payoffParams ? JSON.stringify(pos.payoffParams) : '',
      AsOf: pos.asOf.toISOString().split('T')[0]
    }));

    const worksheet = XLSX.utils.json_to_sheet(positionData);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Positions');

    // Generate Excel file
    const excelBuffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    return new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  /**
   * Generate Excel template for positions
   */
  generatePositionTemplate(): Blob {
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
      }
    ];

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(templateData);
    
    // Add column comments/descriptions
    const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
    worksheet['!comments'] = {};
    
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Positions_Template');
    
    const excelBuffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    return new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
}

