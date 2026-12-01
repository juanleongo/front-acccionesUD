'use client';

import type { IconName } from '@/components/ui/Icon';
import type { Locale } from '@/lib/i18n/locale';

export type DashboardSection =
  | 'dashboard'
  | 'markets'
  | 'orders'
  | 'portfolio'
  | 'funds'
  | 'advisors'
  | 'notifications'
  | 'premium';

export const navItems: ReadonlyArray<{
  id: DashboardSection;
  label: string;
  labelEn: string;
  icon: IconName;
}> = [
  { id: 'dashboard', label: 'Dashboard', labelEn: 'Dashboard', icon: 'grid' },
  {
    id: 'markets',
    label: 'Mercados en Vivo',
    labelEn: 'Live Markets',
    icon: 'trend',
  },
  {
    id: 'orders',
    label: 'Terminal de Órdenes',
    labelEn: 'Order Terminal',
    icon: 'devices',
  },
  { id: 'portfolio', label: 'Portafolio', labelEn: 'Portfolio', icon: 'pie' },
  {
    id: 'funds',
    label: 'Depósitos & Retiros',
    labelEn: 'Deposits & Withdrawals',
    icon: 'wallet',
  },
  { id: 'premium', label: 'Premium', labelEn: 'Premium', icon: 'shield' },
  {
    id: 'notifications',
    label: 'Notificaciones',
    labelEn: 'Notifications',
    icon: 'bell',
  },
  { id: 'advisors', label: 'Comisionistas', labelEn: 'Brokers', icon: 'users' },
];

export interface BrokerSidebarItem {
  id: string;
  section: DashboardSection;
  brokerTab?: 'clients' | 'proposals' | 'reviews' | 'reports' | 'profile';
  label: string;
  labelEn: string;
  icon: IconName;
}

export const brokerSidebarItems: ReadonlyArray<BrokerSidebarItem> = [
  {
    id: 'dashboard',
    section: 'dashboard',
    label: 'Resumen profesional',
    labelEn: 'Professional overview',
    icon: 'grid',
  },
  {
    id: 'clients',
    section: 'advisors',
    brokerTab: 'clients',
    label: 'Clientes y propuestas',
    labelEn: 'Clients & proposals',
    icon: 'users',
  },
  {
    id: 'proposals',
    section: 'advisors',
    brokerTab: 'proposals',
    label: 'Propuestas y chat',
    labelEn: 'Proposals & chat',
    icon: 'exchange',
  },
  {
    id: 'reviews',
    section: 'advisors',
    brokerTab: 'reviews',
    label: 'Revisión de órdenes',
    labelEn: 'Order reviews',
    icon: 'check',
  },
  {
    id: 'reports',
    section: 'advisors',
    brokerTab: 'reports',
    label: 'Reportes',
    labelEn: 'Reports',
    icon: 'file',
  },
  {
    id: 'profile',
    section: 'advisors',
    brokerTab: 'profile',
    label: 'Mi perfil profesional',
    labelEn: 'My professional profile',
    icon: 'user',
  },
  {
    id: 'markets',
    section: 'markets',
    label: 'Mercados en Vivo',
    labelEn: 'Live Markets',
    icon: 'trend',
  },
  {
    id: 'notifications',
    section: 'notifications',
    label: 'Notificaciones',
    labelEn: 'Notifications',
    icon: 'bell',
  },
];

export function isPersonalInvestmentSection(section: DashboardSection) {
  return ['orders', 'portfolio', 'funds', 'premium'].includes(section);
}

export function getNavItems(
  isBroker: boolean,
  workspaceView: 'broker' | 'investor' = 'broker',
): ReadonlyArray<BrokerSidebarItem> {
  if (!isBroker || workspaceView === 'investor') {
    return navItems.map((item) => ({ ...item, section: item.id }));
  }
  return brokerSidebarItems;
}

export const sectionTitles: Record<DashboardSection, string> = {
  notifications: 'Notificaciones · Actividad de tu cuenta',
  dashboard: 'Panel de Control · Resumen General',
  markets: 'Mercados en Vivo · Cotizaciones de Wall Street',
  orders: 'Terminal de Órdenes · Ejecución en bolsas',
  portfolio: 'Portafolio de Inversión · Posiciones Activas',
  funds: 'Depósitos & Retiros · Gestión de Fondos Simulados (USD)',
  premium: 'Premium · Suscripción y herramientas',
  advisors: 'Comisionistas Bursátiles · Directorio de Asesores',
};

const sectionTitlesEn: Record<DashboardSection, string> = {
  notifications: 'Notifications · Account activity',
  dashboard: 'Control Panel · Overview',
  markets: 'Live Markets · Wall Street Quotes',
  orders: 'Order Terminal · Exchange Trading',
  portfolio: 'Investment Portfolio · Active Positions',
  funds: 'Deposits & Withdrawals · Simulated Funds (USD)',
  premium: 'Premium · Subscription and tools',
  advisors: 'Licensed Brokers · Advisor Directory',
};

const brokerSectionTitles: Partial<Record<DashboardSection, string>> = {
  dashboard: 'Portal del Comisionista · Resumen Operativo',
  advisors: 'Portal Comisionista · Cartera y Propuestas',
};

const brokerSectionTitlesEn: Partial<Record<DashboardSection, string>> = {
  dashboard: 'Broker Portal · Operations Overview',
  advisors: 'Broker Portal · Clients & Proposals',
};

const brokerTabTitles: Record<string, readonly [string, string]> = {
  clients: [
    'Portal Comisionista · Cartera y Propuestas',
    'Broker Portal · Clients & Proposals',
  ],
  create: [
    'Portal Comisionista · Emitir Propuesta',
    'Broker Portal · Create Proposal',
  ],
  proposals: [
    'Portal Comisionista · Propuestas y Chat',
    'Broker Portal · Proposals & Chat',
  ],
  reviews: [
    'Portal Comisionista · Revisión de Órdenes',
    'Broker Portal · Order Reviews',
  ],
  reports: ['Portal Comisionista · Reportes', 'Broker Portal · Reports'],
  profile: [
    'Portal Comisionista · Mi Perfil Profesional',
    'Broker Portal · Professional Profile',
  ],
};

export function getSectionTitle(
  section: DashboardSection,
  locale: Locale,
  isBroker = false,
  workspaceView: 'broker' | 'investor' = 'investor',
  activeBrokerTab?: string,
): string {
  if (isBroker && workspaceView === 'broker') {
    if (
      section === 'advisors' &&
      activeBrokerTab &&
      brokerTabTitles[activeBrokerTab]
    ) {
      const pair = brokerTabTitles[activeBrokerTab]!;
      return locale === 'en' ? pair[1] : pair[0];
    }
    const map = locale === 'en' ? brokerSectionTitlesEn : brokerSectionTitles;
    if (map[section]) return map[section]!;
  }
  return locale === 'en' ? sectionTitlesEn[section] : sectionTitles[section];
}

export const accountStatusLabels: Record<string, string> = {
  active: 'Activa',
  pending_broker_activation: 'Pendiente de activación',
  disabled: 'Suspendida',
};

const accountStatusLabelsEn: Record<string, string> = {
  active: 'Active',
  pending_broker_activation: 'Pending activation',
  disabled: 'Suspended',
};

export function formatAccountStatusLabel(
  status: string | null | undefined,
  locale: Locale,
): string {
  if (!status) return locale === 'en' ? 'Active' : 'Activa';
  const map = locale === 'en' ? accountStatusLabelsEn : accountStatusLabels;
  return map[status] ?? status;
}

export const roleLabels: Record<string, string> = {
  investor: 'Inversionista Bursátil',
  broker: 'Comisionista Certificado',
  administrator: 'Administrador',
  auditor_analyst: 'Auditor analista',
  director: 'Director',
};

const roleLabelsEn: Record<string, string> = {
  investor: 'Stock Investor',
  broker: 'Certified Broker',
  administrator: 'Administrator',
  auditor_analyst: 'Auditor analyst',
  director: 'Director',
};

export const kycStatusLabels: Record<string, string> = {
  ACTIVE: 'Verificada y activa',
  SUBMITTED: 'En revisión por custodio',
  ACTION_REQUIRED: 'Requiere información adicional',
  APPROVED: 'Aprobada',
  REJECTED: 'Rechazada',
};

const kycStatusLabelsEn: Record<string, string> = {
  ACTIVE: 'Verified & active',
  SUBMITTED: 'Under custodian review',
  ACTION_REQUIRED: 'Additional information required',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

export function formatUserRoles(
  roles?: readonly string[],
  locale: Locale = 'es',
): string {
  const map = locale === 'en' ? roleLabelsEn : roleLabels;
  if (!roles || roles.length === 0) {
    return locale === 'en' ? 'Stock Investor' : 'Inversionista Bursátil';
  }
  return roles.map((r) => map[r] ?? r).join(' · ');
}

export function formatKycStatus(
  rawStatus: string | null | undefined,
  hasRealAccount: boolean,
  locale: Locale = 'es',
): string {
  const map = locale === 'en' ? kycStatusLabelsEn : kycStatusLabels;
  if (rawStatus) {
    return map[rawStatus.toUpperCase()] ?? rawStatus;
  }
  if (locale === 'en') {
    return hasRealAccount ? 'Submitted' : 'Pending submission';
  }
  return hasRealAccount ? 'Radicada' : 'Pendiente por radicar';
}

export function subscribeGuideStore(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener('acciones_ud_guide_change', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('acciones_ud_guide_change', callback);
  };
}

export function getGuideSnapshot(): boolean {
  try {
    return localStorage.getItem('acciones_ud_hide_guide') === 'true';
  } catch {
    return false;
  }
}

export function getGuideServerSnapshot(): boolean {
  return false;
}

export function setGuideDismissedPreference(hide: boolean) {
  try {
    localStorage.setItem('acciones_ud_hide_guide', hide ? 'true' : 'false');
    window.dispatchEvent(new Event('acciones_ud_guide_change'));
  } catch {
    /* localStorage opcional */
  }
}
