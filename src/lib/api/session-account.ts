'use client';

import { z } from 'zod';
import { browserHttp } from './client';

export const userProfileSchema = z.object({
  user_id: z.string(),
  first_names: z.string(),
  last_names: z.string(),
  email: z.string(),
  phone: z.string(),
  country: z.string(),
  account_status: z.string(),
  registered_at: z.string(),
  contracted_plan: z.string().nullable().optional(),
  is_premium: z.boolean(),
  broker_requested: z.boolean().optional(),
  associated_broker: z
    .union([
      z.string(),
      z.object({
        id: z.string(),
        name: z.string(),
        firm_name: z.string(),
        since: z.string(),
      }),
    ])
    .nullable()
    .optional(),
  roles: z.array(z.string()),
  kyc_status: z.string().nullable(),
  kyc_status_unavailable: z.boolean(),
  interests: z.array(z.string()),
  investor_level: z.string().nullable(),
  mfa_enrolled: z.boolean(),
});

export type UserProfile = z.infer<typeof userProfileSchema>;

const personalProfileSchema = userProfileSchema.pick({
  first_names: true,
  last_names: true,
  phone: true,
  country: true,
});
export type PersonalProfile = z.infer<typeof personalProfileSchema>;
export function updatePersonalProfile(body: Partial<PersonalProfile>) {
  return browserHttp.request({
    path: '/api/v1/users/me',
    method: 'PATCH',
    body,
    response: 'json',
    parse: personalProfileSchema.parse,
  });
}
export function getCurrentUser(signal: AbortSignal) {
  return browserHttp.request({
    path: '/api/v1/users/me',
    response: 'json',
    signal,
    parse: userProfileSchema.parse,
  });
}

export function logoutCurrentSession() {
  return browserHttp.request({
    path: '/api/v1/auth/logout',
    method: 'POST',
    response: 'empty',
  });
}
