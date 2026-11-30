'use client';

import { useSyncExternalStore } from 'react';
import { useLocale } from '@/lib/i18n';
import { Icon } from './Icon';
import styles from './scroll-to-top.module.css';

function subscribe(callback: () => void) {
  window.addEventListener('scroll', callback, { passive: true });
  return () => window.removeEventListener('scroll', callback);
}
const scrolled = () => window.scrollY > 0;
const serverSnapshot = () => false;

export function ScrollToTop() {
  const visible = useSyncExternalStore(subscribe, scrolled, serverSnapshot);
  const { tx } = useLocale();
  if (!visible) return null;
  return (
    <button
      type="button"
      className={styles.button}
      aria-label={tx('Volver arriba', 'Back to top')}
      onClick={() =>
        window.scrollTo({
          top: 0,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
            .matches
            ? 'instant'
            : 'smooth',
        })
      }
    >
      <Icon name="arrow" size={22} />
    </button>
  );
}
