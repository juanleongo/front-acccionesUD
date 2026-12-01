'use client';

import { z } from 'zod';
import { browserHttp } from '@/lib/api/client';

const acceptedSchema = z.object({ status: z.literal('accepted') });

export function requestPasswordReset(email: string) {
  return browserHttp.request({
    path: '/api/v1/auth/password-reset',
    method: 'POST',
    response: 'json',
    body: { email },
    parse: acceptedSchema.parse,
  });
}

export function confirmPasswordReset(body: {
  token: string;
  new_password: string;
  confirm_password: string;
}) {
  return browserHttp.request({
    path: '/api/v1/auth/password-reset/confirm',
    method: 'POST',
    response: 'empty',
    body,
  });
}
