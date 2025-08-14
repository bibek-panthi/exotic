import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { Position, Market, RiskMetrics, PortfolioRisk } from '@exotic/shared-schemas';

/**
 * Portfolio state interface
 */
interface PortfolioState {
  // Data
  positions: Position[];
  market: Market | null;
  positionRisks: Record<string, RiskMetrics>;
  portfolioRisk: PortfolioRisk | null;
  
  // UI state
  selectedPositions: string[];
  isLoading: boolean;
  lastUpdate: Date | null;
  
  // Filters and views
  filters: {
    books: string[];
    traders: string[];
    productTypes: string[];
    underlyings: string[];
    maturityRange: { start: Date | null; end: Date | null };
    riskThresholds: {
      deltaMin?: number;
      deltaMax?: number;
      gammaMin?: number;
      gammaMax?: number;
      vegaMin?: number;
      vegaMax?: number;
    };
  };
  
  sortConfig: {
    field: string;
    direction: 'asc' | 'desc';
  };
  
  // Actions
  setPositions: (positions: Position[]) => void;
  addPosition: (position: Position) => void;
  updatePosition: (id: string, updates: Partial<Position>) => void;
  removePosition: (id: string) => void;
  
  setMarket: (market: Market) => void;
  updateMarketData: (updates: Partial<Market>) => void;
  
  setPositionRisk: (positionId: string, risk: RiskMetrics) => void;
  setPositionRisks: (risks: Record<string, RiskMetrics>) => void;
  setPortfolioRisk: (risk: PortfolioRisk) => void;
  
  setSelectedPositions: (ids: string[]) => void;
  togglePositionSelection: (id: string) => void;
  selectAllPositions: () => void;
  clearSelection: () => void;
  
  setLoading: (loading: boolean) => void;
  
  updateFilters: (filters: Partial<PortfolioState['filters']>) => void;
  clearFilters: () => void;
  
  setSortConfig: (field: string, direction: 'asc' | 'desc') => void;
  
  // Computed getters
  getFilteredPositions: () => Position[];
  getPositionsByBook: () => Record<string, Position[]>;
  getPositionsByTrader: () => Record<string, Position[]>;
  getPositionsByProductType: () => Record<string, Position[]>;
  getRiskSummary: () => {
    totalPositions: number;
    totalMarketValue: number;
    netDelta: number;
    netGamma: number;
    netVega: number;
    netTheta: number;
  };
}

/**
 * Create portfolio store with persistence
 */
export const usePortfolioStore = create<PortfolioState>()(
  devtools(
    persist(
      (set, get) => ({
        // Initial state
        positions: [],
        market: null,
        positionRisks: {},
        portfolioRisk: null,
        selectedPositions: [],
        isLoading: false,
        lastUpdate: null,
        
        filters: {
          books: [],
          traders: [],
          productTypes: [],
          underlyings: [],
          maturityRange: { start: null, end: null },
          riskThresholds: {}
        },
        
        sortConfig: {
          field: 'id',
          direction: 'asc'
        },

        // Actions
        setPositions: (positions) =>
          set((state) => ({
            positions,
            lastUpdate: new Date(),
            // Clear selection if positions changed
            selectedPositions: state.selectedPositions.filter(id =>
              positions.some(p => p.id === id)
            )
          })),

        addPosition: (position) =>
          set((state) => ({
            positions: [...state.positions, position],
            lastUpdate: new Date()
          })),

        updatePosition: (id, updates) =>
          set((state) => ({
            positions: state.positions.map(p =>
              p.id === id ? { ...p, ...updates } : p
            ),
            lastUpdate: new Date()
          })),

        removePosition: (id) =>
          set((state) => ({
            positions: state.positions.filter(p => p.id !== id),
            selectedPositions: state.selectedPositions.filter(sid => sid !== id),
            positionRisks: Object.fromEntries(
              Object.entries(state.positionRisks).filter(([pid]) => pid !== id)
            ),
            lastUpdate: new Date()
          })),

        setMarket: (market) =>
          set(() => ({
            market,
            lastUpdate: new Date()
          })),

        updateMarketData: (updates) =>
          set((state) => ({
            market: state.market ? { ...state.market, ...updates } : null,
            lastUpdate: new Date()
          })),

        setPositionRisk: (positionId, risk) =>
          set((state) => ({
            positionRisks: {
              ...state.positionRisks,
              [positionId]: risk
            }
          })),

        setPositionRisks: (risks) =>
          set(() => ({
            positionRisks: risks
          })),

        setPortfolioRisk: (risk) =>
          set(() => ({
            portfolioRisk: risk
          })),

        setSelectedPositions: (ids) =>
          set(() => ({
            selectedPositions: ids
          })),

        togglePositionSelection: (id) =>
          set((state) => ({
            selectedPositions: state.selectedPositions.includes(id)
              ? state.selectedPositions.filter(sid => sid !== id)
              : [...state.selectedPositions, id]
          })),

        selectAllPositions: () =>
          set((state) => ({
            selectedPositions: state.positions.map(p => p.id)
          })),

        clearSelection: () =>
          set(() => ({
            selectedPositions: []
          })),

        setLoading: (loading) =>
          set(() => ({
            isLoading: loading
          })),

        updateFilters: (newFilters) =>
          set((state) => ({
            filters: { ...state.filters, ...newFilters }
          })),

        clearFilters: () =>
          set(() => ({
            filters: {
              books: [],
              traders: [],
              productTypes: [],
              underlyings: [],
              maturityRange: { start: null, end: null },
              riskThresholds: {}
            }
          })),

        setSortConfig: (field, direction) =>
          set(() => ({
            sortConfig: { field, direction }
          })),

        // Computed getters
        getFilteredPositions: () => {
          const state = get();
          let filtered = [...state.positions];

          // Apply filters
          if (state.filters.books.length > 0) {
            filtered = filtered.filter(p => state.filters.books.includes(p.book));
          }

          if (state.filters.traders.length > 0) {
            filtered = filtered.filter(p => state.filters.traders.includes(p.trader));
          }

          if (state.filters.productTypes.length > 0) {
            filtered = filtered.filter(p => state.filters.productTypes.includes(p.productType));
          }

          if (state.filters.underlyings.length > 0) {
            filtered = filtered.filter(p => state.filters.underlyings.includes(p.underlying.ticker));
          }

          if (state.filters.maturityRange.start) {
            filtered = filtered.filter(p => p.maturity >= state.filters.maturityRange.start!);
          }

          if (state.filters.maturityRange.end) {
            filtered = filtered.filter(p => p.maturity <= state.filters.maturityRange.end!);
          }

          // Apply risk thresholds
          const { riskThresholds } = state.filters;
          if (Object.keys(riskThresholds).length > 0) {
            filtered = filtered.filter(p => {
              const risk = state.positionRisks[p.id];
              if (!risk) return true;

              const delta = Math.abs(risk.primaryGreeks.delta * p.quantity);
              const gamma = Math.abs(risk.primaryGreeks.gamma * p.quantity);
              const vega = Math.abs(risk.primaryGreeks.vega * p.quantity);

              if (riskThresholds.deltaMin !== undefined && delta < riskThresholds.deltaMin) return false;
              if (riskThresholds.deltaMax !== undefined && delta > riskThresholds.deltaMax) return false;
              if (riskThresholds.gammaMin !== undefined && gamma < riskThresholds.gammaMin) return false;
              if (riskThresholds.gammaMax !== undefined && gamma > riskThresholds.gammaMax) return false;
              if (riskThresholds.vegaMin !== undefined && vega < riskThresholds.vegaMin) return false;
              if (riskThresholds.vegaMax !== undefined && vega > riskThresholds.vegaMax) return false;

              return true;
            });
          }

          // Apply sorting
          const { field, direction } = state.sortConfig;
          filtered.sort((a, b) => {
            let aValue: any;
            let bValue: any;

            // Handle nested field access
            if (field.includes('.')) {
              const keys = field.split('.');
              aValue = keys.reduce((obj, key) => (obj as any)?.[key], a);
              bValue = keys.reduce((obj, key) => (obj as any)?.[key], b);
            } else {
              aValue = (a as any)[field];
              bValue = (b as any)[field];
            }

            // Handle different data types
            if (typeof aValue === 'string' && typeof bValue === 'string') {
              return direction === 'asc' 
                ? aValue.localeCompare(bValue)
                : bValue.localeCompare(aValue);
            }

            if (aValue instanceof Date && bValue instanceof Date) {
              return direction === 'asc'
                ? aValue.getTime() - bValue.getTime()
                : bValue.getTime() - aValue.getTime();
            }

            // Numeric comparison
            const numA = Number(aValue) || 0;
            const numB = Number(bValue) || 0;
            
            return direction === 'asc' ? numA - numB : numB - numA;
          });

          return filtered;
        },

        getPositionsByBook: () => {
          const positions = get().getFilteredPositions();
          return positions.reduce((acc, position) => {
            if (!acc[position.book]) {
              acc[position.book] = [];
            }
            acc[position.book].push(position);
            return acc;
          }, {} as Record<string, Position[]>);
        },

        getPositionsByTrader: () => {
          const positions = get().getFilteredPositions();
          return positions.reduce((acc, position) => {
            if (!acc[position.trader]) {
              acc[position.trader] = [];
            }
            acc[position.trader].push(position);
            return acc;
          }, {} as Record<string, Position[]>);
        },

        getPositionsByProductType: () => {
          const positions = get().getFilteredPositions();
          return positions.reduce((acc, position) => {
            if (!acc[position.productType]) {
              acc[position.productType] = [];
            }
            acc[position.productType].push(position);
            return acc;
          }, {} as Record<string, Position[]>);
        },

        getRiskSummary: () => {
          const state = get();
          const positions = state.getFilteredPositions();
          
          let totalMarketValue = 0;
          let netDelta = 0;
          let netGamma = 0;
          let netVega = 0;
          let netTheta = 0;

          positions.forEach(position => {
            const risk = state.positionRisks[position.id];
            if (risk) {
              totalMarketValue += risk.marketValue;
              netDelta += risk.primaryGreeks.delta * position.quantity;
              netGamma += risk.primaryGreeks.gamma * position.quantity;
              netVega += risk.primaryGreeks.vega * position.quantity;
              netTheta += risk.primaryGreeks.theta * position.quantity;
            }
          });

          return {
            totalPositions: positions.length,
            totalMarketValue,
            netDelta,
            netGamma,
            netVega,
            netTheta
          };
        }
      }),
      {
        name: 'portfolio-store',
        // Only persist certain fields
        partialize: (state) => ({
          positions: state.positions,
          filters: state.filters,
          sortConfig: state.sortConfig
        })
      }
    ),
    { name: 'portfolio-store' }
  )
);

/**
 * Selectors for performance optimization
 */
export const usePositions = () => usePortfolioStore(state => state.positions);
export const useFilteredPositions = () => usePortfolioStore(state => state.getFilteredPositions());
export const useMarket = () => usePortfolioStore(state => state.market);
export const usePositionRisks = () => usePortfolioStore(state => state.positionRisks);
export const usePortfolioRisk = () => usePortfolioStore(state => state.portfolioRisk);
export const useSelectedPositions = () => usePortfolioStore(state => state.selectedPositions);
export const useIsLoading = () => usePortfolioStore(state => state.isLoading);
export const useFilters = () => usePortfolioStore(state => state.filters);
export const useRiskSummary = () => usePortfolioStore(state => state.getRiskSummary());

