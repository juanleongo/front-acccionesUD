/** Roles come from the authenticated account, never an email or selected login tab. */
export function hasInvestmentWorkspace(roles: readonly string[]) {
  return roles.includes('investor') || roles.includes('broker');
}

export function hasAdministrationWorkspace(roles: readonly string[]) {
  return roles.includes('administrator') || roles.includes('auditor_analyst');
}

export function isAdministrationOnly(roles: readonly string[]) {
  return hasAdministrationWorkspace(roles) && !hasInvestmentWorkspace(roles);
}

export function accountHome(roles: readonly string[]) {
  return hasAdministrationWorkspace(roles) ? '/admin' : '/dashboard';
}
