import { describe, it, expect } from 'vitest';
import { 
  blackScholesPrice, 
  blackScholesGreeks, 
  blackScholesPut,
  impliedVolatility 
} from '../pricing/blackscholes';

describe('Black-Scholes Pricing', () => {
  const testParams = {
    spot: 100,
    strike: 100,
    timeToMaturity: 0.25, // 3 months
    riskFreeRate: 0.05,
    dividendYield: 0.02,
    volatility: 0.2
  };

  it('should calculate call option price correctly', () => {
    const price = blackScholesPrice(testParams);
    expect(price).toBeGreaterThan(0);
    expect(price).toBeLessThan(testParams.spot);
  });

  it('should calculate put option price correctly', () => {
    const putPrice = blackScholesPut(testParams);
    expect(putPrice).toBeGreaterThan(0);
    expect(putPrice).toBeLessThan(testParams.strike);
  });

  it('should satisfy put-call parity', () => {
    const callPrice = blackScholesPrice(testParams);
    const putPrice = blackScholesPut(testParams);
    const { spot, strike, timeToMaturity, riskFreeRate, dividendYield } = testParams;
    
    const forward = spot * Math.exp((riskFreeRate - dividendYield) * timeToMaturity);
    const discountFactor = Math.exp(-riskFreeRate * timeToMaturity);
    
    const putCallParity = callPrice - putPrice - (forward - strike) * discountFactor;
    expect(Math.abs(putCallParity)).toBeLessThan(1e-10);
  });

  it('should calculate Greeks correctly', () => {
    const greeks = blackScholesGreeks(testParams);
    
    // Delta should be between 0 and 1 for calls
    expect(greeks.delta).toBeGreaterThan(0);
    expect(greeks.delta).toBeLessThan(1);
    
    // Gamma should be positive
    expect(greeks.gamma).toBeGreaterThan(0);
    
    // Vega should be positive
    expect(greeks.vega).toBeGreaterThan(0);
    
    // Theta should be negative for long options
    expect(greeks.theta).toBeLessThan(0);
    
    // Rho should be positive for calls
    expect(greeks.rho).toBeGreaterThan(0);
  });

  it('should calculate implied volatility correctly', () => {
    const targetPrice = blackScholesPrice(testParams);
    const impliedVol = impliedVolatility({
      ...testParams,
      targetPrice,
      optionType: 'CALL'
    });
    
    expect(Math.abs(impliedVol - testParams.volatility)).toBeLessThan(1e-6);
  });

  it('should handle edge cases', () => {
    // Very short time to maturity
    const shortTimeParams = { ...testParams, timeToMaturity: 0.001 };
    const shortTimePrice = blackScholesPrice(shortTimeParams);
    expect(shortTimePrice).toBeGreaterThanOrEqual(0);
    
    // Very long time to maturity
    const longTimeParams = { ...testParams, timeToMaturity: 10 };
    const longTimePrice = blackScholesPrice(longTimeParams);
    expect(longTimePrice).toBeGreaterThan(0);
    
    // High volatility
    const highVolParams = { ...testParams, volatility: 1.0 };
    const highVolPrice = blackScholesPrice(highVolParams);
    expect(highVolPrice).toBeGreaterThan(blackScholesPrice(testParams));
  });
});
