'use client';

import { browserHttp } from '@/lib/api/client';

export function changePassword(body: {
  current_password: string;
  new_password: string;
  confirm_password: string;
}) {
  return browserHttp.request({
    path: '/api/v1/users/me/password',
    method: 'POST',
    response: 'empty',
    body,
  });
}
