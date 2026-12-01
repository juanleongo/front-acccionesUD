'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import { LanguageToggle } from '@/components/ui/LanguageToggle';
import { useLocale } from '@/lib/i18n';
import { AdminAccountMenu } from './AdminAccountMenu';
import styles from '../admin.module.css';

export interface AdminHeaderProps {
  analystMode: boolean;
  onToggleWorkspace?: (() => void) | undefined;
  onToggleTheme: () => void;
  onOpenProfile?: (() => void) | undefined;
  onOpenNotifications?: (() => void) | undefined;
  canOpenInvestments: boolean;
  onLogout: () => void;
  loggingOut: boolean;
}

export function AdminHeader({
  analystMode,
  onToggleWorkspace,
  onToggleTheme,
  onOpenProfile,
  onOpenNotifications,
  canOpenInvestments,
  onLogout,
  loggingOut,
}: AdminHeaderProps) {
  const { tx } = useLocale();
  return (
    <header className={styles.topBar}>
      <div className={styles.topBarInner}>
        <Link
          href="/"
          className={styles.brand}
          aria-label={tx('Inicio Acciones UD', 'Acciones UD Home')}
        >
          <Image
            src="/logo-acciones-ud.png"
            alt={tx('Logo Acciones UD', 'Acciones UD Logo')}
            width={38}
            height={38}
            className={styles.brandLogo}
            priority
          />
          <div className={styles.brandText}>
            <strong>
              {analystMode ? 'Acciones UD' : 'Acciones UD · SysAdmin'}
            </strong>
          </div>
        </Link>

        <div className={styles.adminBadge}>
          <Icon name="shield" size={14} />{' '}
          {analystMode
            ? tx('Vista de Analista', 'Analyst view')
            : tx('ADMINISTRADOR', 'ADMINISTRATOR')}
        </div>

        <div className={styles.topActions}>
          {onToggleWorkspace && (
            <button
              type="button"
              className={styles.themeButton}
              onClick={onToggleWorkspace}
            >
              <Icon name="devices" size={16} />
              {analystMode
                ? tx('Volver a Administración', 'Back to Administration')
                : tx('Cambiar a vista de Analista', 'Switch to Analyst view')}
            </button>
          )}
          <LanguageToggle className={styles.themeButton} size={14} />
          <button
            type="button"
            className={styles.themeButton}
            onClick={onToggleTheme}
            aria-label={tx('Cambiar tema', 'Toggle color theme')}
          >
            <Icon name="sun" size={14} /> {tx('Tema', 'Theme')}
          </button>
          {onOpenNotifications && (
            <button
              type="button"
              className={styles.themeButton}
              onClick={onOpenNotifications}
              aria-label={tx('Mis notificaciones', 'My notifications')}
            >
              <Icon name="bell" size={18} />
            </button>
          )}
          <AdminAccountMenu
            onOpenProfile={onOpenProfile}
            onLogout={onLogout}
            loggingOut={loggingOut}
          />
          <Link
            href={canOpenInvestments ? '/dashboard' : '/'}
            className={styles.linkDashboard}
          >
            {canOpenInvestments
              ? tx(
                  'Ir a mi espacio de inversión',
                  'Open my investment workspace',
                )
              : tx('Volver a la portada', 'Back to home')}
          </Link>
        </div>
      </div>
    </header>
  );
}
