import { describe, it, expect } from 'vitest';
import { DeterministicRNG } from '../rng';
import { GBMPathGenerator } from '../paths';
import { priceAsianOption } from '../pricing/asian_mc';
import { priceLookbackOption } from '../pricing/lookback_mc';

describe('Monte Carlo Pricing', () => {
  const testParams = {
    spot: 100,
    strike: 100,
    timeToMaturity: 0.25,
    riskFreeRate: 0.05,
    dividendYield: 0.02,
    volatility: 0.2
  };

  describe('Path Generation', () => {
    it('should generate deterministic paths with same seed', () => {
      const rng1 = new DeterministicRNG(12345);
      const rng2 = new DeterministicRNG(12345);
      
      const generator1 = new GBMPathGenerator(12345);
      const generator2 = new GBMPathGenerator(12345);
      
      const paths1 = generator1.generatePaths({
        numPaths: 10,
        numSteps: 100,
        timeToMaturity: 0.25,
        spot: 100,
        rate: 0.05,
        dividend: 0.02,
        volatility: 0.2
      });
      
      const paths2 = generator2.generatePaths({
        numPaths: 10,
        numSteps: 100,
        timeToMaturity: 0.25,
        spot: 100,
        rate: 0.05,
        dividend: 0.02,
        volatility: 0.2
      });
      
      expect(paths1).toEqual(paths2);
    });

    it('should generate paths with correct initial value', () => {
      const generator = new GBMPathGenerator(12345);
      const paths = generator.generatePaths({
        numPaths: 100,
        numSteps: 252,
        timeToMaturity: 1.0,
        spot: 100,
        rate: 0.05,
        dividend: 0.02,
        volatility: 0.2
      });
      
      // All paths should start at spot price
      paths.forEach(path => {
        expect(path[0]).toBe(100);
      });
    });

    it('should have reasonable path statistics', () => {
      const generator = new GBMPathGenerator(12345);
      const paths = generator.generatePaths({
        numPaths: 10000,
        numSteps: 252,
        timeToMaturity: 1.0,
        spot: 100,
        rate: 0.05,
        dividend: 0.02,
        volatility: 0.2
      });
      
      // Calculate final values
      const finalValues = paths.map(path => path[path.length - 1]);
      const avgFinal = finalValues.reduce((sum, val) => sum + val, 0) / finalValues.length;
      
      // Should be close to forward price
      const expectedForward = 100 * Math.exp((0.05 - 0.02) * 1.0);
      const relativeError = Math.abs(avgFinal - expectedForward) / expectedForward;
      expect(relativeError).toBeLessThan(0.05); // Within 5%
    });
  });

  describe('Asian Options', () => {
    it('should price Asian options reasonably', () => {
      const asianParams = {
        ...testParams,
        optionType: 'CALL' as const,
        averagingType: 'ARITHMETIC' as const,
        averagingStart: new Date(),
        averagingEnd: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
      };
      
      const result = priceAsianOption(asianParams, { numPaths: 10000, numSteps: 90 });
      
      expect(result.price).toBeGreaterThan(0);
      expect(result.price).toBeLessThan(testParams.spot);
      expect(result.standardError).toBeGreaterThan(0);
      expect(result.confidence95).toHaveProperty('lower');
      expect(result.confidence95).toHaveProperty('upper');
    });

    it('should have reasonable Greeks for Asian options', () => {
      const asianParams = {
        ...testParams,
        optionType: 'CALL' as const,
        averagingType: 'ARITHMETIC' as const,
        averagingStart: new Date(),
        averagingEnd: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
      };
      
      const result = priceAsianOption(asianParams, { numPaths: 50000, numSteps: 90 });
      
      // Asian options should have lower delta than vanilla
      expect(result.greeks.delta).toBeGreaterThan(0);
      expect(result.greeks.delta).toBeLessThan(0.6); // Typically lower than vanilla
      
      // Gamma should be positive but lower than vanilla
      expect(result.greeks.gamma).toBeGreaterThan(0);
      expect(result.greeks.gamma).toBeLessThan(0.02);
    });
  });

  describe('Lookback Options', () => {
    it('should price lookback options correctly', () => {
      const lookbackParams = {
        ...testParams,
        optionType: 'CALL' as const,
        lookbackType: 'FLOATING_STRIKE' as const,
        extremeType: 'MAX' as const
      };
      
      const result = priceLookbackOption(lookbackParams, { numPaths: 10000, numSteps: 63 });
      
      expect(result.price).toBeGreaterThan(0);
      expect(result.price).toBeGreaterThan(blackScholesPrice(testParams)); // Should be more expensive
      expect(result.standardError).toBeGreaterThan(0);
    });
  });

  describe('Monte Carlo Convergence', () => {
    it('should converge with increasing number of paths', () => {
      const asianParams = {
        ...testParams,
        optionType: 'CALL' as const,
        averagingType: 'ARITHMETIC' as const,
        averagingStart: new Date(),
        averagingEnd: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
      };
      
      const result1k = priceAsianOption(asianParams, { numPaths: 1000, numSteps: 90 });
      const result10k = priceAsianOption(asianParams, { numPaths: 10000, numSteps: 90 });
      const result100k = priceAsianOption(asianParams, { numPaths: 100000, numSteps: 90 });
      
      // Standard error should decrease with more paths
      expect(result100k.standardError).toBeLessThan(result10k.standardError);
      expect(result10k.standardError).toBeLessThan(result1k.standardError);
      
      // Prices should converge
      const priceSpread = Math.abs(result100k.price - result10k.price);
      expect(priceSpread).toBeLessThan(result100k.standardError * 2);
    });
  });
});
