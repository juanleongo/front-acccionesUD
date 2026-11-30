import { eventNames, type Preference } from './notifications-api';

export type NotificationAudience = 'account' | 'administration';

const administrationEvents = [
  'market_open',
  'market_close',
  'market_schedule_changes',
] as const satisfies readonly Preference['event_type'][];

/** Controls editable preferences only; the account inbox remains complete. */
export function preferenceEvents(audience: NotificationAudience) {
  return audience === 'administration' ? administrationEvents : eventNames;
}
