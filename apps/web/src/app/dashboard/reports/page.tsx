'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  FileText, 
  Download, 
  Mail,
  Calendar,
  Settings,
  Eye,
  RefreshCw,
  BarChart3,
  PieChart,
  TrendingUp,
  Shield,
  AlertTriangle
} from 'lucide-react';
import { usePortfolioStore } from '@/stores/portfolio-store';
import { formatCurrency, formatGreek } from '@/lib/utils';

interface ReportTemplate {
  id: string;
  name: string;
  description: string;
  type: 'EXECUTIVE' | 'DETAILED' | 'REGULATORY' | 'CUSTOM';
  sections: string[];
  format: 'PDF' | 'CSV' | 'EXCEL';
}

const REPORT_TEMPLATES: ReportTemplate[] = [
  {
    id: 'executive_summary',
    name: 'Executive Summary',
    description: 'High-level portfolio overview for senior management',
    type: 'EXECUTIVE',
    sections: ['Portfolio KPIs', 'Risk Summary', 'Top Risks', 'Alerts'],
    format: 'PDF'
  },
  {
    id: 'detailed_risk',
    name: 'Detailed Risk Report',
    description: 'Comprehensive risk analysis with Greeks and scenarios',
    type: 'DETAILED',
    sections: ['All Greeks', 'VaR/ES', 'Scenarios', 'Barriers', 'Hedges'],
    format: 'PDF'
  },
  {
    id: 'regulatory_var',
    name: 'Regulatory VaR Report',
    description: 'VaR reporting for regulatory compliance',
    type: 'REGULATORY',
    sections: ['VaR Calculations', 'Backtesting', 'Model Validation'],
    format: 'PDF'
  },
  {
    id: 'position_export',
    name: 'Position Export',
    description: 'Complete position data with risk metrics',
    type: 'DETAILED',
    sections: ['Positions', 'Risk Metrics', 'Market Data'],
    format: 'CSV'
  }
];

export default function ReportsPage() {
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [customSections, setCustomSections] = useState<string[]>([]);
  const [reportFrequency, setReportFrequency] = useState<string>('MANUAL');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedReports, setGeneratedReports] = useState<any[]>([]);

  const { positions, positionRisks, portfolioRisk } = usePortfolioStore();

  const generateReport = async (templateId: string) => {
    setIsGenerating(true);
    
    // Simulate report generation
    setTimeout(() => {
      const template = REPORT_TEMPLATES.find(t => t.id === templateId);
      const newReport = {
        id: `report_${Date.now()}`,
        template,
        generatedAt: new Date(),
        fileSize: Math.floor(Math.random() * 5000) + 500, // KB
        status: 'COMPLETED'
      };
      
      setGeneratedReports(prev => [newReport, ...prev]);
      setIsGenerating(false);
    }, 3000);
  };

  const downloadReport = (reportId: string) => {
    // Simulate download
    console.log(`Downloading report: ${reportId}`);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
          <p className="text-muted-foreground">
            Generate comprehensive portfolio and risk reports
          </p>
        </div>
        
        <div className="flex items-center space-x-2">
          <Button variant="outline" size="sm">
            <Calendar className="mr-2 h-4 w-4" />
            Schedule
          </Button>
          <Button variant="outline" size="sm">
            <Settings className="mr-2 h-4 w-4" />
            Templates
          </Button>
        </div>
      </div>

      <Tabs defaultValue="generate" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="generate">Generate Reports</TabsTrigger>
          <TabsTrigger value="history">Report History</TabsTrigger>
          <TabsTrigger value="schedule">Scheduled Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="generate" className="space-y-4">
          <div className="grid gap-6 md:grid-cols-2">
            {/* Report Templates */}
            <Card>
              <CardHeader>
                <CardTitle>Report Templates</CardTitle>
                <CardDescription>
                  Choose from predefined report templates
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {REPORT_TEMPLATES.map((template) => (
                    <div
                      key={template.id}
                      className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                        selectedTemplate === template.id ? 'border-primary bg-primary/5' : 'hover:border-primary/50'
                      }`}
                      onClick={() => setSelectedTemplate(template.id)}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-medium">{template.name}</h4>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{template.type}</Badge>
                          <Badge variant="secondary">{template.format}</Badge>
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">
                        {template.description}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {template.sections.map((section) => (
                          <Badge key={section} variant="outline" className="text-xs">
                            {section}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                
                <div className="mt-4 pt-4 border-t">
                  <Button 
                    className="w-full" 
                    disabled={!selectedTemplate || isGenerating}
                    onClick={() => generateReport(selectedTemplate)}
                  >
                    {isGenerating ? (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <FileText className="mr-2 h-4 w-4" />
                        Generate Report
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Report Configuration */}
            <Card>
              <CardHeader>
                <CardTitle>Report Configuration</CardTitle>
                <CardDescription>
                  Customize report parameters and content
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="report-title">Report Title</Label>
                    <Input id="report-title" placeholder="Portfolio Risk Report" />
                  </div>
                  
                  <div>
                    <Label htmlFor="report-date">As of Date</Label>
                    <Input 
                      id="report-date" 
                      type="date" 
                      defaultValue={new Date().toISOString().split('T')[0]}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="frequency">Report Frequency</Label>
                    <Select value={reportFrequency} onValueChange={setReportFrequency}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MANUAL">Manual</SelectItem>
                        <SelectItem value="DAILY">Daily</SelectItem>
                        <SelectItem value="WEEKLY">Weekly</SelectItem>
                        <SelectItem value="MONTHLY">Monthly</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label>Include Sections</Label>
                    <div className="space-y-2 mt-2">
                      {[
                        'Portfolio Summary',
                        'Risk Metrics',
                        'Greeks Analysis',
                        'VaR/ES Calculations',
                        'Scenario Results',
                        'Barrier Monitoring',
                        'Hedge Suggestions',
                        'P&L Attribution',
                        'Market Data',
                        'Disclaimers'
                      ].map((section) => (
                        <div key={section} className="flex items-center space-x-2">
                          <Checkbox 
                            id={section}
                            checked={customSections.includes(section)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setCustomSections(prev => [...prev, section]);
                              } else {
                                setCustomSections(prev => prev.filter(s => s !== section));
                              }
                            }}
                          />
                          <Label htmlFor={section} className="text-sm">
                            {section}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Generated Reports</CardTitle>
              <CardDescription>
                Previously generated reports and exports
              </CardDescription>
            </CardHeader>
            <CardContent>
              {generatedReports.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <FileText className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No reports generated</h3>
                  <p className="text-muted-foreground mb-4">
                    Generate your first report to see it here
                  </p>
                  <Button variant="outline">
                    <FileText className="mr-2 h-4 w-4" />
                    Generate Report
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {generatedReports.map((report) => (
                    <div key={report.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <FileText className="h-8 w-8 text-muted-foreground" />
                        <div>
                          <h4 className="font-medium">{report.template.name}</h4>
                          <p className="text-sm text-muted-foreground">
                            Generated {report.generatedAt.toLocaleString()} • {report.fileSize} KB
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{report.template.format}</Badge>
                        <Badge variant={report.status === 'COMPLETED' ? 'default' : 'secondary'}>
                          {report.status}
                        </Badge>
                        <Button variant="outline" size="sm" onClick={() => downloadReport(report.id)}>
                          <Download className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="sm">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedule" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Scheduled Reports</CardTitle>
              <CardDescription>
                Automated report generation and distribution
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h4 className="font-medium">Daily Risk Summary</h4>
                    <p className="text-sm text-muted-foreground">
                      Sent every weekday at 9:00 AM • Next: Tomorrow 9:00 AM
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="default">ACTIVE</Badge>
                    <Button variant="outline" size="sm">
                      <Settings className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h4 className="font-medium">Weekly Risk Report</h4>
                    <p className="text-sm text-muted-foreground">
                      Sent every Friday at 6:00 PM • Next: Friday 6:00 PM
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">PAUSED</Badge>
                    <Button variant="outline" size="sm">
                      <Settings className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                
                <div className="flex items-center justify-between p-4 border-dashed border-2 rounded-lg">
                  <div>
                    <h4 className="font-medium text-muted-foreground">Add New Schedule</h4>
                    <p className="text-sm text-muted-foreground">
                      Create automated report distribution
                    </p>
                  </div>
                  <Button variant="outline">
                    <Calendar className="mr-2 h-4 w-4" />
                    Add Schedule
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Report Preview */}
      {positions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Report Preview</CardTitle>
            <CardDescription>
              Preview of key metrics that will be included in reports
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-6 md:grid-cols-3">
              {/* Portfolio Summary */}
              <div className="space-y-3">
                <h4 className="font-medium flex items-center gap-2">
                  <PieChart className="h-4 w-4" />
                  Portfolio Summary
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Total Positions:</span>
                    <span className="font-mono">{positions.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Market Value:</span>
                    <span className="font-mono">
                      {formatCurrency(Object.values(positionRisks).reduce((sum, r) => sum + (r.marketValue || 0), 0))}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Unique Underlyings:</span>
                    <span className="font-mono">{new Set(positions.map(p => p.underlying.ticker)).size}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Exotic Instruments:</span>
                    <span className="font-mono">
                      {positions.filter(p => !['VANILLA_EU', 'VANILLA_AM'].includes(p.productType)).length}
                    </span>
                  </div>
                </div>
              </div>

              {/* Risk Metrics */}
              <div className="space-y-3">
                <h4 className="font-medium flex items-center gap-2">
                  <BarChart3 className="h-4 w-4" />
                  Risk Metrics
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Net Delta:</span>
                    <span className="font-mono">
                      {formatGreek('delta', Object.values(positionRisks).reduce((sum, r) => sum + (r.primaryGreeks.delta || 0), 0))}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Net Gamma:</span>
                    <span className="font-mono">
                      {formatGreek('gamma', Object.values(positionRisks).reduce((sum, r) => sum + (r.primaryGreeks.gamma || 0), 0))}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Net Vega:</span>
                    <span className="font-mono">
                      {formatCurrency(Object.values(positionRisks).reduce((sum, r) => sum + (r.primaryGreeks.vega || 0), 0), 'USD', 0)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Net Theta:</span>
                    <span className="font-mono">
                      {formatCurrency(Object.values(positionRisks).reduce((sum, r) => sum + (r.primaryGreeks.theta || 0), 0), 'USD', 0)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Risk Alerts */}
              <div className="space-y-3">
                <h4 className="font-medium flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Risk Alerts
                </h4>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 p-2 rounded-md bg-yellow-50 dark:bg-yellow-950">
                    <AlertTriangle className="h-3 w-3 text-yellow-600" />
                    <span className="text-xs">High vega concentration</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-md bg-red-50 dark:bg-red-950">
                    <AlertTriangle className="h-3 w-3 text-red-600" />
                    <span className="text-xs">Delta limit breach</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-md bg-blue-50 dark:bg-blue-950">
                    <Shield className="h-3 w-3 text-blue-600" />
                    <span className="text-xs">3 barriers monitored</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Executive Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full"
              onClick={() => generateReport('executive_summary')}
            >
              <FileText className="mr-2 h-4 w-4" />
              Generate PDF
            </Button>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Risk Detail</CardTitle>
          </CardHeader>
          <CardContent>
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full"
              onClick={() => generateReport('detailed_risk')}
            >
              <BarChart3 className="mr-2 h-4 w-4" />
              Generate PDF
            </Button>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Position Export</CardTitle>
          </CardHeader>
          <CardContent>
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full"
              onClick={() => generateReport('position_export')}
            >
              <Download className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Email Report</CardTitle>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" className="w-full">
              <Mail className="mr-2 h-4 w-4" />
              Send Email
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}