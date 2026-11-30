import { browserHttp } from '@/lib/api/client';
import { z } from 'zod';

/**
 * Public interest catalog (RFP-08). The backend owns the canonical values:
 * `markets` are Market codes and `sectors` are instrument sectors. A value is
 * only valid if the backend returns it, so the UI must never invent one.
 */
export const interestOptionsQueryKey = ['users', 'interest-options'] as const;

const interestOptionsSchema = z.object({
  markets: z.array(z.string()),
  sectors: z.array(z.string()),
});

export type InterestOptions = z.infer<typeof interestOptionsSchema>;

export function getInterestOptions(
  signal: AbortSignal,
): Promise<InterestOptions> {
  return browserHttp.request({
    path: '/api/v1/auth/interest-options',
    signal,
    response: 'json',
    parse: interestOptionsSchema.parse,
  });
}
