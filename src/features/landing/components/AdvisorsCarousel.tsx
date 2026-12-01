'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale } from '@/lib/i18n';
import { advisorsPreview } from '../data/advisors-preview';
import { Icon } from '@/components/ui/Icon';
import { UpcomingButton } from './LandingActions';
import styles from '../landing.module.css';

export function AdvisorsCarousel() {
  const { locale, tx } = useLocale();
  const viewport = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const [paused, setPaused] = useState(false);
  const navigate = useCallback((index: number, smooth = false) => {
    const next = (index + advisorsPreview.length) % advisorsPreview.length;
    const element = viewport.current;
    if (element) {
      const maxScroll = Math.max(0, element.scrollWidth - element.clientWidth);
      const left = (next / Math.max(1, advisorsPreview.length - 1)) * maxScroll;
      if (
        smooth &&
        !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      )
        element.scrollTo({ left, behavior: 'smooth' });
      else element.scrollLeft = left;
    }
    setActive(next);
  }, []);

  useEffect(() => {
    if (paused) return;
    const reducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    );
    const advance = () => {
      const track = viewport.current;
      if (
        !track ||
        reducedMotion?.matches ||
        document.hidden ||
        track.matches(':hover, :focus-within') ||
        track.scrollWidth <= track.clientWidth
      )
        return;
      const { top, bottom } = track.getBoundingClientRect();
      if (bottom > 0 && top < window.innerHeight) {
        const maxScroll = track.scrollWidth - track.clientWidth;
        const current = Math.round(
          (track.scrollLeft / maxScroll) * (advisorsPreview.length - 1),
        );
        navigate(current + 1, true);
      }
    };
    const timer = window.setInterval(advance, 4200);
    return () => window.clearInterval(timer);
  }, [navigate, paused]);

  return (
    <section
      id="comisionistas"
      className={`${styles.container} ${styles.advisors}`}
      aria-labelledby="advisors-title"
      aria-roledescription={tx('carrusel', 'carousel')}
    >
      <div className={styles.advisorsHeading}>
        <div className={styles.advisorsIntro}>
          <span className={styles.advisorsIntroIcon} aria-hidden="true">
            <Icon name="users" size={26} />
          </span>
          <div>
            <p className={styles.eyebrow}>
              {tx(
                'Acompañamiento para tus inversiones',
                'Support for your investments',
              )}
            </p>
            <h2 id="advisors-title" className={styles.sectionTitle}>
              {tx('Conoce a tus próximos asesores', 'Meet your next advisors')}
            </h2>
            <p className={styles.advisorsSubtitle}>
              {tx(
                'Perfiles y métricas de demostración para explorar cómo se presenta el acompañamiento de un comisionista.',
                'Sample profiles and metrics that show how broker guidance is presented.',
              )}
            </p>
          </div>
        </div>
        <div className={styles.advisorControls}>
          <UpcomingButton
            feature={tx('Directorio de comisionistas', 'Brokers directory')}
            className={styles.directoryButton}
          >
            {tx('Ver Directorio Completo →', 'View Full Directory →')}
          </UpcomingButton>
        </div>
      </div>
      <div
        ref={viewport}
        className={styles.advisorViewport}
        role="group"
        aria-label={tx('Perfiles de comisionistas', 'Broker profiles')}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();
            navigate(active + (event.key === 'ArrowRight' ? 1 : -1));
          } else if (event.key === 'Home' || event.key === 'End') {
            event.preventDefault();
            navigate(event.key === 'Home' ? 0 : advisorsPreview.length - 1);
          }
        }}
        onScroll={(event) => {
          const el = event.currentTarget;
          const maxScroll = el.scrollWidth - el.clientWidth;
          if (maxScroll > 0)
            setActive(
              Math.round(
                (el.scrollLeft / maxScroll) * (advisorsPreview.length - 1),
              ),
            );
        }}
      >
        {advisorsPreview.map((advisor, index) => (
          <article
            key={index}
            className={styles.advisorCard}
            id={`advisor-card-${index}`}
          >
            <span className={styles.advisorBadge}>
              {locale === 'en' ? advisor.badgeEn : advisor.badge}
            </span>
            <div className={styles.advisorIdentity}>
              <Image
                src={advisor.photo}
                alt={advisor.name}
                width={64}
                height={64}
              />
              <div className={styles.advisorIdentityMeta}>
                <h3 className={styles.advisorName}>{advisor.name}</h3>
                <p className={styles.advisorLicense}>
                  {locale === 'en' ? advisor.licenseEn : advisor.license}
                </p>
                <span className={styles.advisorRating}>{advisor.rating}</span>{' '}
                <small className={styles.advisorProposals}>
                  {locale === 'en' ? advisor.proposalsEn : advisor.proposals}
                </small>
              </div>
            </div>
            <p className={styles.advisorDescription}>
              {locale === 'en' ? advisor.descriptionEn : advisor.description}
            </p>
            <dl className={styles.advisorMetrics}>
              <div>
                <dt>{tx('Portafolio activo', 'Active portfolio')}</dt>
                <dd>{advisor.portfolio}</dd>
              </div>
              <div>
                <dt>{tx('Tasa de éxito', 'Success rate')}</dt>
                <dd>{advisor.success}</dd>
              </div>
              <div>
                <dt>{tx('Especialidad:', 'Specialty:')}</dt>
                <dd>
                  {locale === 'en' ? advisor.specialtyEn : advisor.specialty}
                </dd>
              </div>
            </dl>
            <UpcomingButton
              feature={`${tx('Solicitar propuesta', 'Request proposal')} · ${advisor.name}`}
              className={styles.primaryButton}
            >
              {tx('Solicitar Propuesta ↗', 'Request Proposal ↗')}
            </UpcomingButton>
          </article>
        ))}
      </div>
      <div className={styles.advisorBottom}>
        <button
          className={styles.advisorMotion}
          type="button"
          aria-label={
            paused
              ? tx('Reanudar carrusel', 'Resume carousel')
              : tx('Pausar carrusel', 'Pause carousel')
          }
          onClick={() => setPaused(!paused)}
        >
          <span aria-hidden="true">{paused ? '▶' : 'Ⅱ'}</span>
        </button>
        <div
          className={styles.advisorDots}
          role="group"
          aria-label={tx('Diapositivas de comisionistas', 'Broker slides')}
        >
          {advisorsPreview.map((advisor, index) => (
            <button
              key={advisor.name}
              type="button"
              aria-label={`${tx('Ver comisionista', 'View broker')} ${index + 1}`}
              aria-pressed={active === index}
              aria-controls={`advisor-card-${index}`}
              onClick={() => navigate(index, true)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
