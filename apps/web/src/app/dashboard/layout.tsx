'use client';

import React from 'react';
import { DashboardNav } from '@/components/dashboard/dashboard-nav';
import { DashboardHeader } from '@/components/dashboard/dashboard-header';
import { cn } from '@/lib/utils';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const [navCollapsed, setNavCollapsed] = React.useState(false);

  return (
    <div className="flex h-screen bg-background">
      {/* Navigation Sidebar */}
      <DashboardNav 
        collapsed={navCollapsed} 
        onToggleCollapse={() => setNavCollapsed(!navCollapsed)} 
      />
      
      {/* Main Content Area */}
      <div className={cn(
        'flex-1 flex flex-col overflow-hidden transition-all duration-300',
        navCollapsed ? 'ml-16' : 'ml-60'
      )}>
        {/* Header */}
        <DashboardHeader />
        
        {/* Page Content */}
        <main className="flex-1 overflow-auto p-6">
          <div className="mx-auto max-w-7xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

