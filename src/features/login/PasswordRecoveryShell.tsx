'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useLocale } from '@/lib/i18n';
import styles from './login.module.css';

export function PasswordRecoveryShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const { tx } = useLocale();
  return (
    <div className={styles.wrapper}>
      <header className={styles.topBar}>
        <div className={styles.topBarInner}>
          <Link
            href="/"
            className={styles.brand}
            aria-label={tx('Acciones UD, inicio', 'Acciones UD, home')}
          >
            <Image
              src="/logo-acciones-ud.png"
              alt={tx('Logo Acciones UD', 'Acciones UD Logo')}
              width={40}
              height={40}
              className={styles.brandLogo}
              priority
            />
            <div className={styles.brandText}>
              <strong>Acciones UD</strong>
              <span>
                {tx(
                  'Mercados de EE. UU. · NYSE & NASDAQ',
                  'U.S. Markets · NYSE & NASDAQ',
                )}
              </span>
            </div>
          </Link>
          <div className={styles.topActions}>
            <Link href="/login" className={styles.back}>
              {tx('← Volver al inicio de sesión', '← Back to sign in')}
            </Link>
          </div>
        </div>
      </header>

      <main className={styles.page}>
        <section className={styles.panel}>
          <h1 className={styles.panelTitle}>{title}</h1>
          <p className={styles.recoveryDescription}>{description}</p>
          {children}
        </section>
      </main>
    </div>
  );
}
