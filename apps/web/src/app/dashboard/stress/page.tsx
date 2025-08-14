'use client';

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  Zap, 
  Play, 
  Download,
  AlertTriangle,
  TrendingDown,
  Calendar
} from 'lucide-react';

export default function StressPage() {
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Stress Testing</h1>
          <p className="text-muted-foreground">
            Historical stress scenarios and worst-case analysis
          </p>
        </div>
        
        <div className="flex items-center space-x-2">
          <Button variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            Export Report
          </Button>
          <Button size="sm">
            <Play className="mr-2 h-4 w-4" />
            Run All Tests
          </Button>
        </div>
      </div>

      {/* Historical Stress Scenarios */}
      <Card>
        <CardHeader>
          <CardTitle>Historical Stress Scenarios</CardTitle>
          <CardDescription>
            Portfolio performance under historical market crises
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[
              {
                name: '2008 Global Financial Crisis',
                date: 'Sep 2008',
                spotShock: -45,
                volShock: +150,
                impact: -2850000,
                severity: 'EXTREME'
              },
              {
                name: '2011 European Debt Crisis',
                date: 'Aug 2011',
                spotShock: -25,
                volShock: +80,
                impact: -1250000,
                severity: 'HIGH'
              },
              {
                name: '2015 CHF Unpegging',
                date: 'Jan 2015',
                spotShock: -15,
                volShock: +200,
                impact: -890000,
                severity: 'HIGH'
              },
              {
                name: '2020 COVID Crash',
                date: 'Mar 2020',
                spotShock: -35,
                volShock: +300,
                impact: -3200000,
                severity: 'EXTREME'
              },
              {
                name: '2022 Rates Shock',
                date: 'Mar 2022',
                spotShock: -20,
                volShock: +50,
                impact: -750000,
                severity: 'MEDIUM'
              },
              {
                name: 'Vol Spike Scenario',
                date: 'Custom',
                spotShock: -5,
                volShock: +400,
                impact: -1800000,
                severity: 'HIGH'
              }
            ].map((scenario) => (
              <Card key={scenario.name} className="relative">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-sm font-medium">{scenario.name}</CardTitle>
                      <CardDescription className="text-xs flex items-center mt-1">
                        <Calendar className="h-3 w-3 mr-1" />
                        {scenario.date}
                      </CardDescription>
                    </div>
                    <div className={`px-2 py-1 rounded-md text-xs font-medium ${
                      scenario.severity === 'EXTREME' ? 'bg-loss/10 text-loss' :
                      scenario.severity === 'HIGH' ? 'bg-yellow-500/10 text-yellow-600' :
                      'bg-blue-500/10 text-blue-600'
                    }`}>
                      {scenario.severity}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span>Spot Shock:</span>
                      <span className="font-mono text-loss">{scenario.spotShock}%</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span>Vol Shock:</span>
                      <span className="font-mono text-yellow-600">+{scenario.volShock}%</span>
                    </div>
                    <div className="flex justify-between text-sm font-medium pt-2 border-t">
                      <span>P&L Impact:</span>
                      <span className="font-mono text-loss">
                        ${(scenario.impact / 1000000).toFixed(1)}M
                      </span>
                    </div>
                  </div>
                  
                  <Button variant="outline" size="sm" className="w-full mt-4">
                    <Play className="mr-2 h-3 w-3" />
                    Run Test
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Stress Test Results Matrix */}
      <Card>
        <CardHeader>
          <CardTitle>Stress Test Results</CardTitle>
          <CardDescription>
            Comprehensive stress testing results across all scenarios
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 text-muted-foreground">
            <Zap className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <div className="text-lg font-medium mb-2">No stress tests run</div>
            <div className="text-sm">Run stress scenarios above to see detailed results matrix</div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

