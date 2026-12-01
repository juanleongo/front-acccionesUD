'use client';

import Link from 'next/link';
import { Icon, type IconName } from '@/components/ui/Icon';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { useLocale } from '@/lib/i18n';
import type { AdminTab } from '../admin-labels';
import styles from '../admin.module.css';

export interface AdminSidebarProps {
  activeTab: AdminTab;
  pendingCount: number;
  onSelectTab: (tab: AdminTab) => void;
  visibleTabs?: readonly AdminTab[];
}

const navItems: ReadonlyArray<{
  id: AdminTab;
  label: string;
  labelEn: string;
  icon: IconName;
  showBadge?: boolean;
}> = [
  {
    id: 'kpi',
    label: 'Resumen & Métricas',
    labelEn: 'Overview & KPIs',
    icon: 'grid',
  },
  {
    id: 'brokers',
    label: 'Activación de Comisionistas',
    labelEn: 'Broker Activation',
    icon: 'users',
    showBadge: true,
  },
  {
    id: 'users',
    label: 'Usuarios & Plan Prémium',
    labelEn: 'Users & Premium',
    icon: 'user',
  },
  {
    id: 'notifications',
    label: 'Enviar comunicados',
    labelEn: 'Send announcements',
    icon: 'bell',
  },
  {
    id: 'rbac',
    label: 'Roles & Permisos (RBAC)',
    labelEn: 'Roles & Permissions',
    icon: 'shield',
  },
  {
    id: 'markets',
    label: 'Horarios Bursátiles (Wall St.)',
    labelEn: 'Market Hours (Wall St.)',
    icon: 'trend',
  },
  {
    id: 'create-admin',
    label: 'Alta de personal',
    labelEn: 'Staff registration',
    icon: 'lock',
  },
  {
    id: 'commissions',
    label: 'Comisiones',
    labelEn: 'Commissions',
    icon: 'trend',
  },
  {
    id: 'fees',
    label: 'Tarifas y versiones',
    labelEn: 'Fees and versions',
    icon: 'grid',
  },
  {
    id: 'halts',
    label: 'Pausas de negociación',
    labelEn: 'Trading halts',
    icon: 'lock',
  },
  {
    id: 'compliance',
    label: 'Cumplimiento',
    labelEn: 'Compliance',
    icon: 'shield',
  },
  {
    id: 'trail',
    label: 'Auditoría consolidada',
    labelEn: 'Consolidated audit',
    icon: 'devices',
  },
  {
    id: 'audit',
    label: 'Bitácora de Auditoría',
    labelEn: 'Audit Log',
    icon: 'devices',
  },
  {
    id: 'activity',
    label: 'Mis notificaciones',
    labelEn: 'My notifications',
    icon: 'bell',
  },
  {
    id: 'profile',
    label: 'Mi perfil y seguridad',
    labelEn: 'My profile & security',
    icon: 'user',
  },
];

export function AdminSidebar({
  activeTab,
  pendingCount,
  onSelectTab,
  visibleTabs,
}: AdminSidebarProps) {
  const { tx } = useLocale();
  const items = visibleTabs
    ? navItems.filter((item) => visibleTabs.includes(item.id))
    : navItems;
  const title = visibleTabs
    ? tx('Secciones del portal', 'Portal sections')
    : tx('Módulos de Administración', 'Admin Modules');
  return (
    <aside className={styles.sidebar} aria-label={title}>
      <div className={styles.sidebarTitle}>{title}</div>
      <div className={styles.mobileModulePicker}>
        <label htmlFor="admin-module">
          {visibleTabs
            ? tx('Sección del portal', 'Portal section')
            : tx('Sección de administración', 'Administration section')}
        </label>
        <CustomSelect
          id="admin-module"
          value={activeTab}
          onChange={(value) => onSelectTab(value as AdminTab)}
          options={items.map((item) => ({
            value: item.id,
            label: `${tx(item.label, item.labelEn)}${item.showBadge && pendingCount > 0 ? ` (${pendingCount})` : ''}`,
          }))}
        />
      </div>
      {items.map((item) =>
        item.id === 'create-admin' ? (
          <Link key={item.id} href="/staff" className={styles.navItem}>
            <Icon name={item.icon} size={18} />
            <span>{tx(item.label, item.labelEn)}</span>
          </Link>
        ) : (
          <button
            key={item.id}
            type="button"
            aria-current={activeTab === item.id ? 'page' : undefined}
            className={`${styles.navItem} ${activeTab === item.id ? styles.navItemActive : ''}`}
            onClick={() => onSelectTab(item.id)}
          >
            <Icon name={item.icon} size={18} />
            <span>{tx(item.label, item.labelEn)}</span>
            {item.showBadge && pendingCount > 0 && (
              <span className={styles.badgeCount}>{pendingCount}</span>
            )}
          </button>
        ),
      )}
    </aside>
  );
}
