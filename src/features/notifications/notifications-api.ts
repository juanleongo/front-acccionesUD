import { z } from 'zod';
import { browserHttp } from '@/lib/api/client';

export const eventNames = [
  'market_open',
  'market_close',
  'proposals',
  'approval_requests',
  'price_changes',
  'execution_confirmations',
  'daily_summary',
  'balance_changes',
  'order_executions',
  'order_updates',
  'broker_link_updates',
  'proposal_updates',
  'market_schedule_changes',
] as const;
export const channelNames = ['in_app', 'email', 'sms', 'telegram'] as const;
const noticeSchema = z.object({
  id: z.string(),
  event_type: z.string(),
  payload: z.record(z.string(), z.unknown()),
  created_at: z.string().datetime({ offset: true }),
  title: z.string().optional(),
  body: z.string().optional(),
  severity: z.enum(['info', 'success', 'warning', 'error']).optional(),
  action_url: z.string().nullable().optional(),
});
const preferenceSchema = z.object({
  event_type: z.enum(eventNames),
  channel: z.enum(channelNames),
  enabled: z.boolean(),
});
export const preferencesSchema = z.object({
  preferences: z.array(preferenceSchema),
});
const telegramSchema = z.object({ chat_id: z.string().max(100).nullable() });
export type Notice = z.infer<typeof noticeSchema>;
export type Preference = z.infer<typeof preferenceSchema>;
export function fetchNotices(signal?: AbortSignal) {
  return browserHttp.request({
    path: '/api/v1/notifications',
    query: { page_size: '100' },
    response: 'json',
    parse: z.array(noticeSchema).parse,
    ...(signal ? { signal } : {}),
  });
}
export function fetchPreferences(signal?: AbortSignal) {
  return browserHttp.request({
    path: '/api/v1/users/preferences/channels',
    response: 'json',
    parse: preferencesSchema.parse,
    ...(signal ? { signal } : {}),
  });
}
export function savePreferences(preferences: Preference[]) {
  return browserHttp.request({
    path: '/api/v1/users/preferences/channels',
    method: 'PUT',
    body: preferencesSchema.parse({ preferences }),
    response: 'json',
    parse: preferencesSchema.parse,
  });
}
export function saveTelegram(chatId: string | null) {
  return browserHttp.request({
    path: '/api/v1/users/me/telegram',
    method: 'PUT',
    body: telegramSchema.parse({ chat_id: chatId }),
    response: 'json',
    parse: telegramSchema.parse,
  });
}
export function fetchTelegram(signal?: AbortSignal) {
  return browserHttp.request({
    path: '/api/v1/users/me/telegram',
    response: 'json',
    parse: telegramSchema.parse,
    ...(signal ? { signal } : {}),
  });
}
