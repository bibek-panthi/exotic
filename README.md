# Exotic Risk Management System

A production-grade Risk Management system for Exotic Options & Structured Notes trading desks.

## 🚀 Quick Start

```bash
# Install dependencies
pnpm install

# Start development server
pnpm dev

# Build for production
pnpm build

# Run tests
pnpm test

# Run E2E tests
pnpm e2e
```

## 📋 Features

### ✅ Immediate Functionality
- **Excel/CSV Upload**: Import positions and market data with mapping wizard
- **Rich Risk Analytics**: Greeks, VaR/ES, P&L attribution, scenario analysis
- **Barrier Monitoring**: Real-time distance tracking and touch probabilities
- **Hedge Suggestions**: AI-powered hedging recommendations (advisory only)
- **Modern UI**: Trader-friendly interface with dark/light mode
- **Export Capabilities**: PDF reports and CSV data exports

### 🔧 Technical Architecture
- **Monorepo Structure**: Clean separation of concerns with Turborepo
- **Risk Engine**: Standalone TypeScript library for pricing and Greeks
- **Adapter Layer**: Pluggable data sources (Excel/CSV/Yahoo/Live feeds)
- **Web Workers**: Non-blocking risk computation
- **Type Safety**: Full TypeScript with Zod schema validation

## 🏗️ Architecture

```
Exotic/
├── packages/
│   ├── shared-schemas/     # Zod schemas and TypeScript types
│   ├── risk-engine/        # Core pricing and risk computation
│   └── adapters/           # Data ingestion adapters
└── apps/
    └── web/                # Next.js 14 dashboard application
```

### Risk Engine (`packages/risk-engine`)
- **Pricing Models**: Black-Scholes, Barriers, Asian, Lookback, Basket options
- **Monte Carlo Framework**: Antithetic variates, control variates, Brownian bridge
- **Greeks Computation**: Analytical + numerical (pathwise, LRM, finite differences)
- **VaR/ES Methods**: Delta-normal, historical simulation, full revaluation
- **Scenario Analysis**: Custom shocks + historical stress scenarios

### Shared Schemas (`packages/shared-schemas`)
- **Product Taxonomy**: 70+ exotic product types with extensible registry
- **Position Schema**: Comprehensive position definition with payoff parameters
- **Market Schema**: Spot quotes, vol surfaces, rate curves, correlations
- **Risk Schema**: Greeks, P&L attribution, VaR/ES, barrier status

### Adapters (`packages/adapters`)
- **Excel Adapter**: `.xlsx` parsing with automatic column detection
- **CSV Adapter**: Flexible CSV parsing with schema validation
- **Yahoo Adapter**: Simulated market data for testing
- **Live Adapter**: Interface for future Bloomberg/Refinitiv integration

### Web Application (`apps/web`)
- **Next.js 14**: App Router with server components
- **shadcn/ui**: Modern component library with Radix UI
- **TanStack Table**: High-performance data grids
- **Zustand**: Lightweight state management
- **Framer Motion**: Smooth animations and transitions

## 📊 Supported Products

### Vanilla Options
- European, American, Bermudan
- Forward-start, Chooser, Exchange (Margrabe)

### Barrier Options
- Up/Down & In/Out barriers
- Double barriers, One-touch, No-touch
- Parisian, Window, Step barriers

### Path-Dependent Options
- Asian (arithmetic/geometric)
- Lookback (fixed/floating strike)
- Cliquet variants

### Multi-Asset Options
- Basket, Best-of, Worst-of
- Rainbow options, Spread options
- Correlation-sensitive products

### Structured Notes
- Autocallables (standard, reverse, step-down/up, phoenix)
- Range accruals, TARNs
- Reverse convertibles, Equity-linked notes

### Volatility Products
- Variance/Volatility swaps
- Corridor variance swaps
- Correlation/Covariance swaps

### FX & Quanto Products
- Dual currency notes, PRDCs
- FX TARFs, Quanto options

## 🔢 Risk Metrics

### Primary Greeks
- **Delta**: Price sensitivity to underlying moves
- **Gamma**: Delta sensitivity (convexity)
- **Theta**: Time decay
- **Rho**: Interest rate sensitivity
- **Vega**: Volatility sensitivity

### Higher-Order Greeks
- **Vanna**: Cross-gamma (Delta-Vol sensitivity)
- **Volga**: Vol-gamma (Vol-Vol sensitivity)
- **Speed**: Gamma acceleration
- **Charm**: Delta decay
- **Color**: Gamma decay

### Risk Measures
- **VaR/ES**: Value-at-Risk and Expected Shortfall
- **P&L Attribution**: Greeks-based P&L explanation
- **Stress Testing**: Historical and custom scenarios
- **Barrier Monitoring**: Distance and touch probabilities

## 📁 Sample Data

Sample files are provided in `/apps/web/public/samples/`:

- `positions.csv`: Sample exotic positions
- `quotes.csv`: Spot price data
- `volsurface.csv`: Implied volatility surfaces
- `rates.csv`: Interest rate curves

### Position CSV Format
```csv
ID,Book,Trader,Underlying,ProductType,Quantity,Sign,Strike,Maturity,Premium,PayoffParams
POS001,EQUITY_EXOTICS,JOHN_DOE,SPY,VANILLA_EU,1000,LONG,450,2024-12-20,15.50,
POS002,EQUITY_EXOTICS,JANE_SMITH,SPY,BARRIER_UP_AND_OUT,500,LONG,440,2024-12-20,8.25,"{""barriers"":[{""level"":480,""type"":""UP_AND_OUT"",""rebate"":0}]}"
```

### PayoffParams JSON Examples

**Barrier Option**:
```json
{
  "barriers": [{
    "level": 480,
    "type": "UP_AND_OUT",
    "rebate": 0,
    "monitoring": "CONTINUOUS"
  }]
}
```

**Asian Option**:
```json
{
  "averagingType": "ARITHMETIC",
  "averagingWindows": [{
    "startDate": "2024-08-01",
    "endDate": "2024-09-15",
    "frequency": "DAILY"
  }]
}
```

**Autocallable Note**:
```json
{
  "callObservations": [
    {"observationDate": "2024-07-15", "callLevel": 1.10, "couponRate": 0.08},
    {"observationDate": "2024-10-15", "callLevel": 1.08, "couponRate": 0.08}
  ],
  "protectionLevel": 0.75
}
```

## 🔌 Extending the System

### Adding New Product Types

1. **Register Product Type**:
```typescript
import { ProductTypeRegistry } from '@exotic/shared-schemas';
ProductTypeRegistry.register('MY_CUSTOM_PRODUCT');
```

2. **Implement Pricing Logic**:
```typescript
// In risk-engine/src/pricing/
export function priceCustomProduct(params: CustomParams): CustomResult {
  // Your pricing logic here
}
```

3. **Update Analytics Router**:
```typescript
// In analytics.ts
case 'MY_CUSTOM_PRODUCT':
  return priceCustomProduct(customParams);
```

### Adding Live Data Feeds

1. **Implement Adapter**:
```typescript
import { IMarketAdapter } from '@exotic/adapters';

export class BloombergAdapter implements IMarketAdapter {
  name = 'Bloomberg';
  
  async loadQuotes(symbols: string[]): Promise<Market> {
    // Bloomberg API integration
  }
  
  subscribe(symbols: string[], callback: (market: Market) => void) {
    // Real-time subscription
  }
}
```

2. **Register Adapter**:
```typescript
import { AdapterRegistry } from '@exotic/adapters';
AdapterRegistry.register('bloomberg', new BloombergAdapter());
```

### Deploying Risk Engine as Microservice

The risk engine is designed to be deployed independently:

```typescript
// Example Express.js API
import express from 'express';
import { RiskAnalytics } from '@exotic/risk-engine';

const app = express();
const analytics = new RiskAnalytics(config);

app.post('/api/risk/compute', async (req, res) => {
  const { positions, market } = req.body;
  const results = await analytics.calculatePortfolioRisk(positions, market);
  res.json(results);
});
```

## 🧪 Testing

### Unit Tests
```bash
# Run all unit tests
pnpm test

# Test specific package
pnpm --filter @exotic/risk-engine test

# Test with coverage
pnpm test:coverage
```

### E2E Tests
```bash
# Run Playwright tests
pnpm e2e

# Run with UI
pnpm e2e:ui
```

### Performance Targets
- ≤2s for 200 positions (core Greeks)
- ≤10s for 1,000 positions (full analytics)
- ≤5s for scenario analysis (10 scenarios)

## 📈 Performance Optimization

### Web Workers
Risk computation runs in Web Workers to avoid blocking the UI:

```typescript
import { computePositionRisk } from '@/lib/workers';

const results = await computePositionRisk(positions, market, config, {
  onProgress: ({ completed, total }) => {
    console.log(`Progress: ${completed}/${total}`);
  }
});
```

### Batch Processing
Large portfolios are processed in batches with progress reporting.

### Caching
- Market data caching with staleness detection
- Risk metrics caching with dependency tracking
- Computed scenario results persistence

## 🛡️ Risk Disclaimers

⚠️ **Important Notices**:

- **Advisory Only**: This system provides risk analytics and hedge suggestions for advisory purposes only. No trades are executed automatically.
- **Estimates**: All analytics are estimates and should be verified before use in production trading.
- **Barrier Monitoring**: Barrier probabilities are approximations. Monitoring frequency affects accuracy.
- **Model Risk**: Pricing models have inherent limitations. Validate results against market prices.

## 🔧 Development

### Project Structure
```
apps/web/
├── src/
│   ├── app/                # Next.js App Router pages
│   ├── components/         # React components
│   ├── lib/               # Utilities and helpers
│   ├── stores/            # Zustand state management
│   └── workers/           # Web Workers for computation
├── public/
│   └── samples/           # Sample data files
└── tests/                 # E2E tests
```

### Adding New Pages
1. Create page in `src/app/dashboard/[page]/page.tsx`
2. Add navigation item in `dashboard-nav.tsx`
3. Update routing and permissions as needed

### State Management
The application uses Zustand for state management with persistence:

```typescript
import { usePortfolioStore } from '@/stores/portfolio-store';

function MyComponent() {
  const { positions, setPositions } = usePortfolioStore();
  // Component logic
}
```

## 🚀 Deployment

### Development
```bash
pnpm dev
```
Access at http://localhost:3000

### Production Build
```bash
pnpm build
pnpm start
```

### Docker (Future)
```dockerfile
FROM node:18-alpine
# Docker configuration for containerized deployment
```

## 📚 API Reference

### Risk Engine API
```typescript
import { RiskAnalytics } from '@exotic/risk-engine';

const analytics = new RiskAnalytics(config);
const riskMetrics = await analytics.calculatePositionRisk(position, market);
```

### Adapter API
```typescript
import { ExcelAdapter } from '@exotic/adapters';

const adapter = new ExcelAdapter();
const { positions, market } = await adapter.loadFromFiles(files);
```

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open Pull Request

### Code Standards
- TypeScript strict mode
- ESLint + Prettier formatting
- Comprehensive test coverage
- Documentation for public APIs

## 📄 License

This project is proprietary software for exotic options trading desks.

## 🆘 Support

For technical support and feature requests:
- Create GitHub issues for bugs
- Use discussions for questions
- Contact the development team for enterprise support

---

**Built with ❤️ for quantitative traders and risk managers**

