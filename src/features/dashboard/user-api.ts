import { z } from 'zod';
import { browserHttp } from '@/lib/api/client';

export {
  userProfileSchema,
  getCurrentUser,
  logoutCurrentSession,
  updatePersonalProfile,
  type UserProfile,
  type PersonalProfile,
} from '@/lib/api/session-account';

export {
  getInterestOptions,
  interestOptionsQueryKey,
  type InterestOptions,
} from '@/features/interests';

export const interestsInSchema = z.object({
  interests: z.array(z.string().min(1).max(50)).min(1).max(20),
  level: z.enum(['beginner', 'experienced']),
});

export type InterestsIn = z.infer<typeof interestsInSchema>;

export function updateUserInterests(body: InterestsIn) {
  return browserHttp.request({
    path: '/api/v1/users/me/interests',
    method: 'PUT',
    response: 'json',
    body,
    parse: interestsInSchema.parse,
  });
}

export const kycStatusSchema = z.object({
  has_account: z.boolean(),
  status: z.string().nullable(),
  status_updated_at: z.string().nullable().optional(),
  can_trade: z.boolean().optional(),
  stale: z.boolean().optional(),
});

export type KycStatus = z.infer<typeof kycStatusSchema>;

export function fetchKycStatus(signal?: AbortSignal) {
  return browserHttp.request({
    path: '/api/v1/kyc/status',
    method: 'GET',
    response: 'json',
    parse: kycStatusSchema.parse,
    ...(signal ? { signal } : {}),
  });
}

export function submitKycApplication(body: Record<string, unknown>) {
  return browserHttp.request({
    path: '/api/v1/kyc/account',
    method: 'POST',
    body,
    response: 'json',
    parse: z.object({ alpaca_account_id: z.string(), status: z.string() })
      .parse,
  });
}
