/**
 * Predefined stress scenarios for portfolio testing
 */

export interface Scenario {
  id: string;
  name: string;
  description: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';
  category: 'EQUITY' | 'RATES' | 'FX' | 'VOL' | 'CREDIT' | 'MULTI_FACTOR';
  shocks: {
    spotShocks?: Record<string, number>; // percentage moves
    volShocks?: Record<string, number>; // absolute vol moves
    rateShocks?: Record<string, number>; // basis point moves
    fxShocks?: Record<string, number>; // percentage moves
    correlationShocks?: Record<string, number>; // correlation adjustments
  };
  historicalEvent?: {
    date: string;
    description: string;
  };
}

/**
 * Predefined stress scenarios based on historical events
 */
export const PREDEFINED_SCENARIOS: Record<string, Scenario> = {
  // Equity scenarios
  EQUITY_CRASH: {
    id: 'EQUITY_CRASH',
    name: '2008-Style Equity Crash',
    description: 'Major equity market correction similar to 2008 financial crisis',
    severity: 'EXTREME',
    category: 'EQUITY',
    shocks: {
      spotShocks: {
        'SPY': -35,
        'QQQ': -40,
        'IWM': -45,
        'AAPL': -30,
        'MSFT': -25,
        'GOOGL': -35,
        'AMZN': -40,
        'TSLA': -50,
        'NVDA': -45,
        'META': -40
      },
      volShocks: {
        'SPY': 0.15,
        'QQQ': 0.18,
        'AAPL': 0.20,
        'TSLA': 0.25
      }
    },
    historicalEvent: {
      date: 'September 2008',
      description: 'Lehman Brothers collapse and subsequent financial crisis'
    }
  },

  EQUITY_CORRECTION: {
    id: 'EQUITY_CORRECTION',
    name: 'Moderate Equity Correction',
    description: '10-15% equity market correction with elevated volatility',
    severity: 'MEDIUM',
    category: 'EQUITY',
    shocks: {
      spotShocks: {
        'SPY': -12,
        'QQQ': -15,
        'IWM': -18,
        'AAPL': -10,
        'MSFT': -8,
        'GOOGL': -12,
        'AMZN': -15,
        'TSLA': -20,
        'NVDA': -18,
        'META': -15
      },
      volShocks: {
        'SPY': 0.08,
        'QQQ': 0.10,
        'AAPL': 0.12,
        'TSLA': 0.15
      }
    }
  },

  // Volatility scenarios
  VOL_SPIKE: {
    id: 'VOL_SPIKE',
    name: 'Volatility Spike',
    description: 'Sharp increase in implied volatility across all assets',
    severity: 'HIGH',
    category: 'VOL',
    shocks: {
      volShocks: {
        'SPY': 0.12,
        'QQQ': 0.15,
        'IWM': 0.18,
        'AAPL': 0.20,
        'MSFT': 0.15,
        'GOOGL': 0.18,
        'AMZN': 0.20,
        'TSLA': 0.25,
        'NVDA': 0.22,
        'META': 0.20,
        'EURUSD': 0.05,
        'GBPUSD': 0.06
      }
    }
  },

  VOL_COLLAPSE: {
    id: 'VOL_COLLAPSE',
    name: 'Volatility Collapse',
    description: 'Sharp decrease in implied volatility (pre-crisis calm)',
    severity: 'MEDIUM',
    category: 'VOL',
    shocks: {
      volShocks: {
        'SPY': -0.08,
        'QQQ': -0.10,
        'AAPL': -0.12,
        'TSLA': -0.15
      }
    }
  },

  // Interest rate scenarios
  RATES_SHOCK: {
    id: 'RATES_SHOCK',
    name: 'Interest Rate Shock',
    description: 'Sudden 200bp increase in interest rates across all currencies',
    severity: 'HIGH',
    category: 'RATES',
    shocks: {
      rateShocks: {
        'USD': 200,
        'EUR': 150,
        'GBP': 200,
        'JPY': 100,
        'CHF': 150
      }
    }
  },

  RATES_CUT: {
    id: 'RATES_CUT',
    name: 'Emergency Rate Cuts',
    description: 'Central bank emergency rate cuts to near zero',
    severity: 'HIGH',
    category: 'RATES',
    shocks: {
      rateShocks: {
        'USD': -400,
        'EUR': -300,
        'GBP': -350,
        'JPY': -50,
        'CHF': -100
      }
    }
  },

  // FX scenarios
  USD_STRENGTH: {
    id: 'USD_STRENGTH',
    name: 'USD Strength Rally',
    description: 'Strong USD appreciation against major currencies',
    severity: 'MEDIUM',
    category: 'FX',
    shocks: {
      fxShocks: {
        'EURUSD': -8,
        'GBPUSD': -10,
        'USDJPY': 12,
        'USDCHF': 6,
        'USDCAD': 5
      }
    }
  },

  BREXIT_REPEAT: {
    id: 'BREXIT_REPEAT',
    name: 'Brexit-Style Event',
    description: 'Major political uncertainty causing GBP volatility',
    severity: 'HIGH',
    category: 'FX',
    shocks: {
      fxShocks: {
        'GBPUSD': -15
      },
      volShocks: {
        'GBPUSD': 0.10
      }
    },
    historicalEvent: {
      date: 'June 2016',
      description: 'Brexit referendum result'
    }
  },

  // Multi-factor scenarios
  COVID_REPEAT: {
    id: 'COVID_REPEAT',
    name: 'COVID-19 Style Pandemic',
    description: 'Global pandemic scenario with market lockdowns',
    severity: 'EXTREME',
    category: 'MULTI_FACTOR',
    shocks: {
      spotShocks: {
        'SPY': -35,
        'QQQ': -30,
        'IWM': -45,
        'AAPL': -25,
        'MSFT': -20,
        'GOOGL': -30,
        'AMZN': 5, // Beneficiary
        'TSLA': -40,
        'NVDA': -25,
        'META': -35
      },
      volShocks: {
        'SPY': 0.25,
        'QQQ': 0.28,
        'AAPL': 0.30,
        'TSLA': 0.35
      },
      rateShocks: {
        'USD': -150,
        'EUR': -100,
        'GBP': -125
      }
    },
    historicalEvent: {
      date: 'March 2020',
      description: 'COVID-19 pandemic market crash'
    }
  },

  CHINA_CRISIS: {
    id: 'CHINA_CRISIS',
    name: 'China Economic Crisis',
    description: 'Major Chinese economic slowdown affecting global markets',
    severity: 'HIGH',
    category: 'MULTI_FACTOR',
    shocks: {
      spotShocks: {
        'SPY': -20,
        'QQQ': -25,
        'AAPL': -30, // High China exposure
        'TSLA': -35, // High China exposure
        'NVDA': -28
      },
      volShocks: {
        'SPY': 0.10,
        'QQQ': 0.12,
        'AAPL': 0.15,
        'TSLA': 0.18
      }
    }
  },

  FLASH_CRASH: {
    id: 'FLASH_CRASH',
    name: 'Flash Crash Event',
    description: 'Sudden algorithmic-driven market crash with quick recovery',
    severity: 'HIGH',
    category: 'MULTI_FACTOR',
    shocks: {
      spotShocks: {
        'SPY': -10,
        'QQQ': -12,
        'IWM': -15
      },
      volShocks: {
        'SPY': 0.20,
        'QQQ': 0.25,
        'IWM': 0.30
      }
    },
    historicalEvent: {
      date: 'May 2010',
      description: 'Flash crash caused by algorithmic trading'
    }
  },

  // Commodity scenarios
  OIL_SHOCK: {
    id: 'OIL_SHOCK',
    name: 'Oil Price Shock',
    description: 'Major oil price disruption affecting energy and inflation',
    severity: 'MEDIUM',
    category: 'MULTI_FACTOR',
    shocks: {
      spotShocks: {
        'USO': 50,
        'SPY': -8,
        'QQQ': -5
      },
      rateShocks: {
        'USD': 100,
        'EUR': 75
      }
    }
  },

  GOLD_RUSH: {
    id: 'GOLD_RUSH',
    name: 'Safe Haven Rush',
    description: 'Flight to quality with gold and bond rally',
    severity: 'LOW',
    category: 'MULTI_FACTOR',
    shocks: {
      spotShocks: {
        'GLD': 25,
        'SLV': 30,
        'SPY': -5,
        'QQQ': -8
      },
      rateShocks: {
        'USD': -50,
        'EUR': -75,
        'GBP': -50
      }
    }
  }
};

/**
 * Get scenarios by category
 */
export function getScenariosByCategory(category: Scenario['category']): Scenario[] {
  return Object.values(PREDEFINED_SCENARIOS).filter(s => s.category === category);
}

/**
 * Get scenarios by severity
 */
export function getScenariosBySeverity(severity: Scenario['severity']): Scenario[] {
  return Object.values(PREDEFINED_SCENARIOS).filter(s => s.severity === severity);
}

/**
 * Apply scenario shocks to market data
 */
export function applyScenarioShocks(baseMarket: any, scenario: Scenario): any {
  const stressedMarket = JSON.parse(JSON.stringify(baseMarket)); // Deep clone
  
  // Apply spot shocks
  if (scenario.shocks.spotShocks) {
    stressedMarket.spots.forEach((spot: any) => {
      const shock = scenario.shocks.spotShocks?.[spot.ticker];
      if (shock !== undefined) {
        spot.spot *= (1 + shock / 100);
        spot.bid *= (1 + shock / 100);
        spot.ask *= (1 + shock / 100);
      }
    });
  }
  
  // Apply volatility shocks
  if (scenario.shocks.volShocks) {
    stressedMarket.volSurfaces.forEach((surface: any) => {
      const shock = scenario.shocks.volShocks?.[surface.ticker];
      if (shock !== undefined) {
        surface.atmVol += shock;
        surface.points.forEach((point: any) => {
          point.impliedVol += shock;
        });
      }
    });
  }
  
  // Apply rate shocks
  if (scenario.shocks.rateShocks) {
    stressedMarket.rateCurves.forEach((curve: any) => {
      const shock = scenario.shocks.rateShocks?.[curve.currency];
      if (shock !== undefined) {
        curve.points.forEach((point: any) => {
          point.rate += shock / 10000; // Convert bp to decimal
        });
      }
    });
  }
  
  return stressedMarket;
}

/**
 * Scenario analysis utilities
 */
export const ScenarioUtils = {
  /**
   * Create custom scenario
   */
  createCustomScenario(
    name: string,
    description: string,
    shocks: Scenario['shocks'],
    severity: Scenario['severity'] = 'MEDIUM'
  ): Scenario {
    return {
      id: `custom_${Date.now()}`,
      name,
      description,
      severity,
      category: 'MULTI_FACTOR',
      shocks
    };
  },

  /**
   * Combine multiple scenarios
   */
  combineScenarios(scenarios: Scenario[], weights: number[]): Scenario {
    if (scenarios.length !== weights.length) {
      throw new Error('Scenarios and weights arrays must have same length');
    }

    const combinedShocks: Scenario['shocks'] = {};
    
    // Combine spot shocks
    const allSpotTickers = new Set<string>();
    scenarios.forEach(s => {
      if (s.shocks.spotShocks) {
        Object.keys(s.shocks.spotShocks).forEach(ticker => allSpotTickers.add(ticker));
      }
    });
    
    combinedShocks.spotShocks = {};
    allSpotTickers.forEach(ticker => {
      let weightedShock = 0;
      scenarios.forEach((scenario, i) => {
        const shock = scenario.shocks.spotShocks?.[ticker] || 0;
        weightedShock += shock * weights[i];
      });
      combinedShocks.spotShocks![ticker] = weightedShock;
    });

    // Similar logic for vol and rate shocks...
    
    return {
      id: `combined_${Date.now()}`,
      name: 'Combined Scenario',
      description: `Weighted combination of ${scenarios.length} scenarios`,
      severity: 'MEDIUM',
      category: 'MULTI_FACTOR',
      shocks: combinedShocks
    };
  },

  /**
   * Scale scenario by factor
   */
  scaleScenario(scenario: Scenario, factor: number): Scenario {
    const scaledShocks: Scenario['shocks'] = {};
    
    if (scenario.shocks.spotShocks) {
      scaledShocks.spotShocks = {};
      Object.entries(scenario.shocks.spotShocks).forEach(([ticker, shock]) => {
        scaledShocks.spotShocks![ticker] = shock * factor;
      });
    }
    
    if (scenario.shocks.volShocks) {
      scaledShocks.volShocks = {};
      Object.entries(scenario.shocks.volShocks).forEach(([ticker, shock]) => {
        scaledShocks.volShocks![ticker] = shock * factor;
      });
    }
    
    if (scenario.shocks.rateShocks) {
      scaledShocks.rateShocks = {};
      Object.entries(scenario.shocks.rateShocks).forEach(([currency, shock]) => {
        scaledShocks.rateShocks![currency] = shock * factor;
      });
    }

    return {
      ...scenario,
      id: `${scenario.id}_scaled_${factor}`,
      name: `${scenario.name} (${factor}x)`,
      shocks: scaledShocks
    };
  }
};
