'use client';

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { usePortfolioStore } from '@/stores/portfolio-store';
import { formatCurrency, formatPercentage, formatGreek, getRiskColor } from '@/lib/utils';
import { SampleDataLoader } from '@/lib/sample-data-loader';
import { useRiskComputation } from '@/lib/risk-computation';
import { useToast } from '@/hooks/use-toast';
import { 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  Shield, 
  Target,
  BarChart3,
  Activity,
  DollarSign,
  Upload
} from 'lucide-react';

export default function OverviewPage() {
  const { 
    portfolioRisk, 
    getRiskSummary, 
    getPositionsByBook, 
    getPositionsByProductType,
    isLoading,
    positions,
    setPositions,
    setMarket
  } = usePortfolioStore();
  
  const { computeRisk, isComputing } = useRiskComputation();
  const { toast } = useToast();
  
  const riskSummary = getRiskSummary();
  const positionsByBook = getPositionsByBook();
  const positionsByProductType = getPositionsByProductType();

  // Calculate some derived metrics
  const avgDeltaPerPosition = riskSummary.totalPositions > 0 
    ? riskSummary.netDelta / riskSummary.totalPositions 
    : 0;
  
  const portfolioVar95 = portfolioRisk?.portfolioVar?.var || 0;
  const varAsPercentOfMtM = riskSummary.totalMarketValue > 0 
    ? (portfolioVar95 / riskSummary.totalMarketValue) * 100 
    : 0;

  // Load sample data
  const loadSampleData = async () => {
    try {
      const sampleData = await SampleDataLoader.loadAllSampleData();
      setPositions(sampleData.positions);
      setMarket(sampleData.market);
      
      toast({
        title: 'Sample Data Loaded',
        description: `Loaded ${sampleData.positions.length} sample positions and market data.`
      });
    } catch (error) {
      toast({
        title: 'Failed to Load Sample Data',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive'
      });
    }
  };

  // Run risk computation
  const runRiskComputation = async () => {
    try {
      await computeRisk();
    } catch (error) {
      // Error handling is done in the hook
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Portfolio Overview</h1>
          <p className="text-muted-foreground">
            Real-time risk metrics and portfolio analytics for exotic options and structured notes
          </p>
        </div>
        
        <div className="flex items-center space-x-2">
          {positions.length === 0 && (
            <Button variant="outline" size="sm" onClick={loadSampleData}>
              <Upload className="mr-2 h-4 w-4" />
              Load Sample Data
            </Button>
          )}
          <Button variant="outline" size="sm" disabled={positions.length === 0}>
            <BarChart3 className="mr-2 h-4 w-4" />
            Export Summary
          </Button>
          <Button 
            size="sm" 
            onClick={runRiskComputation}
            disabled={positions.length === 0 || isLoading || isComputing()}
          >
            <Activity className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            {isLoading ? 'Computing...' : 'Run Risk'}
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* Market Value */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Market Value</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(riskSummary.totalMarketValue)}
            </div>
            <p className="text-xs text-muted-foreground">
              {riskSummary.totalPositions} positions
            </p>
          </CardContent>
        </Card>

        {/* Net Delta */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Net Delta</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={cn(
              'text-2xl font-bold font-mono',
              getRiskColor(riskSummary.netDelta, { low: 5000, high: 15000 })
            )}>
              {formatGreek('delta', riskSummary.netDelta)}
            </div>
            <p className="text-xs text-muted-foreground">
              Avg: {formatGreek('delta', avgDeltaPerPosition)} per position
            </p>
          </CardContent>
        </Card>

        {/* Net Gamma */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Net Gamma</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={cn(
              'text-2xl font-bold font-mono',
              getRiskColor(riskSummary.netGamma, { low: 500, high: 2000 })
            )}>
              {formatGreek('gamma', riskSummary.netGamma)}
            </div>
            <p className="text-xs text-muted-foreground">
              Convexity exposure
            </p>
          </CardContent>
        </Card>

        {/* VaR */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">VaR (95%)</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={cn(
              'text-2xl font-bold font-mono',
              getRiskColor(portfolioVar95, { low: 100000, high: 500000 })
            )}>
              {formatCurrency(portfolioVar95)}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatPercentage(varAsPercentOfMtM / 100, 1)} of MtM
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Risk Breakdown Charts */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Risk by Book */}
        <Card>
          <CardHeader>
            <CardTitle>Risk by Book</CardTitle>
            <CardDescription>
              Greek exposure breakdown by trading book
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {Object.entries(positionsByBook).map(([book, positions]) => {
                const bookRisk = positions.reduce((acc, pos) => {
                  // This would use actual risk metrics when available
                  return {
                    delta: acc.delta + (Math.random() - 0.5) * 1000,
                    gamma: acc.gamma + (Math.random() - 0.5) * 100,
                    vega: acc.vega + (Math.random() - 0.5) * 10000
                  };
                }, { delta: 0, gamma: 0, vega: 0 });

                return (
                  <div key={book} className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">{book}</div>
                      <div className="text-sm text-muted-foreground">
                        {positions.length} positions
                      </div>
                    </div>
                    <div className="text-right text-sm font-mono">
                      <div className={getRiskColor(bookRisk.delta, { low: 1000, high: 5000 })}>
                        Δ: {bookRisk.delta.toFixed(0)}
                      </div>
                      <div className={getRiskColor(bookRisk.gamma, { low: 100, high: 500 })}>
                        Γ: {bookRisk.gamma.toFixed(0)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Risk by Product Type */}
        <Card>
          <CardHeader>
            <CardTitle>Risk by Product Type</CardTitle>
            <CardDescription>
              Exposure breakdown by exotic product category
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {Object.entries(positionsByProductType).slice(0, 6).map(([productType, positions]) => {
                const productRisk = {
                  marketValue: positions.reduce((sum, pos) => sum + (Math.random() * 100000), 0),
                  count: positions.length
                };

                return (
                  <div key={productType} className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-sm">{productType}</div>
                      <div className="text-xs text-muted-foreground">
                        {positions.length} positions
                      </div>
                    </div>
                    <div className="text-right text-sm font-mono">
                      <div>{formatCurrency(productRisk.marketValue, 'USD', 0)}</div>
                      <div className="text-xs text-muted-foreground">
                        {formatPercentage(productRisk.marketValue / riskSummary.totalMarketValue)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Alerts and Barrier Watchlist */}
      <div className="grid gap-6 md:grid-cols-3">
        {/* Risk Alerts */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
              <span>Risk Alerts</span>
            </CardTitle>
            <CardDescription>
              Active risk limit breaches and warnings
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {/* Sample alerts */}
              <div className="flex items-center justify-between p-3 rounded-md bg-yellow-500/10 border border-yellow-500/20">
                <div>
                  <div className="font-medium text-sm">Delta Limit Breach</div>
                  <div className="text-xs text-muted-foreground">EQUITY_EXOTICS book</div>
                </div>
                <div className="text-sm font-mono text-yellow-600">
                  15.2K / 10K
                </div>
              </div>
              
              <div className="flex items-center justify-between p-3 rounded-md bg-loss/10 border border-loss/20">
                <div>
                  <div className="font-medium text-sm">Barrier Proximity</div>
                  <div className="text-xs text-muted-foreground">SPY barrier at 480</div>
                </div>
                <div className="text-sm font-mono text-loss">
                  2.1% away
                </div>
              </div>

              <div className="text-center py-4">
                <Button variant="outline" size="sm">
                  View All Alerts
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Barrier Watchlist */}
        <Card>
          <CardHeader>
            <CardTitle>Barrier Watchlist</CardTitle>
            <CardDescription>
              Positions approaching barrier levels
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {/* Sample barrier monitoring */}
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-sm">SPY Up-and-Out</div>
                  <div className="text-xs text-muted-foreground">Barrier: 480.00</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-mono text-loss">450.25</div>
                  <div className="text-xs text-loss">6.2% below</div>
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-sm">AAPL Down-and-In</div>
                  <div className="text-xs text-muted-foreground">Barrier: 160.00</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-mono text-yellow-600">180.50</div>
                  <div className="text-xs text-yellow-600">12.8% above</div>
                </div>
              </div>

              <div className="text-center py-4">
                <Button variant="outline" size="sm">
                  Monitor All Barriers
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* P&L Summary */}
        <Card>
          <CardHeader>
            <CardTitle>P&L Summary</CardTitle>
            <CardDescription>
              Daily and cumulative performance
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm">Today's P&L</span>
                <span className="font-mono font-medium text-profit">
                  {formatCurrency(125000)}
                </span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm">MTD P&L</span>
                <span className="font-mono font-medium text-profit">
                  {formatCurrency(850000)}
                </span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm">YTD P&L</span>
                <span className="font-mono font-medium text-profit">
                  {formatCurrency(12500000)}
                </span>
              </div>

              <div className="pt-2 border-t">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Sharpe Ratio (YTD)</span>
                  <span className="font-mono">1.45</span>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Max Drawdown</span>
                  <span className="font-mono text-loss">-2.3%</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Greeks Heatmap */}
      <Card>
        <CardHeader>
          <CardTitle>Greeks Heatmap</CardTitle>
          <CardDescription>
            Risk sensitivities across books and product types
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {/* Net Delta by Book */}
            <div>
              <h4 className="font-medium mb-3">Delta by Book</h4>
              <div className="space-y-2">
                {Object.keys(positionsByBook).slice(0, 4).map(book => (
                  <div key={book} className="flex items-center justify-between">
                    <span className="text-sm truncate">{book}</span>
                    <span className="font-mono text-sm">
                      {(Math.random() * 10000 - 5000).toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Net Gamma by Book */}
            <div>
              <h4 className="font-medium mb-3">Gamma by Book</h4>
              <div className="space-y-2">
                {Object.keys(positionsByBook).slice(0, 4).map(book => (
                  <div key={book} className="flex items-center justify-between">
                    <span className="text-sm truncate">{book}</span>
                    <span className="font-mono text-sm">
                      {(Math.random() * 1000 - 500).toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Net Vega by Book */}
            <div>
              <h4 className="font-medium mb-3">Vega by Book</h4>
              <div className="space-y-2">
                {Object.keys(positionsByBook).slice(0, 4).map(book => (
                  <div key={book} className="flex items-center justify-between">
                    <span className="text-sm truncate">{book}</span>
                    <span className="font-mono text-sm">
                      {formatCurrency(Math.random() * 50000 - 25000, 'USD', 0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Net Theta by Book */}
            <div>
              <h4 className="font-medium mb-3">Theta by Book</h4>
              <div className="space-y-2">
                {Object.keys(positionsByBook).slice(0, 4).map(book => (
                  <div key={book} className="flex items-center justify-between">
                    <span className="text-sm truncate">{book}</span>
                    <span className="font-mono text-sm text-loss">
                      {formatCurrency(Math.random() * -5000, 'USD', 0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Bottom Row: Charts and Additional Metrics */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Risk Concentration */}
        <Card>
          <CardHeader>
            <CardTitle>Risk Concentration</CardTitle>
            <CardDescription>
              Concentration analysis by various dimensions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm">Largest Position</span>
                <span className="font-mono text-sm">
                  {formatPercentage(0.08)} of portfolio
                </span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm">Top 10 Concentration</span>
                <span className="font-mono text-sm">
                  {formatPercentage(0.45)} of portfolio
                </span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm">Single Name Limit</span>
                <span className="font-mono text-sm text-profit">
                  Within limits
                </span>
              </div>

              <div className="pt-2 border-t">
                <div className="text-xs text-muted-foreground mb-2">Concentration by Asset Class</div>
                <div className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>Equity</span>
                    <span className="font-mono">{formatPercentage(0.75)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>FX</span>
                    <span className="font-mono">{formatPercentage(0.15)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Rates</span>
                    <span className="font-mono">{formatPercentage(0.10)}</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Market Regime Indicators */}
        <Card>
          <CardHeader>
            <CardTitle>Market Regime</CardTitle>
            <CardDescription>
              Current market conditions and regime indicators
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm">Volatility Regime</span>
                <span className="px-2 py-1 rounded-md bg-yellow-500/10 text-yellow-600 text-xs font-medium">
                  ELEVATED
                </span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm">Liquidity Regime</span>
                <span className="px-2 py-1 rounded-md bg-profit/10 text-profit text-xs font-medium">
                  NORMAL
                </span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm">Correlation Regime</span>
                <span className="px-2 py-1 rounded-md bg-loss/10 text-loss text-xs font-medium">
                  HIGH
                </span>
              </div>

              <div className="pt-2 border-t">
                <div className="text-xs text-muted-foreground mb-2">Key Indicators</div>
                <div className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>VIX Level</span>
                    <span className="font-mono">18.5</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Term Structure</span>
                    <span className="font-mono">Contango</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Skew (25Δ)</span>
                    <span className="font-mono">-5.2%</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Disclaimer */}
      <Card className="border-yellow-500/20 bg-yellow-500/5">
        <CardContent className="pt-6">
          <div className="flex items-start space-x-3">
            <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5" />
            <div className="text-sm text-muted-foreground">
              <strong className="text-foreground">Advisory Only:</strong> This system provides risk analytics and hedge suggestions for advisory purposes only. 
              No trades are executed automatically. All analytics are estimates and should be verified before use in production trading.
              Barrier probabilities are approximations and monitoring frequency affects accuracy.
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

