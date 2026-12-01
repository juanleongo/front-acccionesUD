'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Icon } from '@/components/ui/Icon';
import { LanguageToggle } from '@/components/ui/LanguageToggle';
import { LinkPendingIndicator } from '@/components/ui/LinkPendingIndicator';
import { getCurrentUser } from '@/features/dashboard/client';
import { formatPersonName } from '@/lib/format-person-name';
import { useLocale } from '@/lib/i18n';
import { accountHome } from '@/lib/workspace-access';
import {
  getDocumentTheme,
  subscribeDocumentTheme,
  toggleDocumentTheme,
  type Theme,
} from '@/lib/theme';
import styles from '../landing.module.css';

function getServerThemeSnapshot(): Theme {
  return 'dark';
}

export function Brand() {
  const { tx } = useLocale();
  return (
    <a
      href="#inicio"
      className={styles.brand}
      aria-label={tx('Acciones UD, inicio', 'Acciones UD, home')}
    >
      <Image
        src="/logo-acciones-ud.png"
        alt={tx('Logo Acciones UD', 'Acciones UD Logo')}
        width={42}
        height={42}
        className={styles.brandLogo}
        priority
      />
      <span className={styles.brandName}>Acciones UD</span>
    </a>
  );
}

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const navigationRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    navigationRef.current?.querySelector('a')?.focus();

    const compact = window.matchMedia('(max-width: 74rem)');
    function closeOnOutsidePress(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !headerRef.current?.contains(event.target)
      )
        setMenuOpen(false);
    }
    function closeOnExpand(event: MediaQueryListEvent) {
      if (!event.matches) setMenuOpen(false);
    }
    document.addEventListener('pointerdown', closeOnOutsidePress);
    compact.addEventListener('change', closeOnExpand);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePress);
      compact.removeEventListener('change', closeOnExpand);
    };
  }, [menuOpen]);
  const { tx } = useLocale();
  const activeTheme = useSyncExternalStore(
    subscribeDocumentTheme,
    getDocumentTheme,
    getServerThemeSnapshot,
  );
  const userQuery = useQuery({
    queryKey: ['users', 'me'],
    queryFn: ({ signal }) => getCurrentUser(signal),
    retry: false,
  });
  const user = userQuery.data;

  return (
    <>
      <a href="#contenido" className={styles.skipLink}>
        {tx('Saltar al contenido', 'Skip to content')}
      </a>
      <header
        ref={headerRef}
        className={styles.header}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !menuOpen) return;
          event.preventDefault();
          setMenuOpen(false);
          menuButtonRef.current?.focus();
        }}
      >
        <div className={styles.headerInner}>
          <Brand />
          <nav
            ref={navigationRef}
            id="main-navigation"
            aria-label={tx('Navegación principal', 'Main navigation')}
            className={`${styles.navigation} ${menuOpen ? styles.navigationOpen : ''}`}
            onClick={(event) => {
              if (
                event.target instanceof Element &&
                event.target.closest('a')
              ) {
                setMenuOpen(false);
              }
            }}
          >
            <a href="#comisionistas" className={styles.navLink}>
              <Icon name="check" size={17} /> {tx('Comisionistas', 'Brokers')}
            </a>
            <a href="#mercados" className={styles.navLink}>
              <Icon name="trend" size={17} />{' '}
              {tx('Mercados EE. UU.', 'U.S. Markets')}
            </a>
            <a href="#como-funciona" className={styles.navLink}>
              <Icon name="exchange" size={17} />{' '}
              {tx('Cómo Funciona', 'How It Works')}
            </a>
            <a href="#planes" className={styles.navLink}>
              <Icon name="star" size={17} /> {tx('Planes', 'Plans')}
            </a>
            <a href="#seguridad" className={styles.navLink}>
              <Icon name="shield" size={17} />{' '}
              {tx('Seguridad & Confianza', 'Security & Trust')}
            </a>
            <div className={styles.mobileAccount}>
              {user ? (
                <Link
                  href={accountHome(user.roles)}
                  className={styles.primaryButton}
                >
                  {user.roles.includes('administrator')
                    ? tx('Administración', 'Administration')
                    : tx('Ir al Dashboard', 'Go to Dashboard')}{' '}
                  (
                  {formatPersonName(user.first_names).split(' ')[0] ||
                    tx('Inversionista', 'Investor')}
                  )
                </Link>
              ) : (
                <>
                  <Link href="/login" className={styles.loginButton}>
                    {tx('Iniciar sesión', 'Sign in')}
                  </Link>
                  <Link href="/registro" className={styles.primaryButton}>
                    {tx('Abrir cuenta de práctica', 'Open practice account')}
                    <LinkPendingIndicator />
                  </Link>
                </>
              )}
            </div>
          </nav>
          <div className={styles.headerActions}>
            <LanguageToggle className={styles.language} size={16} />
            <button
              type="button"
              className={styles.themeButton}
              onClick={() => {
                toggleDocumentTheme();
              }}
              aria-label={tx('Cambiar tema de color', 'Toggle color theme')}
            >
              {activeTheme === 'light' ? (
                <>
                  <Icon name="moon" size={16} />{' '}
                  <span className={styles.themeLabel}>
                    {tx('Oscuro', 'Dark')}
                  </span>
                </>
              ) : (
                <>
                  <Icon name="sun" size={16} />{' '}
                  <span className={styles.themeLabel}>
                    {tx('Claro', 'Light')}
                  </span>
                </>
              )}
            </button>
            {user ? (
              <Link
                href={accountHome(user.roles)}
                className={`${styles.primaryButton} ${styles.headerCta}`}
              >
                <span>
                  {user.roles.includes('administrator')
                    ? tx('Administración', 'Administration')
                    : tx('Ir al Dashboard', 'Go to Dashboard')}
                </span>
                <Icon name="arrow" size={17} />
              </Link>
            ) : (
              <>
                <Link href="/login" className={styles.loginButton}>
                  {tx('Iniciar sesión', 'Sign in')}
                </Link>
                <Link
                  href="/registro"
                  className={`${styles.primaryButton} ${styles.headerCta}`}
                >
                  {tx('Abrir cuenta de práctica', 'Open practice account')}{' '}
                  <LinkPendingIndicator>
                    <Icon name="arrow" size={17} />
                  </LinkPendingIndicator>
                </Link>
              </>
            )}
            <button
              ref={menuButtonRef}
              type="button"
              className={`${styles.iconButton} ${styles.menuButton}`}
              aria-label={
                menuOpen
                  ? tx('Cerrar menú', 'Close menu')
                  : tx('Abrir menú', 'Open menu')
              }
              aria-expanded={menuOpen}
              aria-controls="main-navigation"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <Icon name={menuOpen ? 'close' : 'menu'} />
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
