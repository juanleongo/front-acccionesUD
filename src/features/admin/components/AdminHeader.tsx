'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import { LanguageToggle } from '@/components/ui/LanguageToggle';
import { useLocale } from '@/lib/i18n';
import type { StaffRole } from '@/lib/workspace-access';
import { formatRoleLabel } from '../admin-labels';
import { AdminAccountMenu } from './AdminAccountMenu';
import styles from '../admin.module.css';

export interface AdminHeaderProps {
  onToggleTheme: () => void;
  role?: StaffRole;
  onOpenProfile: () => void;
  onOpenNotifications?: () => void;
  canOpenInvestments: boolean;
  onLogout: () => void;
  loggingOut: boolean;
}

export function AdminHeader({
  role = 'administrator',
  onToggleTheme,
  onOpenProfile,
  onOpenNotifications,
  canOpenInvestments,
  onLogout,
  loggingOut,
}: AdminHeaderProps) {
  const { tx, locale } = useLocale();
  const roleLabel = formatRoleLabel(role, locale);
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
              Acciones UD · {role === 'administrator' ? 'SysAdmin' : roleLabel}
            </strong>
          </div>
        </Link>

        <div className={styles.adminBadge}>
          <Icon name="shield" size={14} /> {roleLabel.toLocaleUpperCase(locale)}
        </div>

        <div className={styles.topActions}>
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
