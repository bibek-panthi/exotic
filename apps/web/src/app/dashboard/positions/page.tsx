'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { usePortfolioStore } from '@/stores/portfolio-store';
import { formatCurrency, formatGreek, formatTimeToMaturity, getRiskColor } from '@/lib/utils';
import { UploadWizard } from '@/components/upload/upload-wizard';
import { Position, Market } from '@exotic/shared-schemas';
import { SampleDataLoader } from '@/lib/sample-data-loader';
import { useRiskComputation } from '@/lib/risk-computation';
import { useToast } from '@/hooks/use-toast';
import { 
  Plus, 
  Upload, 
  Filter, 
  Download,
  Search,
  Eye,
  Edit,
  Trash2,
  MoreHorizontal
} from 'lucide-react';

export default function PositionsPage() {
  const [showUploadWizard, setShowUploadWizard] = useState(false);
  const { 
    getFilteredPositions, 
    positionRisks, 
    selectedPositions,
    togglePositionSelection,
    selectAllPositions,
    clearSelection,
    isLoading,
    setPositions,
    updateMarketData,
    setMarket
  } = usePortfolioStore();
  
  const { computeRisk, isComputing } = useRiskComputation();
  const { toast } = useToast();

  const handleUploadComplete = (data: { positions: Position[]; market: Market }) => {
    setPositions(data.positions);
    updateMarketData(data.market);
    setShowUploadWizard(false);
  };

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

  if (showUploadWizard) {
    return (
      <UploadWizard
        onComplete={handleUploadComplete}
        onCancel={() => setShowUploadWizard(false)}
      />
    );
  }
  
  const positions = getFilteredPositions();
  const hasSelection = selectedPositions.length > 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Positions</h1>
          <p className="text-muted-foreground">
            Manage and analyze your exotic options and structured notes portfolio
          </p>
        </div>
        
        <div className="flex items-center space-x-2">
          {positions.length === 0 && (
            <Button variant="outline" size="sm" onClick={loadSampleData}>
              <Upload className="mr-2 h-4 w-4" />
              Load Sample Data
            </Button>
          )}
          <Button variant="outline" size="sm">
            <Filter className="mr-2 h-4 w-4" />
            Filters
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowUploadWizard(true)}>
            <Upload className="mr-2 h-4 w-4" />
            Import
          </Button>
          <Button size="sm">
            <Plus className="mr-2 h-4 w-4" />
            New Position
          </Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Positions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{positions.length}</div>
            <p className="text-xs text-muted-foreground">
              {hasSelection ? `${selectedPositions.length} selected` : 'All positions'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Market Value</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(positions.reduce((sum, pos) => {
                const risk = positionRisks[pos.id];
                return sum + (risk?.marketValue || 0);
              }, 0))}
            </div>
            <p className="text-xs text-muted-foreground">
              Mark-to-market
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Net Delta</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              {positions.reduce((sum, pos) => {
                const risk = positionRisks[pos.id];
                return sum + (risk?.primaryGreeks.delta || 0) * pos.quantity;
              }, 0).toFixed(0)}
            </div>
            <p className="text-xs text-muted-foreground">
              Directional exposure
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Net Vega</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              {formatCurrency(positions.reduce((sum, pos) => {
                const risk = positionRisks[pos.id];
                return sum + (risk?.primaryGreeks.vega || 0) * pos.quantity;
              }, 0), 'USD', 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              Volatility exposure
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Positions Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Positions</CardTitle>
              <CardDescription>
                Detailed view of all positions with live risk metrics
              </CardDescription>
            </div>
            
            <div className="flex items-center space-x-2">
              {hasSelection && (
                <>
                  <Button variant="outline" size="sm" onClick={clearSelection}>
                    Clear ({selectedPositions.length})
                  </Button>
                  <Button variant="outline" size="sm">
                    <Download className="mr-2 h-4 w-4" />
                    Export Selected
                  </Button>
                </>
              )}
              
              <Button variant="outline" size="sm" onClick={selectAllPositions}>
                Select All
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Search and Filters */}
          <div className="flex items-center space-x-4 mb-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search positions..."
                className="w-full rounded-md border border-input bg-background pl-10 pr-4 py-2 text-sm placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
              />
            </div>
          </div>

          {/* Table */}
          <div className="rounded-md border">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">
                      <input type="checkbox" className="rounded border-input" />
                    </th>
                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">ID</th>
                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Book</th>
                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Underlying</th>
                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Product Type</th>
                    <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">Quantity</th>
                    <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">Strike</th>
                    <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Maturity</th>
                    <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">Market Value</th>
                    <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">Delta</th>
                    <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">Gamma</th>
                    <th className="h-12 px-4 text-right align-middle font-medium text-muted-foreground">Vega</th>
                    <th className="h-12 px-4 text-center align-middle font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {positions.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="h-24 text-center">
                        <div className="flex flex-col items-center justify-center space-y-2">
                          <div className="text-muted-foreground">No positions found</div>
                          <Button variant="outline" size="sm" onClick={() => setShowUploadWizard(true)}>
                            <Upload className="mr-2 h-4 w-4" />
                            Import Positions
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    positions.map((position) => {
                      const risk = positionRisks[position.id];
                      const isSelected = selectedPositions.includes(position.id);
                      
                      return (
                        <tr 
                          key={position.id} 
                          className={`border-b transition-colors hover:bg-muted/50 ${
                            isSelected ? 'bg-accent/50' : ''
                          }`}
                        >
                          <td className="p-4">
                            <input 
                              type="checkbox" 
                              checked={isSelected}
                              onChange={() => togglePositionSelection(position.id)}
                              className="rounded border-input" 
                            />
                          </td>
                          <td className="p-4 font-mono text-sm">{position.id}</td>
                          <td className="p-4 text-sm">{position.book}</td>
                          <td className="p-4 font-mono text-sm font-medium">{position.underlying.ticker}</td>
                          <td className="p-4 text-sm">
                            <span className="px-2 py-1 rounded-md bg-muted text-xs font-medium">
                              {position.productType}
                            </span>
                          </td>
                          <td className="p-4 text-right font-mono text-sm">
                            <span className={position.sign === 'LONG' ? 'text-profit' : 'text-loss'}>
                              {position.sign === 'LONG' ? '+' : '-'}{Math.abs(position.quantity).toLocaleString()}
                            </span>
                          </td>
                          <td className="p-4 text-right font-mono text-sm">
                            {position.strike ? formatCurrency(position.strike) : '-'}
                          </td>
                          <td className="p-4 text-sm">
                            <span className={
                              new Date(position.maturity).getTime() - Date.now() < 30 * 24 * 60 * 60 * 1000 
                                ? 'text-yellow-600' 
                                : 'text-muted-foreground'
                            }>
                              {formatTimeToMaturity(new Date(position.maturity))}
                            </span>
                          </td>
                          <td className="p-4 text-right font-mono text-sm">
                            {risk ? formatCurrency(risk.marketValue) : '-'}
                          </td>
                          <td className="p-4 text-right font-mono text-sm">
                            {risk ? (
                              <span className={getRiskColor(risk.primaryGreeks.delta * position.quantity, { low: 100, high: 1000 })}>
                                {formatGreek('delta', risk.primaryGreeks.delta * position.quantity)}
                              </span>
                            ) : '-'}
                          </td>
                          <td className="p-4 text-right font-mono text-sm">
                            {risk ? (
                              <span className={getRiskColor(risk.primaryGreeks.gamma * position.quantity, { low: 10, high: 100 })}>
                                {formatGreek('gamma', risk.primaryGreeks.gamma * position.quantity)}
                              </span>
                            ) : '-'}
                          </td>
                          <td className="p-4 text-right font-mono text-sm">
                            {risk ? (
                              <span className={getRiskColor(risk.primaryGreeks.vega * position.quantity, { low: 1000, high: 10000 })}>
                                {formatGreek('vega', risk.primaryGreeks.vega * position.quantity)}
                              </span>
                            ) : '-'}
                          </td>
                          <td className="p-4">
                            <div className="flex items-center justify-center space-x-1">
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {positions.length > 0 && (
            <div className="flex items-center justify-between pt-4">
              <div className="text-sm text-muted-foreground">
                Showing {positions.length} of {positions.length} positions
              </div>
              <div className="flex items-center space-x-2">
                <Button variant="outline" size="sm" disabled>
                  Previous
                </Button>
                <Button variant="outline" size="sm" disabled>
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Actions */}
      {hasSelection && (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="text-sm font-medium">
                  {selectedPositions.length} position{selectedPositions.length !== 1 ? 's' : ''} selected
                </div>
                <div className="text-xs text-muted-foreground">
                  Bulk actions available
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <Button variant="outline" size="sm">
                  <Download className="mr-2 h-4 w-4" />
                  Export
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={runRiskComputation}
                  disabled={isLoading || isComputing()}
                >
                  {isLoading ? 'Computing...' : 'Run Risk'}
                </Button>
                <Button variant="outline" size="sm">
                  Generate Hedges
                </Button>
                <Button variant="destructive" size="sm">
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

