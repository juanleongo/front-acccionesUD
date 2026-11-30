/** Test-only account; roles are explicitly selected by each scenario. */
export function accountFixture(roles: string[] = ['investor']) {
  return {
    user_id: '00112233-4455-4677-8899-aabbccddeeff',
    first_names: 'Ana',
    last_names: 'Pérez',
    email: 'ana@example.test',
    phone: '+573001234567',
    country: 'CO',
    account_status: 'active',
    registered_at: '2026-11-30T15:00:00Z',
    contracted_plan: null,
    is_premium: false,
    broker_requested: false,
    associated_broker: null,
    roles,
    kyc_status: null,
    kyc_status_unavailable: false,
    interests: [],
    investor_level: null,
    mfa_enrolled: true,
  };
}
