'use client';

import { Icon } from '@/components/ui/Icon';
import { useLocale } from '@/lib/i18n';
import shared from '../landing.module.css';
import styles from '../classic-hero.module.css';

export function Hero() {
  const { tx } = useLocale();
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={shared.container}>
        <p className={styles.heroBadge}>
          {tx(
            'Acciones UD Trading · Mercados Bursátiles de Estados Unidos',
            'Acciones UD Trading · U.S. Stock Markets',
          )}
        </p>
        <h1 id="hero-title" className={styles.heroTitle}>
          {tx(
            'De tener curiosidad por la bolsa a operar en los ',
            'From stock market curiosity to trading in ',
          )}
          <span>{tx('mercados de EE. UU.', 'U.S. markets')}</span>
        </h1>
        <ul className={styles.trustList}>
          <li>
            <Icon name="check" size={16} />{' '}
            {tx('Sin depósito mínimo inicial', 'No minimum initial deposit')}
          </li>
          <li>
            <Icon name="bolt" size={16} />{' '}
            {tx(
              'Ejecución de órdenes en tiempo real',
              'Real-time order execution',
            )}
          </li>
          <li>
            <Icon name="shield" size={16} />{' '}
            {tx(
              'Cuentas segregadas y protegidas',
              'Segregated & protected accounts',
            )}
          </li>
        </ul>
      </div>
    </section>
  );
}
