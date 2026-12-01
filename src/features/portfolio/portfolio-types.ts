export interface PortfolioPosition {
  symbol: string;
  exchange: string;
  sector: string | null;
  qty: string;
  reserved_qty: string;
  price: string;
  price_source: 'market_data' | 'alpaca_position';
  average_cost: string;
  market_value: string;
  cost_basis: string;
  unrealized_pnl: string;
  reconciliation_mismatch: boolean;
}

export interface PortfolioPositionsData {
  positions: PortfolioPosition[];
  totals: {
    market_value: string;
    cost_basis: string;
    unrealized_pnl: string;
  };
  view_type: 'table' | 'cards' | 'chart';
  positions_as_of: string;
  currency: 'USD';
}

export interface PortfolioExecution {
  execution_id: string;
  order_id: string;
  symbol: string;
  exchange: string;
  side: 'buy' | 'sell';
  qty: string;
  price: string;
  executed_at: string;
  commission: string;
  commission_source: 'reference' | 'official';
}

export interface PortfolioShareItem {
  key: string;
  volume: string;
  percentage: string;
}

export interface PortfolioStatistics {
  execution_count: number;
  buy_count: number;
  sell_count: number;
  volume: string;
  by_market: PortfolioShareItem[];
  by_instrument: PortfolioShareItem[];
  by_sector: PortfolioShareItem[];
}

export interface PortfolioRiskProfile {
  window_days: number;
  f: string;
  c: string;
  e: string;
  t: string;
  risk_score: string | null;
  classification:
    'conservative' | 'moderate' | 'aggressive' | 'insufficient_data';
  equity_unavailable: boolean;
  metrics: {
    execution_count: number;
    executions_per_week: string;
    volume: string;
    markets: string[];
    instruments: string[];
    asset_distribution: Record<string, string>;
    window_from: string;
    window_to: string;
  };
}

export interface PortfolioReportSummary {
  id: string;
  owner_id: string;
  owner_role: 'investor' | 'broker';
  type: 'on_demand' | 'daily_summary' | 'monthly' | 'broker';
  period: {
    from: string;
    to: string;
  };
  positions_as_of: string;
  generated_at: string;
  notified_at: string | null;
  content?: Record<string, unknown> | undefined;
}
