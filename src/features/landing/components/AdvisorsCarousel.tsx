'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';
import { useLocale } from '@/lib/i18n';
import { advisorsPreview } from '../data/advisors-preview';
import { Icon } from '@/components/ui/Icon';
import { UpcomingButton } from './LandingActions';
import styles from '../landing.module.css';

export function AdvisorsCarousel() {
  const { locale, tx } = useLocale();
  const viewport = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  function navigate(index: number) {
    const next = (index + advisorsPreview.length) % advisorsPreview.length;
    const element = viewport.current;
    if (element) {
      const maxScroll = Math.max(0, element.scrollWidth - element.clientWidth);
      element.scrollLeft =
        (next / Math.max(1, advisorsPreview.length - 1)) * maxScroll;
    }
    setActive(next);
  }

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
                'Explora perfiles profesionales, compara especialidades y encuentra acompañamiento para tus decisiones en los mercados de Estados Unidos.',
                'Explore professional profiles, compare specialties, and find support for your decisions in U.S. markets.',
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
              onClick={() => navigate(index)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
