import { expect, it, vi } from 'vitest';
vi.mock('@/lib/api/client', () => ({ browserHttp: { request: vi.fn() } }));
import { eventNames, preferencesSchema } from './notifications-api';
import { eventLabels } from './notification-labels';

// Source of truth: backend EVENT_TYPES in identity/domain/preferences.py.
const backendEvents = [
  'market_schedule_changes',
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
] as const;
const channels = ['in_app', 'email', 'sms', 'telegram'] as const;

it('acepta todas las preferencias que devuelve el backend', () => {
  const data = preferencesSchema.parse({
    preferences: backendEvents.flatMap((event_type) =>
      channels.map((channel) => ({
        event_type,
        channel,
        enabled: channel === 'in_app',
      })),
    ),
  });
  expect(data.preferences).toHaveLength(52);
  expect(
    data.preferences.some((p) => p.event_type === 'market_schedule_changes'),
  ).toBe(true);
});

it('ofrece una etiqueta para cada tipo de evento que se puede elegir', () => {
  for (const name of eventNames) {
    expect(eventLabels[name]).toBeDefined();
  }
});
