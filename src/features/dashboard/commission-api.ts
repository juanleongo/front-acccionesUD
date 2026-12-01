import { z } from 'zod';
import { browserHttp } from '@/lib/api/client';

const decimal = z
  .string()
  .regex(/^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i)
  .refine((value) => Number.isFinite(Number(value)));
const responseSchema = z.object({
  totals: z.object({
    commission: decimal,
    platform_share: decimal,
    broker_share: decimal,
    complete: z.boolean(),
  }),
});

export function fetchCommissionTotals(
  from: string,
  to: string,
  signal: AbortSignal,
) {
  return browserHttp.request({
    path: '/api/v1/commissions',
    query: { from, to, page_size: '1' },
    signal,
    response: 'json',
    parse: responseSchema.parse,
  });
}
