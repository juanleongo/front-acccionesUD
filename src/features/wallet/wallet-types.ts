export type CurrencyCode = 'USD' | 'COP' | 'EUR' | 'GBP';

export type LedgerTxType =
  | 'DEPOSIT'
  | 'WITHDRAWAL'
  | 'ORDER_RESERVATION'
  | 'ORDER_RELEASE'
  | 'TRADE_SETTLEMENT'
  | 'COMMISSION';

export interface WalletBalance {
  currency: 'USD';
  available_balance_usd: number | null;
  reserved_balance_usd: number | null;
  invested_equity_usd: number | null;
  equity_usd: number | null;
  total_cash_usd: number | null;
  buying_power_usd: number | null;
}

export interface LedgerTransaction {
  id: string;
  tx_type: LedgerTxType;
  concept: string;
  original_currency: CurrencyCode;
  original_amount: number;
  amount_usd: number;
  fee_usd: number | null;
  balance_after_usd: number | null;
  external_ref: string;
  status: string;
  created_at: string;
}
