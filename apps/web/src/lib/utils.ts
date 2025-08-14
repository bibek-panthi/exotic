import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format currency values with appropriate precision
 */
export function formatCurrency(
  value: number,
  currency = 'USD',
  precision?: number
): string {
  const actualPrecision = precision ?? (Math.abs(value) >= 1000 ? 0 : 2);
  
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: actualPrecision,
    maximumFractionDigits: actualPrecision
  }).format(value);
}

/**
 * Format percentage values
 */
export function formatPercentage(
  value: number,
  precision = 2,
  showSign = false
): string {
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'percent',
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
    signDisplay: showSign ? 'always' : 'auto'
  }).format(value);
  
  return formatted;
}

/**
 * Format basis points
 */
export function formatBasisPoints(value: number, precision = 1): string {
  const bps = value * 10000;
  return `${bps.toFixed(precision)}bp`;
}

/**
 * Format large numbers with appropriate suffixes
 */
export function formatLargeNumber(
  value: number,
  precision = 1
): string {
  const absValue = Math.abs(value);
  
  if (absValue >= 1e12) {
    return `${(value / 1e12).toFixed(precision)}T`;
  } else if (absValue >= 1e9) {
    return `${(value / 1e9).toFixed(precision)}B`;
  } else if (absValue >= 1e6) {
    return `${(value / 1e6).toFixed(precision)}M`;
  } else if (absValue >= 1e3) {
    return `${(value / 1e3).toFixed(precision)}K`;
  }
  
  return value.toFixed(precision);
}

/**
 * Format Greek values with appropriate precision and units
 */
export function formatGreek(
  greek: 'delta' | 'gamma' | 'theta' | 'rho' | 'vega' | 'vanna' | 'volga',
  value: number
): string {
  switch (greek) {
    case 'delta':
      return value.toFixed(3);
    case 'gamma':
      return formatLargeNumber(value, 2);
    case 'theta':
      return formatCurrency(value, 'USD', 0);
    case 'rho':
      return formatCurrency(value, 'USD', 0);
    case 'vega':
      return formatCurrency(value, 'USD', 0);
    case 'vanna':
      return formatLargeNumber(value, 1);
    case 'volga':
      return formatLargeNumber(value, 1);
    default:
      return value.toFixed(2);
  }
}

/**
 * Format volatility values
 */
export function formatVolatility(value: number, precision = 1): string {
  return `${(value * 100).toFixed(precision)}%`;
}

/**
 * Format time to maturity
 */
export function formatTimeToMaturity(date: Date): string {
  const now = new Date();
  const diffMs = date.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) return 'Expired';
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays < 30) return `${diffDays}d`;
  if (diffDays < 365) return `${Math.round(diffDays / 30)}m`;
  
  const years = Math.round(diffDays / 365 * 10) / 10;
  return `${years}y`;
}

/**
 * Format risk metrics with color coding
 */
export function getRiskColor(value: number, thresholds: { low: number; high: number }): string {
  const absValue = Math.abs(value);
  
  if (absValue <= thresholds.low) return 'text-profit';
  if (absValue <= thresholds.high) return 'text-yellow-600';
  return 'text-loss';
}

/**
 * Format barrier distance with color coding
 */
export function formatBarrierDistance(
  spot: number,
  barrier: number,
  isUpBarrier: boolean
): { distance: string; percentage: string; color: string; status: string } {
  const distance = Math.abs(spot - barrier);
  const percentage = (distance / barrier) * 100;
  
  let color: string;
  let status: string;
  
  if (percentage > 10) {
    color = 'text-profit';
    status = 'Safe';
  } else if (percentage > 5) {
    color = 'text-yellow-600';
    status = 'Watch';
  } else {
    color = 'text-loss';
    status = 'Alert';
  }
  
  const direction = isUpBarrier 
    ? (spot < barrier ? 'below' : 'above')
    : (spot > barrier ? 'above' : 'below');
  
  return {
    distance: formatCurrency(distance),
    percentage: `${percentage.toFixed(1)}% ${direction}`,
    color,
    status
  };
}

/**
 * Debounce function for performance optimization
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

/**
 * Throttle function for performance optimization
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;
  
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}

/**
 * Deep merge objects
 */
export function deepMerge<T extends Record<string, any>>(
  target: T,
  source: Partial<T>
): T {
  const result = { ...target };
  
  for (const key in source) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      (result as any)[key] = deepMerge((result as any)[key] || {}, source[key] as any);
    } else {
      (result as any)[key] = source[key] as any;
    }
  }
  
  return result;
}

/**
 * Generate unique ID
 */
export function generateId(prefix = ''): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substr(2, 5);
  return `${prefix}${timestamp}${random}`;
}

/**
 * Validate email format
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Calculate color based on value and range
 */
export function getValueColor(
  value: number,
  min: number,
  max: number,
  invertColors = false
): string {
  const normalized = (value - min) / (max - min);
  const clamped = Math.max(0, Math.min(1, normalized));
  
  if (invertColors) {
    if (clamped < 0.33) return 'text-loss';
    if (clamped < 0.67) return 'text-yellow-600';
    return 'text-profit';
  } else {
    if (clamped < 0.33) return 'text-profit';
    if (clamped < 0.67) return 'text-yellow-600';
    return 'text-loss';
  }
}

/**
 * Format file size
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Format duration in milliseconds to human readable
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3600000) return `${Math.round(ms / 60000)}m`;
  return `${Math.round(ms / 3600000)}h`;
}

/**
 * Truncate text with ellipsis
 */
export function truncate(text: string, length: number): string {
  if (text.length <= length) return text;
  return text.slice(0, length) + '...';
}

/**
 * Check if value is numeric
 */
export function isNumeric(value: any): boolean {
  return !isNaN(parseFloat(value)) && isFinite(value);
}

/**
 * Safe number parsing with fallback
 */
export function parseNumber(value: any, fallback = 0): number {
  const parsed = parseFloat(value);
  return isNaN(parsed) ? fallback : parsed;
}

/**
 * Format date for financial displays
 */
export function formatFinancialDate(date: Date, includeTime = false): string {
  if (includeTime) {
    return format(date, 'MMM dd, yyyy HH:mm');
  }
  return format(date, 'MMM dd, yyyy');
}

/**
 * Calculate business days between dates
 */
export function calculateBusinessDays(startDate: Date, endDate: Date): number {
  let count = 0;
  const current = new Date(startDate);
  
  while (current <= endDate) {
    const dayOfWeek = current.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) { // Not Sunday or Saturday
      count++;
    }
    current.setDate(current.getDate() + 1);
  }
  
  return count;
}

/**
 * Sleep utility for async operations
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry async operation with exponential backoff
 */
export async function retry<T>(
  operation: () => Promise<T>,
  maxRetries = 3,
  baseDelay = 1000
): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;
      
      if (attempt === maxRetries) {
        throw lastError;
      }
      
      const delay = baseDelay * Math.pow(2, attempt);
      await sleep(delay);
    }
  }
  
  throw lastError!;
}

