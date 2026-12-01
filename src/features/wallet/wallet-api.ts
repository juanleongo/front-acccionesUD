'use client';

import { formatPersonName } from '@/lib/format-person-name';
import { z } from 'zod';
import { browserHttp } from '@/lib/api/client';
import type { LedgerTransaction, WalletBalance } from './wallet-types';

const decimal = z
  .string()
  .trim()
  .regex(/^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i)
  .transform(Number)
  .refine(Number.isFinite);

const balanceOutSchema = z.object({
  status: z.string(),
  currency: z.literal('USD'),
  cash: decimal.nullable(),
  cash_withdrawable: decimal.nullable(),
  buying_power: decimal.nullable(),
  equity: decimal.nullable(),
  portfolio_value: decimal.nullable(),
  long_market_value: decimal.nullable(),
  retrieved_at: z.string(),
  unavailable: z.boolean(),
});

const bankOutSchema = z.object({
  id: z.string(),
  alpaca_relationship_id: z.string(),
  owner_name: z.string(),
  account_type: z.string(),
  account_last4: z.string(),
  status: z.string(),
  created_at: z.string(),
});

const transferOutSchema = z.object({
  id: z.string(),
  alpaca_transfer_id: z.string(),
  bank_relationship_id: z.string(),
  direction: z.enum(['INCOMING', 'OUTGOING']),
  amount: z.string().refine((v) => decimal.safeParse(v).success),
  currency: z.literal('USD'),
  status: z.string(),
  reason: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  created_at: z.string(),
});

const transferPageSchema = z.object({
  items: z.array(transferOutSchema),
  next_cursor: z.string().nullable().optional(),
});

export async function fetchWalletBalance(
  signal?: AbortSignal,
): Promise<WalletBalance | null> {
  const data = await browserHttp.request({
    path: '/api/v1/wallet/balances',
    method: 'GET',
    response: 'json',
    parse: balanceOutSchema.parse,
    ...(signal ? { signal } : {}),
  });
  if (data.unavailable) return null;
  const { cash, cash_withdrawable } = data;
  const reserved =
    cash === null || cash_withdrawable === null
      ? null
      : Math.max(0, Number((cash - cash_withdrawable).toFixed(2)));

  return {
    currency: 'USD',
    available_balance_usd: cash_withdrawable,
    reserved_balance_usd: reserved,
    invested_equity_usd: data.long_market_value,
    total_cash_usd: cash,
    buying_power_usd: data.buying_power,
    equity_usd: data.equity,
  };
}

export async function fetchWalletTransfers(
  signal?: AbortSignal,
  filters: {
    from?: string;
    to?: string;
    direction?: string;
    cursor?: string;
  } = {},
): Promise<{ items: LedgerTransaction[]; next_cursor: string | null }> {
  const page = await browserHttp.request({
    path: '/api/v1/wallet/transfers',
    query: {
      page_size: '10',
      ...(filters.from ? { from: filters.from + 'T00:00:00-05:00' } : {}),
      ...(filters.to ? { to: filters.to + 'T23:59:59.999999-05:00' } : {}),
      ...(filters.direction ? { direction: filters.direction } : {}),
      ...(filters.cursor ? { cursor: filters.cursor } : {}),
    },
    method: 'GET',
    response: 'json',
    parse: transferPageSchema.parse,
    ...(signal ? { signal } : {}),
  });
  const items: LedgerTransaction[] = page.items.map((item) => {
    const rawAmount = Number(item.amount);
    const isIncoming = item.direction === 'INCOMING';
    const signedUsd = isIncoming ? rawAmount : -rawAmount;
    return {
      id: item.id,
      tx_type: isIncoming ? 'DEPOSIT' : 'WITHDRAWAL',
      concept:
        item.description ||
        (isIncoming ? 'Depósito de fondos (ACH)' : 'Retiro de fondos (ACH)'),
      original_currency: item.currency,
      original_amount: rawAmount,
      amount_usd: signedUsd,
      fee_usd: null,
      balance_after_usd: null,
      external_ref: item.alpaca_transfer_id || item.id.slice(0, 10),
      status: item.status,
      created_at: item.created_at,
    };
  });
  return { items, next_cursor: page.next_cursor ?? null };
}

export type BankRelationship = z.infer<typeof bankOutSchema>;
export async function fetchBanks() {
  return browserHttp.request({
    path: '/api/v1/wallet/bank-relationships',
    method: 'GET',
    response: 'json',
    parse: z.array(bankOutSchema).parse,
  });
}
export async function createBank(body: {
  account_owner_name: string;
  bank_account_type: 'CHECKING' | 'SAVINGS';
  bank_account_number: string;
  bank_routing_number: string;
}) {
  return browserHttp.request({
    path: '/api/v1/wallet/bank-relationships',
    method: 'POST',
    body: {
      ...body,
      account_owner_name: formatPersonName(body.account_owner_name),
    },
    response: 'json',
    parse: bankOutSchema.parse,
  });
}
export async function requestTransfer(
  direction: 'deposit' | 'withdrawal',
  bankId: string,
  amount: string,
  key: string,
) {
  return browserHttp.request({
    path:
      direction === 'deposit'
        ? '/api/v1/wallet/deposits'
        : '/api/v1/wallet/withdrawals',
    method: 'POST',
    headers: { 'Idempotency-Key': key },
    body: { bank_relationship_id: bankId, amount, currency: 'USD' },
    response: 'json',
    parse: transferOutSchema.parse,
  });
}
