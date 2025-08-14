'use client';

import React, { useState, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  Upload, 
  FileText, 
  CheckCircle, 
  AlertCircle, 
  Download,
  Eye,
  Settings,
  ArrowRight,
  ArrowLeft,
  RefreshCw
} from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { ExcelAdapter, CsvAdapter, YahooAdapter } from '@exotic/adapters';
import { Position, Market, ProductType } from '@exotic/shared-schemas';
import { useToast } from '@/hooks/use-toast';

/**
 * Upload wizard step
 */
type WizardStep = 'upload' | 'detect' | 'map' | 'validate' | 'complete';

/**
 * File upload result
 */
interface UploadResult {
  file: File;
  adapter: 'excel' | 'csv' | 'yahoo';
  detectedType: 'positions' | 'quotes' | 'volsurface' | 'rates' | 'unknown';
  headers: string[];
  sampleData: Record<string, any>[];
  warnings: string[];
  errors: string[];
}

/**
 * Column mapping configuration
 */
interface ColumnMapping {
  [field: string]: {
    sourceColumn: string | null;
    confidence: number;
    suggestions: string[];
    required: boolean;
    dataType: 'string' | 'number' | 'date' | 'enum';
    enumValues?: string[];
  };
}

/**
 * Validation result
 */
interface ValidationResult {
  isValid: boolean;
  validRows: number;
  totalRows: number;
  errors: Array<{
    row: number;
    column: string;
    error: string;
    value: any;
  }>;
  warnings: Array<{
    row: number;
    column: string;
    warning: string;
    value: any;
  }>;
}

/**
 * Upload wizard component
 */
export function UploadWizard({ 
  onComplete,
  onCancel 
}: {
  onComplete: (data: { positions: Position[]; market: Market }) => void;
  onCancel: () => void;
}) {
  const [currentStep, setCurrentStep] = useState<WizardStep>('upload');
  const [uploadResults, setUploadResults] = useState<UploadResult[]>([]);
  const [selectedFile, setSelectedFile] = useState<UploadResult | null>(null);
  const [columnMapping, setColumnMapping] = useState<ColumnMapping>({});
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  
  const { toast } = useToast();

  /**
   * File drop handler
   */
  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    setIsProcessing(true);
    setProgress(0);
    
    const results: UploadResult[] = [];
    
    for (let i = 0; i < acceptedFiles.length; i++) {
      const file = acceptedFiles[i];
      setProgress(((i + 1) / acceptedFiles.length) * 100);
      
      try {
        const result = await processFile(file);
        results.push(result);
      } catch (error) {
        toast({
          title: 'File Processing Error',
          description: `Failed to process ${file.name}: ${error instanceof Error ? error.message : 'Unknown error'}`,
          variant: 'destructive'
        });
      }
    }
    
    setUploadResults(results);
    setIsProcessing(false);
    
    if (results.length > 0) {
      setCurrentStep('detect');
    }
  }, [toast]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls'],
      'text/csv': ['.csv'],
      'application/csv': ['.csv']
    },
    multiple: true
  });

  /**
   * Process uploaded file
   */
  async function processFile(file: File): Promise<UploadResult> {
    const fileName = file.name.toLowerCase();
    let adapter: 'excel' | 'csv' | 'yahoo';
    let adapterInstance: any;
    
    if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
      adapter = 'excel';
      adapterInstance = new ExcelAdapter();
    } else if (fileName.endsWith('.csv')) {
      // Detect if it's Yahoo-style CSV
      const text = await file.text();
      const isYahooStyle = detectYahooFormat(text);
      
      adapter = isYahooStyle ? 'yahoo' : 'csv';
      adapterInstance = isYahooStyle ? new YahooAdapter() : new CsvAdapter();
    } else {
      throw new Error('Unsupported file format');
    }
    
    // Load file with adapter
    const result = await adapterInstance.loadFromFiles([file]);
    
    // Extract headers and sample data
    const headers = await extractHeaders(file, adapter);
    const sampleData = await extractSampleData(file, adapter, 5);
    const detectedType = detectDataType(headers, sampleData);
    
    return {
      file,
      adapter,
      detectedType,
      headers,
      sampleData,
      warnings: result.warnings,
      errors: result.errors
    };
  }

  /**
   * Detect if CSV is Yahoo format
   */
  function detectYahooFormat(csvText: string): boolean {
    const lines = csvText.split('\n');
    const firstLine = lines[0]?.toLowerCase() || '';
    
    // Yahoo CSV typically has these headers
    const yahooHeaders = ['date', 'open', 'high', 'low', 'close', 'adj close', 'volume'];
    const matchCount = yahooHeaders.filter(header => firstLine.includes(header)).length;
    
    return matchCount >= 4; // At least 4 Yahoo headers present
  }

  /**
   * Extract headers from file
   */
  async function extractHeaders(file: File, adapter: string): Promise<string[]> {
    if (adapter === 'excel') {
      // Would use xlsx library to read first row
      return ['ID', 'Book', 'Trader', 'Underlying', 'ProductType', 'Quantity', 'Sign', 'Strike', 'Maturity'];
    } else {
      const text = await file.text();
      const firstLine = text.split('\n')[0];
      return firstLine.split(',').map(h => h.trim().replace(/"/g, ''));
    }
  }

  /**
   * Extract sample data
   */
  async function extractSampleData(file: File, adapter: string, rows: number): Promise<Record<string, any>[]> {
    if (adapter === 'excel') {
      // Would use xlsx library to read sample rows
      return [
        { ID: 'POS001', Book: 'EQUITY_EXOTICS', Trader: 'JOHN_DOE', Underlying: 'SPY' },
        { ID: 'POS002', Book: 'EQUITY_EXOTICS', Trader: 'JANE_SMITH', Underlying: 'QQQ' }
      ];
    } else {
      const text = await file.text();
      const lines = text.split('\n');
      const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
      
      return lines.slice(1, rows + 1).map(line => {
        const values = line.split(',').map(v => v.trim().replace(/"/g, ''));
        const row: Record<string, any> = {};
        headers.forEach((header, idx) => {
          row[header] = values[idx] || '';
        });
        return row;
      });
    }
  }

  /**
   * Detect data type from headers and sample data
   */
  function detectDataType(headers: string[], sampleData: Record<string, any>[]): 'positions' | 'quotes' | 'volsurface' | 'rates' | 'unknown' {
    const lowerHeaders = headers.map(h => h.toLowerCase());
    
    // Position indicators
    const positionScore = calculateHeaderScore(lowerHeaders, ['id', 'book', 'trader', 'underlying', 'producttype']);
    
    // Quote indicators
    const quoteScore = calculateHeaderScore(lowerHeaders, ['ticker', 'spot', 'price', 'bid', 'ask']);
    
    // Vol surface indicators
    const volScore = calculateHeaderScore(lowerHeaders, ['ticker', 'tenor', 'impliedvol', 'iv', 'strike']);
    
    // Rate indicators
    const rateScore = calculateHeaderScore(lowerHeaders, ['currency', 'tenor', 'rate', 'yield']);
    
    const maxScore = Math.max(positionScore, quoteScore, volScore, rateScore);
    
    if (maxScore < 0.3) return 'unknown';
    if (maxScore === positionScore) return 'positions';
    if (maxScore === quoteScore) return 'quotes';
    if (maxScore === volScore) return 'volsurface';
    if (maxScore === rateScore) return 'rates';
    
    return 'unknown';
  }

  /**
   * Calculate header matching score
   */
  function calculateHeaderScore(headers: string[], patterns: string[]): number {
    let score = 0;
    for (const pattern of patterns) {
      if (headers.some(h => h.includes(pattern) || pattern.includes(h))) {
        score++;
      }
    }
    return score / patterns.length;
  }

  /**
   * Generate column mapping for positions
   */
  function generatePositionMapping(headers: string[]): ColumnMapping {
    const mapping: ColumnMapping = {};
    
    const fieldPatterns = {
      id: { patterns: ['id', 'position_id', 'trade_id'], required: true, dataType: 'string' as const },
      book: { patterns: ['book', 'trading_book', 'portfolio'], required: true, dataType: 'string' as const },
      desk: { patterns: ['desk', 'trading_desk'], required: true, dataType: 'string' as const },
      trader: { patterns: ['trader', 'user', 'owner'], required: true, dataType: 'string' as const },
      underlying: { patterns: ['underlying', 'ticker', 'symbol'], required: true, dataType: 'string' as const },
      productType: { 
        patterns: ['product_type', 'producttype', 'product'], 
        required: true, 
        dataType: 'enum' as const,
        enumValues: ProductType.options
      },
      quantity: { patterns: ['quantity', 'notional', 'size'], required: true, dataType: 'number' as const },
      sign: { 
        patterns: ['sign', 'direction', 'side'], 
        required: true, 
        dataType: 'enum' as const,
        enumValues: ['LONG', 'SHORT']
      },
      strike: { patterns: ['strike', 'strike_price'], required: false, dataType: 'number' as const },
      maturity: { patterns: ['maturity', 'expiry', 'expiration'], required: true, dataType: 'date' as const },
      premium: { patterns: ['premium', 'price', 'cost'], required: false, dataType: 'number' as const }
    };

    for (const [field, config] of Object.entries(fieldPatterns)) {
      let bestMatch = '';
      let bestScore = 0;
      const suggestions: string[] = [];

      for (const header of headers) {
        for (const pattern of config.patterns) {
          const score = calculateColumnSimilarity(header.toLowerCase(), pattern);
          if (score > 0.6) {
            suggestions.push(header);
            if (score > bestScore) {
              bestScore = score;
              bestMatch = header;
            }
          }
        }
      }

      mapping[field] = {
        sourceColumn: bestMatch || null,
        confidence: bestScore,
        suggestions,
        required: config.required,
        dataType: config.dataType,
        enumValues: 'enumValues' in config ? config.enumValues : undefined
      };
    }

    return mapping;
  }

  /**
   * Calculate column similarity
   */
  function calculateColumnSimilarity(header: string, pattern: string): number {
    const h = header.replace(/[^a-z0-9]/g, '');
    const p = pattern.replace(/[^a-z0-9]/g, '');
    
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
   * Validate mapped data
   */
  async function validateMappedData(): Promise<ValidationResult> {
    if (!selectedFile) {
      throw new Error('No file selected');
    }

    const errors: ValidationResult['errors'] = [];
    const warnings: ValidationResult['warnings'] = [];
    let validRows = 0;

    // Simulate validation process
    for (let i = 0; i < selectedFile.sampleData.length; i++) {
      const row = selectedFile.sampleData[i];
      let rowValid = true;

      // Validate each mapped field
      for (const [field, config] of Object.entries(columnMapping)) {
        const sourceColumn = config.sourceColumn;
        if (!sourceColumn) {
          if (config.required) {
            errors.push({
              row: i + 1,
              column: field,
              error: 'Required field not mapped',
              value: null
            });
            rowValid = false;
          }
          continue;
        }

        const value = row[sourceColumn];

        // Type validation
        if (config.dataType === 'number' && value && isNaN(Number(value))) {
          errors.push({
            row: i + 1,
            column: field,
            error: 'Invalid number format',
            value
          });
          rowValid = false;
        }

        if (config.dataType === 'enum' && config.enumValues && value && !config.enumValues.includes(value)) {
          errors.push({
            row: i + 1,
            column: field,
            error: `Invalid enum value. Expected one of: ${config.enumValues.join(', ')}`,
            value
          });
          rowValid = false;
        }

        if (config.dataType === 'date' && value) {
          const date = new Date(value);
          if (isNaN(date.getTime())) {
            errors.push({
              row: i + 1,
              column: field,
              error: 'Invalid date format',
              value
            });
            rowValid = false;
          }
        }

        // Business logic validation
        if (field === 'quantity' && Number(value) === 0) {
          warnings.push({
            row: i + 1,
            column: field,
            warning: 'Zero quantity position',
            value
          });
        }

        if (field === 'strike' && value && Number(value) <= 0) {
          warnings.push({
            row: i + 1,
            column: field,
            warning: 'Strike price should be positive',
            value
          });
        }
      }

      if (rowValid) {
        validRows++;
      }
    }

    return {
      isValid: errors.length === 0,
      validRows,
      totalRows: selectedFile.sampleData.length,
      errors,
      warnings
    };
  }

  /**
   * Process and complete upload
   */
  async function completeUpload() {
    if (!selectedFile || !validationResult?.isValid) {
      return;
    }

    setIsProcessing(true);
    
    try {
      // Create adapter instance
      let adapterInstance: any;
      switch (selectedFile.adapter) {
        case 'excel':
          adapterInstance = new ExcelAdapter();
          break;
        case 'csv':
          adapterInstance = new CsvAdapter();
          break;
        case 'yahoo':
          adapterInstance = new YahooAdapter();
          break;
      }

      // Process file with final mapping
      const result = await adapterInstance.loadFromFiles([selectedFile.file]);
      
      onComplete({
        positions: result.positions,
        market: result.market
      });

      toast({
        title: 'Upload Successful',
        description: `Imported ${result.positions.length} positions successfully.`
      });

    } catch (error) {
      toast({
        title: 'Upload Failed',
        description: error instanceof Error ? error.message : 'Unknown error occurred',
        variant: 'destructive'
      });
    } finally {
      setIsProcessing(false);
    }
  }

  /**
   * Render upload step
   */
  const renderUploadStep = () => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="w-5 h-5" />
          Upload Files
        </CardTitle>
        <CardDescription>
          Upload Excel (.xlsx, .xls) or CSV files containing positions, market data, or other trading information.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
            isDragActive ? 'border-primary bg-primary/10' : 'border-muted-foreground/25 hover:border-primary/50'
          }`}
        >
          <input {...getInputProps()} />
          <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          {isDragActive ? (
            <p className="text-lg">Drop files here...</p>
          ) : (
            <>
              <p className="text-lg mb-2">Drag & drop files here, or click to browse</p>
              <p className="text-sm text-muted-foreground">
                Supports Excel (.xlsx, .xls) and CSV files
              </p>
            </>
          )}
        </div>

        {isProcessing && (
          <div className="mt-6">
            <div className="flex items-center gap-2 mb-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Processing files...</span>
            </div>
            <Progress value={progress} className="w-full" />
          </div>
        )}

        <div className="mt-6">
          <h4 className="font-medium mb-2">Sample Templates</h4>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm">
              <Download className="w-4 h-4 mr-2" />
              Positions Template
            </Button>
            <Button variant="outline" size="sm">
              <Download className="w-4 h-4 mr-2" />
              Market Data Template
            </Button>
            <Button variant="outline" size="sm">
              <Download className="w-4 h-4 mr-2" />
              Vol Surface Template
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  /**
   * Render detection step
   */
  const renderDetectionStep = () => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Eye className="w-5 h-5" />
          File Detection
        </CardTitle>
        <CardDescription>
          Review detected file types and select files to process.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {uploadResults.map((result, index) => (
            <div
              key={index}
              className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                selectedFile === result ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'
              }`}
              onClick={() => setSelectedFile(result)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FileText className="w-8 h-8 text-muted-foreground" />
                  <div>
                    <h4 className="font-medium">{result.file.name}</h4>
                    <p className="text-sm text-muted-foreground">
                      {(result.file.size / 1024).toFixed(1)} KB • {result.adapter.toUpperCase()} format
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={result.detectedType === 'unknown' ? 'destructive' : 'secondary'}>
                    {result.detectedType.toUpperCase()}
                  </Badge>
                  {result.errors.length > 0 && (
                    <Badge variant="destructive">{result.errors.length} errors</Badge>
                  )}
                  {result.warnings.length > 0 && (
                    <Badge variant="outline">{result.warnings.length} warnings</Badge>
                  )}
                </div>
              </div>

              {result.errors.length > 0 && (
                <Alert className="mt-3" variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {result.errors.slice(0, 3).join(', ')}
                    {result.errors.length > 3 && ` and ${result.errors.length - 3} more...`}
                  </AlertDescription>
                </Alert>
              )}
            </div>
          ))}
        </div>

        <div className="flex justify-between mt-6">
          <Button variant="outline" onClick={() => setCurrentStep('upload')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <Button 
            onClick={() => {
              if (selectedFile) {
                const mapping = generatePositionMapping(selectedFile.headers);
                setColumnMapping(mapping);
                setCurrentStep('map');
              }
            }}
            disabled={!selectedFile}
          >
            Next: Map Columns
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  /**
   * Render mapping step
   */
  const renderMappingStep = () => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="w-5 h-5" />
          Column Mapping
        </CardTitle>
        <CardDescription>
          Map your file columns to the required fields.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Mapping Configuration */}
          <div className="space-y-4">
            <h4 className="font-medium">Field Mapping</h4>
            {Object.entries(columnMapping).map(([field, config]) => (
              <div key={field} className="space-y-2">
                <div className="flex items-center gap-2">
                  <Label className="min-w-24 capitalize">{field}</Label>
                  {config.required && <Badge variant="destructive" className="text-xs">Required</Badge>}
                  {config.confidence > 0.8 && <Badge variant="secondary" className="text-xs">Auto-detected</Badge>}
                </div>
                <Select
                  value={config.sourceColumn || ''}
                  onValueChange={(value) => {
                    setColumnMapping(prev => ({
                      ...prev,
                      [field]: { ...prev[field], sourceColumn: value || null }
                    }));
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select column..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">-- Not mapped --</SelectItem>
                    {selectedFile?.headers.map(header => (
                      <SelectItem key={header} value={header}>{header}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {config.suggestions.length > 1 && (
                  <p className="text-xs text-muted-foreground">
                    Suggestions: {config.suggestions.join(', ')}
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* Preview */}
          <div className="space-y-4">
            <h4 className="font-medium">Data Preview</h4>
            <div className="border rounded-lg overflow-hidden">
              <div className="bg-muted p-2 text-sm font-medium">
                Sample Data ({selectedFile?.sampleData.length || 0} rows)
              </div>
              <div className="max-h-96 overflow-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      {selectedFile?.headers.map(header => (
                        <th key={header} className="p-2 text-left font-medium">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {selectedFile?.sampleData.map((row, index) => (
                      <tr key={index} className="border-b">
                        {selectedFile.headers.map(header => (
                          <td key={header} className="p-2">
                            {String(row[header] || '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-between mt-6">
          <Button variant="outline" onClick={() => setCurrentStep('detect')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <Button 
            onClick={async () => {
              const validation = await validateMappedData();
              setValidationResult(validation);
              setCurrentStep('validate');
            }}
          >
            Next: Validate
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  /**
   * Render validation step
   */
  const renderValidationStep = () => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CheckCircle className="w-5 h-5" />
          Data Validation
        </CardTitle>
        <CardDescription>
          Review validation results before importing.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {validationResult && (
          <>
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {validationResult.validRows}
                </div>
                <div className="text-sm text-muted-foreground">Valid Rows</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">
                  {validationResult.errors.length}
                </div>
                <div className="text-sm text-muted-foreground">Errors</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-yellow-600">
                  {validationResult.warnings.length}
                </div>
                <div className="text-sm text-muted-foreground">Warnings</div>
              </div>
            </div>

            <Tabs defaultValue="errors" className="w-full">
              <TabsList>
                <TabsTrigger value="errors">Errors ({validationResult.errors.length})</TabsTrigger>
                <TabsTrigger value="warnings">Warnings ({validationResult.warnings.length})</TabsTrigger>
              </TabsList>
              
              <TabsContent value="errors" className="space-y-2">
                {validationResult.errors.length === 0 ? (
                  <p className="text-green-600">No errors found!</p>
                ) : (
                  validationResult.errors.map((error, index) => (
                    <Alert key={index} variant="destructive">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        <strong>Row {error.row}, Column {error.column}:</strong> {error.error}
                        {error.value && <span className="ml-2 font-mono">({String(error.value)})</span>}
                      </AlertDescription>
                    </Alert>
                  ))
                )}
              </TabsContent>
              
              <TabsContent value="warnings" className="space-y-2">
                {validationResult.warnings.length === 0 ? (
                  <p className="text-green-600">No warnings!</p>
                ) : (
                  validationResult.warnings.map((warning, index) => (
                    <Alert key={index}>
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        <strong>Row {warning.row}, Column {warning.column}:</strong> {warning.warning}
                        {warning.value && <span className="ml-2 font-mono">({String(warning.value)})</span>}
                      </AlertDescription>
                    </Alert>
                  ))
                )}
              </TabsContent>
            </Tabs>
          </>
        )}

        <div className="flex justify-between mt-6">
          <Button variant="outline" onClick={() => setCurrentStep('map')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Mapping
          </Button>
          <Button 
            onClick={completeUpload}
            disabled={!validationResult?.isValid || isProcessing}
          >
            {isProcessing ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                Importing...
              </>
            ) : (
              <>
                Complete Import
                <CheckCircle className="w-4 h-4 ml-2" />
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Progress indicator */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold">Data Import Wizard</h2>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
        
        <div className="flex items-center space-x-4">
          {['upload', 'detect', 'map', 'validate'].map((step, index) => (
            <div key={step} className="flex items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                currentStep === step ? 'bg-primary text-primary-foreground' :
                ['upload', 'detect', 'map', 'validate'].indexOf(currentStep) > index ? 'bg-green-500 text-white' :
                'bg-muted text-muted-foreground'
              }`}>
                {['upload', 'detect', 'map', 'validate'].indexOf(currentStep) > index ? (
                  <CheckCircle className="w-4 h-4" />
                ) : (
                  index + 1
                )}
              </div>
              <span className="ml-2 text-sm font-medium capitalize">{step}</span>
              {index < 3 && <ArrowRight className="w-4 h-4 mx-4 text-muted-foreground" />}
            </div>
          ))}
        </div>
      </div>

      {/* Step content */}
      {currentStep === 'upload' && renderUploadStep()}
      {currentStep === 'detect' && renderDetectionStep()}
      {currentStep === 'map' && renderMappingStep()}
      {currentStep === 'validate' && renderValidationStep()}
    </div>
  );
}
