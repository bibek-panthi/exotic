'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Play, 
  Plus, 
  Save, 
  Download,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  BarChart3,
  Settings,
  History,
  Zap,
  Target
} from 'lucide-react';
import { usePortfolioStore } from '@/stores/portfolio-store';
import { formatCurrency, formatPercentage } from '@/lib/utils';
import { PREDEFINED_SCENARIOS, Scenario } from '@exotic/risk-engine';

export default function ScenariosPage() {
  const [selectedScenario, setSelectedScenario] = useState<string>('');
  const [customShocks, setCustomShocks] = useState({
    spotShock: 0,
    volShock: 0,
    rateShock: 0
  });
  const [scenarioResults, setScenarioResults] = useState<any[]>([]);
  const [isRunning, setIsRunning] = useState(false);

  const { positions, positionRisks } = usePortfolioStore();

  const runScenario = async (scenarioId: string) => {
    setIsRunning(true);
    
    // Simulate scenario analysis
    setTimeout(() => {
      const mockResults = [{
        scenario: PREDEFINED_SCENARIOS[scenarioId],
        basePortfolioValue: 10000000,
        stressedPortfolioValue: 7500000,
        pnlImpact: -2500000,
        pnlPercent: -25,
        factorAttributions: [
          { factor: 'Spot', contribution: -2000000, percentage: 80 },
          { factor: 'Volatility', contribution: -300000, percentage: 12 },
          { factor: 'Rates', contribution: -200000, percentage: 8 }
        ]
      }];
      
      setScenarioResults(mockResults);
      setIsRunning(false);
    }, 2000);
  };

  const predefinedScenarios = Object.entries(PREDEFINED_SCENARIOS);

  return (
    <div className="flex-1 space-y-6 p-8 pt-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Scenario Analysis</h2>
          <p className="text-muted-foreground">
            Test portfolio performance under various market stress conditions
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            Export Results
          </Button>
          <Button variant="outline" size="sm">
            <Save className="mr-2 h-4 w-4" />
            Save Scenario
          </Button>
        </div>
      </div>

      <Tabs defaultValue="predefined" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="predefined">Predefined Scenarios</TabsTrigger>
          <TabsTrigger value="custom">Custom Scenarios</TabsTrigger>
          <TabsTrigger value="results">Results</TabsTrigger>
        </TabsList>

        <TabsContent value="predefined" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Market Stress Scenarios</CardTitle>
              <CardDescription>
                Run predefined stress scenarios based on historical market events
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {predefinedScenarios.map(([id, scenario]) => (
                  <Card key={id} className="cursor-pointer hover:bg-muted/50 transition-colors">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">{scenario.name}</CardTitle>
                        <Badge variant={
                          scenario.severity === 'EXTREME' ? 'destructive' :
                          scenario.severity === 'HIGH' ? 'outline' : 'secondary'
                        }>
                          {scenario.severity}
                        </Badge>
                      </div>
                      <CardDescription className="text-xs">
                        {scenario.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="space-y-2 mb-4">
                        {scenario.shocks.spotShocks && (
                          <div className="text-xs">
                            <span className="text-muted-foreground">Spot: </span>
                            {Object.entries(scenario.shocks.spotShocks).slice(0, 2).map(([ticker, shock]) => (
                              <span key={ticker} className="mr-2">
                                {ticker}: {shock > 0 ? '+' : ''}{shock}%
                              </span>
                            ))}
                          </div>
                        )}
                        {scenario.shocks.volShocks && (
                          <div className="text-xs">
                            <span className="text-muted-foreground">Vol: </span>
                            {Object.entries(scenario.shocks.volShocks).slice(0, 2).map(([ticker, shock]) => (
                              <span key={ticker} className="mr-2">
                                {ticker}: +{(shock * 100).toFixed(0)}bp
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <Button 
                        size="sm" 
                        className="w-full"
                        onClick={() => runScenario(id)}
                        disabled={isRunning}
                      >
                        <Play className="mr-2 h-4 w-4" />
                        Run Scenario
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="custom" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Custom Scenario Builder</CardTitle>
              <CardDescription>
                Create custom market shock scenarios
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="scenario-name">Scenario Name</Label>
                    <Input id="scenario-name" placeholder="My Custom Scenario" />
                  </div>
                  
                  <div>
                    <Label htmlFor="spot-shock">Spot Shock (%)</Label>
                    <Input 
                      id="spot-shock" 
                      type="number" 
                      placeholder="0"
                      value={customShocks.spotShock}
                      onChange={(e) => setCustomShocks(prev => ({ 
                        ...prev, 
                        spotShock: Number(e.target.value) 
                      }))}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="vol-shock">Volatility Shock (absolute)</Label>
                    <Input 
                      id="vol-shock" 
                      type="number" 
                      step="0.01"
                      placeholder="0.00"
                      value={customShocks.volShock}
                      onChange={(e) => setCustomShocks(prev => ({ 
                        ...prev, 
                        volShock: Number(e.target.value) 
                      }))}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="rate-shock">Rate Shock (bps)</Label>
                    <Input 
                      id="rate-shock" 
                      type="number" 
                      placeholder="0"
                      value={customShocks.rateShock}
                      onChange={(e) => setCustomShocks(prev => ({ 
                        ...prev, 
                        rateShock: Number(e.target.value) 
                      }))}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="severity">Severity Level</Label>
                    <Select>
                      <SelectTrigger>
                        <SelectValue placeholder="Select severity..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="LOW">Low</SelectItem>
                        <SelectItem value="MEDIUM">Medium</SelectItem>
                        <SelectItem value="HIGH">High</SelectItem>
                        <SelectItem value="EXTREME">Extreme</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <Label>Scenario Preview</Label>
                    <div className="border rounded-lg p-4 bg-muted/50">
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>Spot Movement:</span>
                          <span className={customShocks.spotShock >= 0 ? 'text-green-600' : 'text-red-600'}>
                            {customShocks.spotShock > 0 ? '+' : ''}{customShocks.spotShock}%
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Vol Change:</span>
                          <span>{customShocks.volShock > 0 ? '+' : ''}{customShocks.volShock}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Rate Change:</span>
                          <span>{customShocks.rateShock > 0 ? '+' : ''}{customShocks.rateShock}bp</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      Custom scenarios will be applied to all positions in the portfolio. 
                      Results are estimates based on current risk sensitivities.
                    </AlertDescription>
                  </Alert>
                  
                  <div className="flex gap-2">
                    <Button className="flex-1">
                      <Play className="mr-2 h-4 w-4" />
                      Run Custom Scenario
                    </Button>
                    <Button variant="outline">
                      <Save className="mr-2 h-4 w-4" />
                      Save
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="results" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Scenario Results</CardTitle>
              <CardDescription>
                Portfolio impact analysis from stress scenarios
              </CardDescription>
            </CardHeader>
            <CardContent>
              {scenarioResults.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <BarChart3 className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No scenario results</h3>
                  <p className="text-muted-foreground mb-4">
                    Run a scenario to see portfolio impact analysis
                  </p>
                  <Button variant="outline">
                    <Play className="mr-2 h-4 w-4" />
                    Run Scenario
                  </Button>
                </div>
              ) : (
                <div className="space-y-6">
                  {scenarioResults.map((result, index) => (
                    <div key={index} className="border rounded-lg p-6">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h3 className="text-lg font-semibold">{result.scenario.name}</h3>
                          <p className="text-sm text-muted-foreground">{result.scenario.description}</p>
                        </div>
                        <Badge variant={
                          result.pnlPercent > -5 ? 'secondary' :
                          result.pnlPercent > -15 ? 'outline' : 'destructive'
                        }>
                          {result.pnlPercent > 0 ? '+' : ''}{result.pnlPercent.toFixed(1)}%
                        </Badge>
                      </div>
                      
                      <div className="grid gap-4 md:grid-cols-3 mb-4">
                        <div>
                          <div className="text-sm text-muted-foreground">Base Portfolio Value</div>
                          <div className="text-lg font-bold font-mono">
                            {formatCurrency(result.basePortfolioValue)}
                          </div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">Stressed Portfolio Value</div>
                          <div className="text-lg font-bold font-mono">
                            {formatCurrency(result.stressedPortfolioValue)}
                          </div>
                        </div>
                        <div>
                          <div className="text-sm text-muted-foreground">P&L Impact</div>
                          <div className={`text-lg font-bold font-mono ${
                            result.pnlImpact >= 0 ? 'text-green-600' : 'text-red-600'
                          }`}>
                            {result.pnlImpact >= 0 ? '+' : ''}{formatCurrency(result.pnlImpact)}
                          </div>
                        </div>
                      </div>
                      
                      <div>
                        <h4 className="font-medium mb-2">Factor Attribution</h4>
                        <div className="space-y-2">
                          {result.factorAttributions.map((factor: any, idx: number) => (
                            <div key={idx} className="flex items-center justify-between">
                              <span className="text-sm">{factor.factor}</span>
                              <div className="flex items-center gap-2">
                                <div className="w-24 bg-muted rounded-full h-2">
                                  <div 
                                    className={`h-2 rounded-full ${
                                      factor.contribution >= 0 ? 'bg-green-500' : 'bg-red-500'
                                    }`}
                                    style={{ width: `${Math.min(Math.abs(factor.percentage), 100)}%` }}
                                  />
                                </div>
                                <span className="text-sm font-mono w-16 text-right">
                                  {factor.percentage.toFixed(1)}%
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Quick Scenario Dashboard */}
      {positions.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => runScenario('EQUITY_CRASH')}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-red-500" />
                Equity Crash
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold text-red-600">-30%</div>
              <p className="text-xs text-muted-foreground">Est. impact</p>
            </CardContent>
          </Card>

          <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => runScenario('VOL_SPIKE')}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Zap className="h-4 w-4 text-yellow-500" />
                Vol Spike
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold text-yellow-600">+15%</div>
              <p className="text-xs text-muted-foreground">Est. impact</p>
            </CardContent>
          </Card>

          <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => runScenario('RATES_SHOCK')}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Target className="h-4 w-4 text-blue-500" />
                Rate Shock
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold text-blue-600">-8%</div>
              <p className="text-xs text-muted-foreground">Est. impact</p>
            </CardContent>
          </Card>

          <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => runScenario('COVID_REPEAT')}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-red-500" />
                COVID Repeat
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold text-red-600">-45%</div>
              <p className="text-xs text-muted-foreground">Est. impact</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Historical Scenarios */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Historical Scenario Library
          </CardTitle>
          <CardDescription>
            Replay historical market events with current portfolio
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-3">
              <h4 className="font-medium">Major Market Events</h4>
              {[
                { name: '2008 Financial Crisis', date: 'Sep 2008', impact: '-55%' },
                { name: '2011 EU Debt Crisis', date: 'Aug 2011', impact: '-25%' },
                { name: '2015 CHF Unpeg', date: 'Jan 2015', impact: '-18%' },
                { name: '2020 COVID Crash', date: 'Mar 2020', impact: '-35%' },
                { name: '2022 Rate Shock', date: 'Mar 2022', impact: '-12%' }
              ].map((event, index) => (
                <div key={index} className="flex items-center justify-between p-3 rounded-md border hover:bg-muted/50 cursor-pointer">
                  <div>
                    <div className="font-medium text-sm">{event.name}</div>
                    <div className="text-xs text-muted-foreground">{event.date}</div>
                  </div>
                  <div className="text-sm font-mono text-red-600">
                    {event.impact}
                  </div>
                </div>
              ))}
            </div>
            
            <div className="space-y-3">
              <h4 className="font-medium">Sector-Specific Events</h4>
              {[
                { name: 'Tech Bubble Burst', date: 'Mar 2000', impact: '-78%' },
                { name: 'Energy Crisis', date: 'Oct 1973', impact: '-45%' },
                { name: 'Asian Financial Crisis', date: 'Jul 1997', impact: '-35%' },
                { name: 'Russian Default', date: 'Aug 1998', impact: '-28%' }
              ].map((event, index) => (
                <div key={index} className="flex items-center justify-between p-3 rounded-md border hover:bg-muted/50 cursor-pointer">
                  <div>
                    <div className="font-medium text-sm">{event.name}</div>
                    <div className="text-xs text-muted-foreground">{event.date}</div>
                  </div>
                  <div className="text-sm font-mono text-red-600">
                    {event.impact}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}