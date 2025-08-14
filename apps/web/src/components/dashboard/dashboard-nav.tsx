'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  BarChart3,
  Database,
  FileText,
  Home,
  Settings,
  TrendingUp,
  Zap,
  ChevronLeft,
  ChevronRight,
  Shield,
  Target
} from 'lucide-react';

interface DashboardNavProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const navItems = [
  {
    title: 'Overview',
    href: '/dashboard/overview',
    icon: Home,
    description: 'Portfolio summary and key metrics'
  },
  {
    title: 'Positions',
    href: '/dashboard/positions',
    icon: Database,
    description: 'Manage and analyze positions'
  },
  {
    title: 'Scenarios',
    href: '/dashboard/scenarios',
    icon: Target,
    description: 'Scenario analysis and stress testing'
  },
  {
    title: 'Stress Tests',
    href: '/dashboard/stress',
    icon: Zap,
    description: 'Historical stress scenarios'
  },
  {
    title: 'Reports',
    href: '/dashboard/reports',
    icon: FileText,
    description: 'Generate and export reports'
  },
  {
    title: 'Settings',
    href: '/dashboard/settings',
    icon: Settings,
    description: 'Configuration and preferences'
  }
];

export function DashboardNav({ collapsed, onToggleCollapse }: DashboardNavProps) {
  const pathname = usePathname();

  return (
    <div className={cn(
      'fixed left-0 top-0 h-full bg-card border-r border-border transition-all duration-300 z-50',
      collapsed ? 'w-16' : 'w-60'
    )}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        {!collapsed && (
          <div className="flex items-center space-x-2">
            <Shield className="h-6 w-6 text-primary" />
            <span className="font-bold text-lg">Exotic Risk</span>
          </div>
        )}
        
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleCollapse}
          className="h-8 w-8"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </Button>
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 overflow-y-auto p-2">
        <div className="space-y-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;

            return (
              <Link key={item.href} href={item.href}>
                <div className={cn(
                  'group flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  'hover:bg-accent hover:text-accent-foreground',
                  isActive 
                    ? 'bg-accent text-accent-foreground' 
                    : 'text-muted-foreground',
                  collapsed ? 'justify-center' : 'justify-start'
                )}>
                  <Icon className={cn(
                    'h-5 w-5 transition-colors',
                    isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-accent-foreground'
                  )} />
                  
                  {!collapsed && (
                    <span className="ml-3">{item.title}</span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Footer */}
      <div className="border-t border-border p-4">
        {!collapsed ? (
          <div className="text-xs text-muted-foreground">
            <div className="font-medium">Risk Engine v1.0.0</div>
            <div className="mt-1">
              Advisory only — no trade execution
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
          </div>
        )}
      </div>
    </div>
  );
}

