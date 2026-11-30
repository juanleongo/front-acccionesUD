/** Roles come from the authenticated account, never an email or selected login tab. */
export function hasInvestmentWorkspace(roles: readonly string[]) {
  return roles.includes('investor') || roles.includes('broker');
}

export function isAdministrationOnly(roles: readonly string[]) {
  return roles.includes('administrator') && !hasInvestmentWorkspace(roles);
}

export function accountHome(roles: readonly string[]) {
  return roles.includes('administrator') ? '/admin' : '/dashboard';
}
