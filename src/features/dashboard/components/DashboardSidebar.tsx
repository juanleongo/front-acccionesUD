'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import { useLocale } from '@/lib/i18n';
import { getNavItems, type DashboardSection } from '../dashboard-constants';
import styles from '../dashboard.module.css';

export interface DashboardSidebarProps {
  activeSection: DashboardSection;
  activeBrokerTab?: string;
  collapsed: boolean;
  mobile: boolean;
  mobileOpen: boolean;
  isAdmin: boolean;
  isBroker?: boolean;
  workspaceView?: 'broker' | 'investor';
  canSwitchWorkspace?: boolean;
  onSwitchWorkspace?: () => void;
  loggingOut: boolean;
  onNavigate: (section: DashboardSection) => void;
  onOpenBrokerTab?: (
    tab: 'clients' | 'proposals' | 'reviews' | 'reports' | 'profile',
  ) => void;
  onNewProposal?: () => void;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onOpenProfile: () => void;
  onLogout: () => void;
}

export function DashboardSidebar({
  activeSection,
  activeBrokerTab = 'clients',
  collapsed,
  mobile,
  mobileOpen,
  isAdmin,
  isBroker = false,
  workspaceView = isBroker ? 'broker' : 'investor',
  canSwitchWorkspace = false,
  onSwitchWorkspace,
  loggingOut,
  onNavigate,
  onOpenBrokerTab,
  onNewProposal,
  onToggleCollapse,
  onCloseMobile,
  onOpenProfile,
  onLogout,
}: DashboardSidebarProps) {
  const { locale, tx } = useLocale();
  const brokerCta =
    isBroker && workspaceView === 'broker' && Boolean(onNewProposal);
  const actionLabel = brokerCta
    ? tx('Nueva Propuesta', 'New Proposal')
    : tx('Nueva Orden', 'New Order');
  const items = getNavItems(isBroker, workspaceView);
  return (
    <aside
      id="dashboard-navigation"
      className={`${styles.sidebar} ${mobileOpen ? styles.mobileOpen : ''}`}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onCloseMobile();
      }}
    >
      <div className={styles.sidebarHeader}>
        <button
          type="button"
          className={styles.brandButton}
          onClick={() => onNavigate('dashboard')}
          aria-label={tx('Acciones UD, inicio', 'Acciones UD, home')}
        >
          <Image
            src="/logo-acciones-ud.png"
            alt={tx('Logo Acciones UD', 'Acciones UD Logo')}
            width={36}
            height={36}
            className={styles.brandLogoImg}
            priority
          />
          <span className={styles.sidebarText}>
            <strong>Acciones UD</strong>
          </span>
        </button>
        <button
          type="button"
          className={styles.sidebarToggle}
          aria-label={
            collapsed
              ? tx('Expandir menú lateral', 'Expand sidebar menu')
              : tx('Colapsar menú lateral', 'Collapse sidebar menu')
          }
          onClick={onToggleCollapse}
        >
          <Icon name="menu" size={18} />
        </button>
      </div>

      <div className={styles.sideMain}>
        <button
          type="button"
          className={styles.newOrder}
          aria-label={actionLabel}
          title={collapsed && !mobile ? actionLabel : undefined}
          onClick={() => {
            if (brokerCta && onNewProposal) onNewProposal();
            else onNavigate('orders');
          }}
        >
          <span className={styles.newOrderIcon} aria-hidden="true">
            <Icon name={brokerCta ? 'file' : 'plus'} size={17} />
          </span>
          <span className={styles.sidebarText}>{actionLabel}</span>
        </button>

        <nav
          aria-label={tx('Navegación del dashboard', 'Dashboard navigation')}
        >
          {items.map((item) => {
            const isSelected =
              item.brokerTab && onOpenBrokerTab
                ? activeSection === 'advisors' &&
                  activeBrokerTab === item.brokerTab
                : activeSection === item.section;
            const itemLabel = locale === 'en' ? item.labelEn : item.label;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  className={isSelected ? styles.selected : styles.navButton}
                  aria-current={isSelected ? 'page' : undefined}
                  onClick={() => {
                    if (item.brokerTab && onOpenBrokerTab) {
                      onOpenBrokerTab(item.brokerTab);
                    } else {
                      onNavigate(item.section);
                    }
                  }}
                  title={itemLabel}
                >
                  <Icon name={item.icon} size={18} />
                  <span className={styles.sidebarText}>{itemLabel}</span>
                  <span
                    className={styles.collapsedLabel}
                    aria-hidden={!collapsed || mobile}
                  >
                    {itemLabel}
                  </span>
                </button>
              </div>
            );
          })}
        </nav>
      </div>

      <div className={styles.sideBottom}>
        {isBroker && canSwitchWorkspace && (
          <button
            type="button"
            className={styles.navButton}
            onClick={onSwitchWorkspace}
            title={
              workspaceView === 'broker'
                ? tx('Mi cuenta de inversión', 'My investment account')
                : tx('Volver al portal comisionista', 'Return to broker portal')
            }
          >
            <Icon name={workspaceView === 'broker' ? 'wallet' : 'users'} />
            <span className={styles.sidebarText}>
              {workspaceView === 'broker'
                ? tx('Mi cuenta de inversión', 'My investment account')
                : tx('Portal comisionista', 'Broker portal')}
            </span>
            <span
              className={styles.collapsedLabel}
              aria-hidden={!collapsed || mobile}
            >
              {workspaceView === 'broker'
                ? tx('Mi cuenta de inversión', 'My investment account')
                : tx('Portal comisionista', 'Broker portal')}
            </span>
          </button>
        )}
        {isAdmin && (
          <Link
            href="/admin"
            className={`${styles.navButton} ${styles.adminNavLink}`}
          >
            <Icon name="shield" />
            <span className={styles.sidebarText}>
              {tx('Panel Administrador', 'Admin Panel')}
            </span>
            <span
              className={styles.collapsedLabel}
              aria-hidden={!collapsed || mobile}
            >
              {tx('Panel Administrador', 'Admin Panel')}
            </span>
          </Link>
        )}
        <button
          type="button"
          className={styles.navButton}
          onClick={() => {
            if (mobile) onCloseMobile();
            onOpenProfile();
          }}
        >
          <Icon name="user" />
          <span className={styles.sidebarText}>
            {isBroker && workspaceView === 'broker'
              ? tx('Mi cuenta y seguridad', 'My account & security')
              : tx('Mi Perfil & KYC', 'My Profile & KYC')}
          </span>
          <span
            className={styles.collapsedLabel}
            aria-hidden={!collapsed || mobile}
          >
            {isBroker && workspaceView === 'broker'
              ? tx('Mi cuenta y seguridad', 'My account & security')
              : tx('Mi Perfil & KYC', 'My Profile & KYC')}
          </span>
        </button>
        <button
          type="button"
          className={styles.navButton}
          onClick={onLogout}
          disabled={loggingOut}
        >
          <Icon name="arrow" />
          <span className={styles.sidebarText}>
            {loggingOut
              ? tx('Cerrando sesión…', 'Signing out…')
              : tx('Cerrar Sesión', 'Sign Out')}
          </span>
          <span
            className={styles.collapsedLabel}
            aria-hidden={!collapsed || mobile}
          >
            {tx('Cerrar Sesión', 'Sign Out')}
          </span>
        </button>
        <Link href="/" className={styles.homeLink}>
          {tx('← Volver a la portada', '← Back to landing page')}
        </Link>
      </div>
    </aside>
  );
}
