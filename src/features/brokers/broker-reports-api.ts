'use client';

import { z } from 'zod';
import { browserHttp } from '@/lib/api/client';
import { pageSchema, positionsSchema } from './brokers-schemas';

const periodSchema = z.object({ from: z.iso.date(), to: z.iso.date() });
const timestamp = z.iso.datetime({ offset: true });
const reportSummary = z.object({
  id: z.uuid(),
  owner_id: z.uuid(),
  owner_role: z.enum(['broker', 'investor']),
  type: z.enum(['broker', 'on_demand', 'daily_summary', 'monthly']),
  period: periodSchema,
  positions_as_of: timestamp,
  generated_at: timestamp,
  notified_at: timestamp.nullable(),
});
// The report snapshot serializes Python decimals as strings, including 1E-9.
const decimal = z
  .string()
  .regex(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/)
  .refine((value) => Number.isFinite(Number(value)));
const amounts = z.object({
  market_value: decimal,
  cost_basis: decimal,
  volume: decimal,
  realized_pnl: z.object({ gross: decimal, net: decimal }),
  unrealized_pnl: decimal,
  commissions: decimal,
  profitability: decimal.nullable(),
});
const investorContent = amounts.extend({
  positions_as_of: timestamp,
  positions: positionsSchema.shape.positions,
  executions: z.array(
    z.object({
      execution_id: z.string(),
      symbol: z.string(),
      side: z.enum(['buy', 'sell']),
      qty: decimal,
      price: decimal,
      executed_at: timestamp,
      commission: decimal,
    }),
  ),
});
const brokerContent = z.object({
  clients: z.array(
    investorContent.extend({
      investor_id: z.uuid(),
      commissions_attributed: decimal,
    }),
  ),
  totals: amounts.extend({
    commissions_attributed: decimal,
    client_count: z.number().int().nonnegative(),
  }),
});
const brokerReport = reportSummary.extend({
  owner_role: z.literal('broker'),
  type: z.literal('broker'),
  content: brokerContent,
});
const investorReport = reportSummary.extend({
  owner_role: z.literal('investor'),
  content: investorContent,
});

export type BrokerReport = z.infer<typeof brokerReport>;
export type InvestorReport = z.infer<typeof investorReport>;
export type ReportAmounts = z.infer<typeof amounts>;
export type InvestorReportContent = z.infer<typeof investorContent>;

const root = '/api/v1/portfolio/broker';
const reportsPage = pageSchema(brokerReport.omit({ content: true }));

export function listBrokerReports(cursor: string, signal: AbortSignal) {
  return browserHttp.request({
    path: root + '/reports',
    query: { page_size: '10', ...(cursor ? { cursor } : {}) },
    signal,
    response: 'json',
    parse: reportsPage.parse,
  });
}

export function createBrokerReport(from: string, to: string) {
  return browserHttp.request({
    path: root + '/reports',
    method: 'POST',
    body: periodSchema.parse({ from, to }),
    timeoutMs: 60000,
    response: 'json',
    parse: brokerReport.parse,
  });
}

export function getBrokerReport(reportId: string, signal: AbortSignal) {
  return browserHttp.request({
    path: root + '/reports/' + z.uuid().parse(reportId),
    signal,
    response: 'json',
    parse: brokerReport.parse,
  });
}

export function getClientReport(
  investorId: string,
  reportId: string,
  signal: AbortSignal,
) {
  return browserHttp.request({
    path:
      root +
      '/clients/' +
      z.uuid().parse(investorId) +
      '/reports/' +
      z.uuid().parse(reportId),
    signal,
    response: 'json',
    parse: investorReport.parse,
  });
}
