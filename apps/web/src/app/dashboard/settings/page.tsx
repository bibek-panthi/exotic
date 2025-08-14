'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { 
  Settings, 
  Database, 
  Zap,
  Shield,
  Download,
  Upload,
  RefreshCw,
  Palette,
  Bell,
  Lock,
  Monitor
} from 'lucide-react';

export default function SettingsPage() {
  const [riskConfig, setRiskConfig] = useState({
    numPaths: 100000,
    numTimeSteps: 252,
    varHorizon: 1,
    varConfidence: 0.95,
    varMethod: 'DELTA_NORMAL',
    spotBump: 0.01,
    volBump: 0.01,
    antithetic: true,
    controlVariates: false,
    parallelComputation: true
  });
  
  const [riskLimits, setRiskLimits] = useState({
    deltaLimit: 50000,
    gammaLimit: 5000,
    vegaLimit: 100000,
    thetaLimit: 10000
  });
  
  const [systemSettings, setSystemSettings] = useState({
    autoRefresh: true,
    refreshInterval: 60,
    realTimeAlerts: true,
    highPrecisionMode: false,
    defaultCurrency: 'USD',
    theme: 'system'
  });
  
  const { toast } = useToast();
  
  const saveSettings = () => {
    // In a real app, this would save to backend/localStorage
    toast({
      title: 'Settings Saved',
      description: 'Configuration has been updated successfully.'
    });
  };
  
  const resetToDefaults = () => {
    setRiskConfig({
      numPaths: 100000,
      numTimeSteps: 252,
      varHorizon: 1,
      varConfidence: 0.95,
      varMethod: 'DELTA_NORMAL',
      spotBump: 0.01,
      volBump: 0.01,
      antithetic: true,
      controlVariates: false,
      parallelComputation: true
    });
    
    setRiskLimits({
      deltaLimit: 50000,
      gammaLimit: 5000,
      vegaLimit: 100000,
      thetaLimit: 10000
    });
    
    setSystemSettings({
      autoRefresh: true,
      refreshInterval: 60,
      realTimeAlerts: true,
      highPrecisionMode: false,
      defaultCurrency: 'USD',
      theme: 'system'
    });
    
    toast({
      title: 'Settings Reset',
      description: 'All settings have been reset to defaults.'
    });
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground">
            Configure risk engine parameters and data sources
          </p>
        </div>
        
        <div className="flex items-center space-x-2">
          <Button variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            Export Config
          </Button>
          <Button size="sm">
            <Upload className="mr-2 h-4 w-4" />
            Import Config
          </Button>
        </div>
      </div>

      <Tabs defaultValue="risk-engine" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="risk-engine">Risk Engine</TabsTrigger>
          <TabsTrigger value="data-sources">Data Sources</TabsTrigger>
          <TabsTrigger value="limits">Risk Limits</TabsTrigger>
          <TabsTrigger value="system">System</TabsTrigger>
        </TabsList>

        <TabsContent value="risk-engine" className="space-y-4">
          <div className="grid gap-6 md:grid-cols-2">
            {/* Monte Carlo Configuration */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Zap className="h-5 w-5" />
                  <span>Monte Carlo Settings</span>
                </CardTitle>
                <CardDescription>
                  Configure Monte Carlo simulation parameters
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="num-paths">Number of Paths</Label>
                    <Input 
                      id="num-paths"
                      type="number" 
                      value={riskConfig.numPaths}
                      onChange={(e) => setRiskConfig(prev => ({ ...prev, numPaths: Number(e.target.value) }))}
                    />
                  </div>
                  <div>
                    <Label htmlFor="time-steps">Time Steps</Label>
                    <Input 
                      id="time-steps"
                      type="number" 
                      value={riskConfig.numTimeSteps}
                      onChange={(e) => setRiskConfig(prev => ({ ...prev, numTimeSteps: Number(e.target.value) }))}
                    />
                  </div>
                  <div>
                    <Label htmlFor="spot-bump">Spot Bump (%)</Label>
                    <Input 
                      id="spot-bump"
                      type="number" 
                      step="0.01"
                      value={riskConfig.spotBump}
                      onChange={(e) => setRiskConfig(prev => ({ ...prev, spotBump: Number(e.target.value) }))}
                    />
                  </div>
                  <div>
                    <Label htmlFor="vol-bump">Vol Bump (pts)</Label>
                    <Input 
                      id="vol-bump"
                      type="number" 
                      step="0.01"
                      value={riskConfig.volBump}
                      onChange={(e) => setRiskConfig(prev => ({ ...prev, volBump: Number(e.target.value) }))}
                    />
                  </div>
                </div>
                
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="antithetic"
                      checked={riskConfig.antithetic}
                      onCheckedChange={(checked) => setRiskConfig(prev => ({ ...prev, antithetic: !!checked }))}
                    />
                    <Label htmlFor="antithetic">Antithetic Variates</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="control-variates"
                      checked={riskConfig.controlVariates}
                      onCheckedChange={(checked) => setRiskConfig(prev => ({ ...prev, controlVariates: !!checked }))}
                    />
                    <Label htmlFor="control-variates">Control Variates</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="parallel"
                      checked={riskConfig.parallelComputation}
                      onCheckedChange={(checked) => setRiskConfig(prev => ({ ...prev, parallelComputation: !!checked }))}
                    />
                    <Label htmlFor="parallel">Parallel Computation</Label>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* VaR Configuration */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Shield className="h-5 w-5" />
                  <span>VaR Configuration</span>
                </CardTitle>
                <CardDescription>
                  Value-at-Risk calculation settings
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="var-horizon">VaR Horizon (days)</Label>
                    <Select 
                      value={riskConfig.varHorizon.toString()} 
                      onValueChange={(value) => setRiskConfig(prev => ({ ...prev, varHorizon: Number(value) }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 Day</SelectItem>
                        <SelectItem value="10">10 Days</SelectItem>
                        <SelectItem value="21">1 Month</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="var-confidence">Confidence Level</Label>
                    <Select 
                      value={riskConfig.varConfidence.toString()} 
                      onValueChange={(value) => setRiskConfig(prev => ({ ...prev, varConfidence: Number(value) }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0.95">95%</SelectItem>
                        <SelectItem value="0.99">99%</SelectItem>
                        <SelectItem value="0.999">99.9%</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div>
                  <Label htmlFor="var-method">VaR Method</Label>
                  <Select 
                    value={riskConfig.varMethod} 
                    onValueChange={(value) => setRiskConfig(prev => ({ ...prev, varMethod: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DELTA_NORMAL">Delta-Normal</SelectItem>
                      <SelectItem value="HISTORICAL">Historical Simulation</SelectItem>
                      <SelectItem value="FULL_REVAL_MC">Full Revaluation MC</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="data-sources" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Database className="h-5 w-5" />
                <span>Data Sources</span>
              </CardTitle>
              <CardDescription>
                Configure market data adapters and sources
              </CardDescription>
            </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              {[
                { name: 'Excel/CSV Files', status: 'Active', description: 'File-based data import' },
                { name: 'Yahoo Finance (Simulated)', status: 'Available', description: 'Simulated market data' },
                { name: 'Bloomberg API', status: 'Not Configured', description: 'Live Bloomberg feeds' },
                { name: 'Refinitiv', status: 'Not Configured', description: 'Refinitiv market data' }
              ].map((source) => (
                <div key={source.name} className="flex items-center justify-between p-3 rounded-md border">
                  <div>
                    <div className="font-medium text-sm">{source.name}</div>
                    <div className="text-xs text-muted-foreground">{source.description}</div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className={`px-2 py-1 rounded-md text-xs font-medium ${
                      source.status === 'Active' ? 'bg-profit/10 text-profit' :
                      source.status === 'Available' ? 'bg-blue-500/10 text-blue-600' :
                      'bg-muted text-muted-foreground'
                    }`}>
                      {source.status}
                    </span>
                    <Button variant="ghost" size="sm">
                      Configure
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="limits" className="space-y-4">
          <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Zap className="h-5 w-5" />
              <span>Risk Engine</span>
            </CardTitle>
            <CardDescription>
              Monte Carlo and Greeks computation settings
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">MC Paths</label>
                <input 
                  type="number" 
                  defaultValue={100000}
                  className="w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Time Steps</label>
                <input 
                  type="number" 
                  defaultValue={252}
                  className="w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Spot Bump (%)</label>
                <input 
                  type="number" 
                  defaultValue={1}
                  step={0.1}
                  className="w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Vol Bump (pts)</label>
                <input 
                  type="number" 
                  defaultValue={1}
                  step={0.1}
                  className="w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>
            
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Antithetic Variates</label>
                <input type="checkbox" defaultChecked className="rounded border-input" />
              </div>
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Control Variates</label>
                <input type="checkbox" className="rounded border-input" />
              </div>
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Parallel Computation</label>
                <input type="checkbox" defaultChecked className="rounded border-input" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* VaR Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Shield className="h-5 w-5" />
              <span>VaR & Risk Limits</span>
            </CardTitle>
            <CardDescription>
              Value-at-Risk settings and risk limit configuration
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">VaR Horizon (days)</label>
                <select className="w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option value={1}>1 Day</option>
                  <option value={10}>10 Days</option>
                  <option value={21}>1 Month</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Confidence Level</label>
                <select className="w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option value={0.95}>95%</option>
                  <option value={0.99}>99%</option>
                  <option value={0.999}>99.9%</option>
                </select>
              </div>
            </div>
            
            <div>
              <label className="text-sm font-medium">VaR Method</label>
              <select className="w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="DELTA_NORMAL">Delta-Normal</option>
                <option value="HISTORICAL">Historical Simulation</option>
                <option value="FULL_REVAL_MC">Full Revaluation MC</option>
              </select>
            </div>

            <div className="pt-2 border-t">
              <h4 className="font-medium text-sm mb-3">Risk Limits</h4>
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-sm">Delta Limit</label>
                  <input 
                    type="number" 
                    defaultValue={50000}
                    className="rounded-md border border-input bg-background px-3 py-1 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-sm">Gamma Limit</label>
                  <input 
                    type="number" 
                    defaultValue={5000}
                    className="rounded-md border border-input bg-background px-3 py-1 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-sm">Vega Limit</label>
                  <input 
                    type="number" 
                    defaultValue={100000}
                    className="rounded-md border border-input bg-background px-3 py-1 text-sm"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* System Configuration */}
        <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Shield className="h-5 w-5" />
                <span>Risk Limits</span>
              </CardTitle>
              <CardDescription>
                Portfolio risk limits and alert thresholds
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="delta-limit">Delta Limit</Label>
                  <Input 
                    id="delta-limit"
                    type="number" 
                    value={riskLimits.deltaLimit}
                    onChange={(e) => setRiskLimits(prev => ({ ...prev, deltaLimit: Number(e.target.value) }))}
                  />
                </div>
                <div>
                  <Label htmlFor="gamma-limit">Gamma Limit</Label>
                  <Input 
                    id="gamma-limit"
                    type="number" 
                    value={riskLimits.gammaLimit}
                    onChange={(e) => setRiskLimits(prev => ({ ...prev, gammaLimit: Number(e.target.value) }))}
                  />
                </div>
                <div>
                  <Label htmlFor="vega-limit">Vega Limit</Label>
                  <Input 
                    id="vega-limit"
                    type="number" 
                    value={riskLimits.vegaLimit}
                    onChange={(e) => setRiskLimits(prev => ({ ...prev, vegaLimit: Number(e.target.value) }))}
                  />
                </div>
                <div>
                  <Label htmlFor="theta-limit">Theta Limit</Label>
                  <Input 
                    id="theta-limit"
                    type="number" 
                    value={riskLimits.thetaLimit}
                    onChange={(e) => setRiskLimits(prev => ({ ...prev, thetaLimit: Number(e.target.value) }))}
                  />
                </div>
              </div>
              
              <div className="pt-4 border-t">
                <h4 className="font-medium text-sm mb-3">Alert Configuration</h4>
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Checkbox id="breach-alerts" defaultChecked />
                    <Label htmlFor="breach-alerts">Limit breach alerts</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox id="barrier-alerts" defaultChecked />
                    <Label htmlFor="barrier-alerts">Barrier proximity alerts</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox id="concentration-alerts" defaultChecked />
                    <Label htmlFor="concentration-alerts">Concentration alerts</Label>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="system" className="space-y-4">
          <div className="grid gap-6 md:grid-cols-2">
            {/* Performance Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Monitor className="h-5 w-5" />
                  <span>Performance</span>
                </CardTitle>
                <CardDescription>
                  System performance and refresh settings
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="auto-refresh"
                      checked={systemSettings.autoRefresh}
                      onCheckedChange={(checked) => setSystemSettings(prev => ({ ...prev, autoRefresh: !!checked }))}
                    />
                    <Label htmlFor="auto-refresh">Auto-refresh Risk</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="real-time-alerts"
                      checked={systemSettings.realTimeAlerts}
                      onCheckedChange={(checked) => setSystemSettings(prev => ({ ...prev, realTimeAlerts: !!checked }))}
                    />
                    <Label htmlFor="real-time-alerts">Real-time Alerts</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="high-precision"
                      checked={systemSettings.highPrecisionMode}
                      onCheckedChange={(checked) => setSystemSettings(prev => ({ ...prev, highPrecisionMode: !!checked }))}
                    />
                    <Label htmlFor="high-precision">High Precision Mode</Label>
                  </div>
                </div>

                <div>
                  <Label htmlFor="refresh-interval">Refresh Interval</Label>
                  <Select 
                    value={systemSettings.refreshInterval.toString()} 
                    onValueChange={(value) => setSystemSettings(prev => ({ ...prev, refreshInterval: Number(value) }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="30">30 seconds</SelectItem>
                      <SelectItem value="60">1 minute</SelectItem>
                      <SelectItem value="300">5 minutes</SelectItem>
                      <SelectItem value="0">Manual only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="default-currency">Default Currency</Label>
                  <Select 
                    value={systemSettings.defaultCurrency} 
                    onValueChange={(value) => setSystemSettings(prev => ({ ...prev, defaultCurrency: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="USD">USD</SelectItem>
                      <SelectItem value="EUR">EUR</SelectItem>
                      <SelectItem value="GBP">GBP</SelectItem>
                      <SelectItem value="JPY">JPY</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* UI Preferences */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Palette className="h-5 w-5" />
                  <span>UI Preferences</span>
                </CardTitle>
                <CardDescription>
                  Display and interface customization
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="theme">Theme</Label>
                  <Select 
                    value={systemSettings.theme} 
                    onValueChange={(value) => setSystemSettings(prev => ({ ...prev, theme: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="light">Light</SelectItem>
                      <SelectItem value="dark">Dark</SelectItem>
                      <SelectItem value="system">System</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Checkbox id="compact-tables" />
                    <Label htmlFor="compact-tables">Compact table view</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox id="show-tooltips" defaultChecked />
                    <Label htmlFor="show-tooltips">Show tooltips</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox id="advanced-metrics" />
                    <Label htmlFor="advanced-metrics">Show advanced metrics</Label>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Action Buttons */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">
              Changes are saved automatically. Click "Apply Changes" to restart risk engine with new settings.
            </div>
            
            <div className="flex items-center space-x-2">
              <Button variant="outline" onClick={resetToDefaults}>
                Reset to Defaults
              </Button>
              <Button onClick={saveSettings}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Apply Changes
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

