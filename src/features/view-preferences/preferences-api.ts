'use client';

import { z } from 'zod';
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { browserHttp } from '@/lib/api/client';

const money = z
  .string()
  .regex(/^\d+(?:\.\d{1,2})?$/)
  .refine((v) => Number(v) <= 999999999.99);
export const orderPreferencesSchema = z.object({
  default_order_type: z.enum([
    'market',
    'limit',
    'stop',
    'stop_limit',
    'trailing_stop',
  ]),
  daily_order_limit: z.number().int().min(1).max(1000),
  high_order_threshold_usd: money.refine((v) => Number(v) > 0),
  extra_confirmation: z.boolean(),
});
export const portfolioPreferencesSchema = z.object({
  view_type: z.enum(['table', 'cards', 'chart']),
  sort_by: z.enum(['symbol', 'market_value', 'gain_loss', 'allocation']),
  sort_direction: z.enum(['asc', 'desc']),
  hide_threshold: money,
});
export type OrderPreferences = z.infer<typeof orderPreferencesSchema>;
export type PortfolioPreferences = z.infer<typeof portfolioPreferencesSchema>;
export const preferenceKey = (kind: 'orders' | 'portfolio') =>
  ['view-preferences', kind] as const;
export function useOrderPreferences() {
  return useQuery({
    queryKey: preferenceKey('orders'),
    queryFn: ({ signal }) =>
      browserHttp.request({
        path: '/api/v1/users/preferences/orders',
        signal,
        response: 'json',
        parse: orderPreferencesSchema.parse,
      }),
    retry: false,
    staleTime: 60_000,
  });
}
export function usePortfolioPreferences() {
  return useQuery({
    queryKey: preferenceKey('portfolio'),
    queryFn: ({ signal }) =>
      browserHttp.request({
        path: '/api/v1/users/preferences/portfolio',
        signal,
        response: 'json',
        parse: portfolioPreferencesSchema.parse,
      }),
    retry: false,
    staleTime: 60_000,
  });
}
export function saveOrderPreferences(body: OrderPreferences) {
  return browserHttp.request({
    path: '/api/v1/users/preferences/orders',
    method: 'PUT',
    body: orderPreferencesSchema.parse(body),
    response: 'json',
    parse: orderPreferencesSchema.parse,
  });
}
function savePortfolioPreferences(body: PortfolioPreferences) {
  return browserHttp.request({
    path: '/api/v1/users/preferences/portfolio',
    method: 'PUT',
    body: portfolioPreferencesSchema.parse(body),
    response: 'json',
    parse: portfolioPreferencesSchema.parse,
  });
}

const portfolioMutationKey = ['save-view-preferences', 'portfolio'] as const;

export function useSavePortfolioPreferences() {
  const client = useQueryClient();
  const key = preferenceKey('portfolio');
  const saving = useIsMutating({ mutationKey: portfolioMutationKey }) > 0;
  const mutation = useMutation({
    mutationKey: portfolioMutationKey,
    scope: { id: 'portfolio-preferences' },
    mutationFn: async (changes: Partial<PortfolioPreferences>) => {
      await client.cancelQueries({ queryKey: key });
      const current = client.getQueryData<PortfolioPreferences>(key);
      return savePortfolioPreferences(
        portfolioPreferencesSchema.parse({ ...current, ...changes }),
      );
    },
    onSuccess: async (saved) => {
      client.setQueryData(key, saved);
      await client.invalidateQueries({ queryKey: ['portfolio', 'positions'] });
    },
  });
  return { save: mutation.mutateAsync, saving };
}
