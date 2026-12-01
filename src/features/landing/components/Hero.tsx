'use client';

import { useEffect, useRef } from 'react';
import { Icon } from '@/components/ui/Icon';
import { AssetLogo } from '@/components/market/AssetLogo';
import { useLocale } from '@/lib/i18n';
import styles from '../classic-hero.module.css';

export function Hero() {
  const { tx } = useLocale();
  const heroRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const hero = heroRef.current;
    if (!hero || typeof window.matchMedia !== 'function') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const layers = Array.from(
      hero.querySelectorAll<HTMLElement>('[data-hero-depth]'),
    );
    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;
    const reset = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      layers.forEach((layer) => {
        layer.style.translate = '0px 0px';
      });
    };
    const move = (event: PointerEvent) => {
      if (reduced.matches || !fine.matches || event.pointerType !== 'mouse')
        return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const bounds = hero.getBoundingClientRect();
        const x = Math.max(
          -1,
          Math.min(1, ((pointerX - bounds.left) / bounds.width - 0.5) * 2),
        );
        const y = Math.max(
          -1,
          Math.min(1, ((pointerY - bounds.top) / bounds.height - 0.5) * 2),
        );
        layers.forEach((layer) => {
          const depth = Number(layer.dataset.heroDepth);
          layer.style.translate = `${(x * depth).toFixed(2)}px ${(y * depth).toFixed(2)}px`;
        });
      });
    };
    hero.addEventListener('pointermove', move, { passive: true });
    hero.addEventListener('pointerleave', reset);
    reduced.addEventListener('change', reset);
    fine.addEventListener('change', reset);
    return () => {
      reset();
      hero.removeEventListener('pointermove', move);
      hero.removeEventListener('pointerleave', reset);
      reduced.removeEventListener('change', reset);
      fine.removeEventListener('change', reset);
    };
  }, []);
  return (
    <section
      ref={heroRef}
      className={styles.hero}
      aria-labelledby="hero-title"
      data-hero-variant="editorial"
    >
      <div className={styles.grid} aria-hidden="true" />
      <div className={styles.glow} data-hero-depth="24" aria-hidden="true" />
      <div className={styles.frame}>
        <div
          className={`${styles.marketAccents} ${styles.topMarkets}`}
          aria-hidden="true"
        >
          <div
            className={`${styles.companyPill} ${styles.apple}`}
            data-hero-depth="10"
          >
            <AssetLogo symbol="AAPL" exchange="NASDAQ" />
            <div>
              <strong>
                AAPL <span>NASDAQ</span>
              </strong>
              <small>Apple</small>
            </div>
            <Icon name="trend" size={23} />
          </div>
          <div
            className={`${styles.companyPill} ${styles.nvidia}`}
            data-hero-depth="-10"
          >
            <AssetLogo symbol="NVDA" exchange="NASDAQ" />
            <div>
              <strong>
                NVDA <span>NASDAQ</span>
              </strong>
              <small>NVIDIA</small>
            </div>
            <Icon name="trend" size={23} />
          </div>
        </div>
        <div
          className={`${styles.marketAccents} ${styles.bottomMarkets}`}
          aria-hidden="true"
        >
          <div
            className={`${styles.companyPill} ${styles.tesla}`}
            data-hero-depth="8"
          >
            <AssetLogo symbol="TSLA" exchange="NASDAQ" />
            <div>
              <strong>
                TSLA <span>NASDAQ</span>
              </strong>
              <small>Tesla</small>
            </div>
            <Icon name="trend" size={23} />
          </div>
          <div
            className={`${styles.companyPill} ${styles.exchanges}`}
            data-hero-depth="-8"
          >
            <span className={styles.exchangeIcon}>
              <Icon name="globe" size={21} />
            </span>
            <div>
              <strong>NYSE · NASDAQ</strong>
              <small>
                NYSE Arca · {tx('Acciones en USD', 'Stocks in USD')}
              </small>
            </div>
          </div>
        </div>
        <div className={styles.content} data-hero-content>
          <p className={styles.heroBadge}>
            <span aria-hidden="true" />
            {tx(
              'Acciones UD · Mercados de EE. UU.',
              'Acciones UD · U.S. stock markets',
            )}
          </p>
          <h1 id="hero-title" className={styles.heroTitle}>
            {tx('De mirar la bolsa', 'From watching stocks')}{' '}
            <span>{tx('a operar en ella.', 'to trading them.')}</span>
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
              {tx('Cuentas protegidas', 'Protected accounts')}
            </li>
          </ul>
        </div>
        <a href="#acciones" className={styles.explore}>
          <span className={styles.mouse} aria-hidden="true">
            <span />
          </span>
          {tx('Desliza para explorar', 'Scroll to explore')}
          <span className={styles.exploreArrow} aria-hidden="true">
            <Icon name="arrow" size={15} />
          </span>
        </a>
      </div>
      <div className={styles.horizon} aria-hidden="true" />
    </section>
  );
}
