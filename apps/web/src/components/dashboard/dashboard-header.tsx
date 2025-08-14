'use client';

import React from 'react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { usePortfolioStore } from '@/stores/portfolio-store';
import { useRiskComputation } from '@/lib/risk-computation';
import { formatCurrency, formatFinancialDate } from '@/lib/utils';
import {
  Moon,
  Sun,
  Search,
  Bell,
  Download,
  RefreshCw,
  AlertTriangle
} from 'lucide-react';

export function DashboardHeader() {
  const { theme, setTheme } = useTheme();
  const { 
    portfolioRisk, 
    lastUpdate, 
    isLoading, 
    getRiskSummary,
    positions
  } = usePortfolioStore();
  
  const { computeRisk, isComputing } = useRiskComputation();
  
  const riskSummary = getRiskSummary();

  return (
    <header className="border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-16 items-center justify-between px-6">
        {/* Left: Search and Status */}
        <div className="flex items-center space-x-4">
          {/* Quick Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search positions, books, traders..."
              className="w-64 rounded-md border border-input bg-background pl-10 pr-4 py-2 text-sm placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
            />
          </div>

          {/* Loading Indicator */}
          {isLoading && (
            <div className="flex items-center space-x-2 text-sm text-muted-foreground">
              <RefreshCw className="h-4 w-4 animate-spin" />
              <span>Computing risk...</span>
            </div>
          )}
        </div>

        {/* Center: Key Risk Metrics */}
        <div className="hidden md:flex items-center space-x-6">
          <div className="flex items-center space-x-4 text-sm">
            <div className="text-center">
              <div className="text-xs text-muted-foreground">Net Δ</div>
              <div className={`font-mono font-medium ${
                Math.abs(riskSummary.netDelta) > 10000 ? 'text-loss' : 'text-muted-foreground'
              }`}>
                {riskSummary.netDelta.toFixed(0)}
              </div>
            </div>
            
            <div className="text-center">
              <div className="text-xs text-muted-foreground">Net Γ</div>
              <div className={`font-mono font-medium ${
                Math.abs(riskSummary.netGamma) > 1000 ? 'text-loss' : 'text-muted-foreground'
              }`}>
                {riskSummary.netGamma.toFixed(0)}
              </div>
            </div>
            
            <div className="text-center">
              <div className="text-xs text-muted-foreground">Net ν</div>
              <div className={`font-mono font-medium ${
                Math.abs(riskSummary.netVega) > 50000 ? 'text-loss' : 'text-muted-foreground'
              }`}>
                {formatCurrency(riskSummary.netVega, 'USD', 0)}
              </div>
            </div>
            
            <div className="text-center">
              <div className="text-xs text-muted-foreground">MtM</div>
              <div className="font-mono font-medium">
                {formatCurrency(riskSummary.totalMarketValue, 'USD', 0)}
              </div>
            </div>
          </div>

          {/* VaR Alert */}
          {portfolioRisk?.portfolioVar && (
            <div className="flex items-center space-x-2 px-3 py-1 rounded-md bg-muted">
              <AlertTriangle className="h-4 w-4 text-yellow-600" />
              <span className="text-sm font-medium">
                VaR: {formatCurrency(portfolioRisk.portfolioVar.var, 'USD', 0)}
              </span>
            </div>
          )}
        </div>

        {/* Right: Actions and Theme */}
        <div className="flex items-center space-x-2">
          {/* Last Update */}
          {lastUpdate && (
            <div className="hidden sm:block text-xs text-muted-foreground">
              Updated {formatFinancialDate(lastUpdate, true)}
            </div>
          )}

          {/* Notifications */}
          <Button variant="ghost" size="icon" className="relative">
            <Bell className="h-4 w-4" />
            {/* Notification badge */}
            <div className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-loss text-xs" />
          </Button>

          {/* Export */}
          <Button variant="ghost" size="icon">
            <Download className="h-4 w-4" />
          </Button>

          {/* Theme Toggle */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          >
            <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
            <span className="sr-only">Toggle theme</span>
          </Button>
        </div>
      </div>
    </header>
  );
}

