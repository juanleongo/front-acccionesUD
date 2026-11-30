'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { Icon } from '@/components/ui/Icon';
import { LanguageToggle } from '@/components/ui/LanguageToggle';
import { useLocale } from '@/lib/i18n';
import {
  getDocumentTheme,
  subscribeThemeStorage,
  toggleDocumentTheme,
  type Theme,
} from '@/lib/theme';
import { PremiumPanel } from './PremiumPanel';
import styles from './premium.module.css';

function subscribeDocumentTheme(onThemeChange: () => void): () => void {
  const stopStorage = subscribeThemeStorage(() => onThemeChange());
  if (
    typeof document === 'undefined' ||
    typeof MutationObserver === 'undefined'
  ) {
    return stopStorage;
  }
  const observer = new MutationObserver(onThemeChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  return () => {
    observer.disconnect();
    stopStorage();
  };
}

function getServerThemeSnapshot(): Theme {
  return 'dark';
}

export function SubscriptionReturnPage({
  status,
}: {
  status: 'success' | 'cancel';
}) {
  const { tx } = useLocale();
  const activeTheme = useSyncExternalStore(
    subscribeDocumentTheme,
    getDocumentTheme,
    getServerThemeSnapshot,
  );
  return (
    <div className={styles.returnPage}>
      <header className={styles.returnHeader}>
        <Link className={styles.brand} href="/">
          <Image src="/logo-acciones-ud.png" alt="" width={32} height={32} />
          Acciones UD
        </Link>
        <div className={styles.row}>
          <LanguageToggle />
          <button
            type="button"
            className={styles.iconButton}
            aria-label={tx('Cambiar tema', 'Change theme')}
            onClick={() => toggleDocumentTheme()}
          >
            <Icon name={activeTheme === 'dark' ? 'sun' : 'moon'} />
          </button>
          <Link className={styles.secondaryButton} href="/dashboard">
            <Icon name="arrow" size={17} />
            {tx('Volver al panel', 'Back to dashboard')}
          </Link>
        </div>
      </header>
      <main className={styles.returnMain}>
        <PremiumPanel returnStatus={status} />
      </main>
    </div>
  );
}
