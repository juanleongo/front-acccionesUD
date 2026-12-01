import { formatPersonName } from '@/lib/format-person-name';
import { z } from 'zod';

export type RegistrationKind = 'investor' | 'broker';

export function registrationPath(kind: RegistrationKind) {
  return kind === 'broker'
    ? '/api/v1/auth/register/broker'
    : '/api/v1/auth/register';
}

export const resultSchema = z.object({
  user_id: z.uuid(),
  account_status: z.enum(['active', 'pending_broker_activation']),
});

export function readRegistration(form: FormData, kind: RegistrationKind) {
  const value = (key: string) => String(form.get(key) ?? '');
  const investor = kind === 'investor';
  // Interest values come from the backend catalog; the UI only toggles them.
  const interests = form
    .getAll('interests')
    .map((entry) => String(entry).trim())
    .filter(Boolean);
  return {
    first_names: formatPersonName(value('first_names')),
    last_names: formatPersonName(value('last_names')),
    email: value('email').trim(),
    phone: value('phone').trim(),
    country: value('country'),
    password: value('password'),
    terms_accepted: form.has('terms_accepted'),
    monthly_report: form.has('monthly_report'),
    interests: [...new Set(interests)],
    investor_level: investor ? value('investor_level') || null : null,
    broker_requested: investor && form.has('broker_requested'),
    premium_requested: investor && form.has('premium_requested'),
    ...(kind === 'broker'
      ? {
          firm_name: value('firm_name').trim(),
          license_number: value('license_number').trim(),
        }
      : {}),
  };
}
