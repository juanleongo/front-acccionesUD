/** Roles come from the authenticated account, never an email or selected login tab. */
export function hasInvestmentWorkspace(roles: readonly string[]) {
  return roles.includes('investor') || roles.includes('broker');
}

export const staffRoles = [
  'administrator',
  'auditor_analyst',
  'director',
] as const;
export type StaffRole = (typeof staffRoles)[number];
export const staffRoutes = {
  administrator: '/admin',
  auditor_analyst: '/auditor',
  director: '/director',
} as const;

export function accountHome(roles: readonly string[]) {
  const staffRole = staffRoles.find((role) => roles.includes(role));
  return staffRole ? staffRoutes[staffRole] : '/dashboard';
}

export function staffOnlyHome(roles: readonly string[]) {
  const home = accountHome(roles);
  return home !== '/dashboard' && !hasInvestmentWorkspace(roles) ? home : null;
}
