'use client';

import { Icon, type IconName } from '@/components/ui/Icon';
import type { InterestOptions } from '@/features/interests';
import { useLocale } from '@/lib/i18n';
import type { RegistrationKind } from '../contract';
import styles from '../registration.module.css';

interface InterestGroup {
  key: 'markets' | 'sectors';
  title: string;
  icon: IconName;
  values: string[];
}

const SERVICE_FIELDS = [
  'monthly_report',
  'broker_requested',
  'premium_requested',
] as const;

export interface PreferencesStepFieldsProps {
  kind?: RegistrationKind;
  hidden: boolean;
  disabled: boolean;
  investorLevel: string;
  selectedInterests: string[];
  interestOptions: InterestOptions | undefined;
  interestsPending: boolean;
  interestsError: boolean;
  invalidField: string | null;
  fieldError: string;
  onChangeInvestorLevel: (nextLevel: string) => void;
  onToggleInterest: (interest: string) => void;
  onRemoveInterest: (interest: string) => void;
  onRetryInterests: () => void;
}

export function PreferencesStepFields({
  kind = 'investor',
  hidden,
  disabled,
  investorLevel,
  selectedInterests,
  interestOptions,
  interestsPending,
  interestsError,
  invalidField,
  fieldError,
  onChangeInvestorLevel,
  onToggleInterest,
  onRemoveInterest,
  onRetryInterests,
}: PreferencesStepFieldsProps) {
  const { tx } = useLocale();
  const broker = kind === 'broker';
  const groups = (
    [
      {
        key: 'markets',
        title: tx('Mercados', 'Markets'),
        icon: 'globe',
        values: interestOptions?.markets ?? [],
      },
      {
        key: 'sectors',
        title: tx('Sectores', 'Sectors'),
        icon: 'grid',
        values: interestOptions?.sectors ?? [],
      },
    ] satisfies InterestGroup[]
  ).filter((group) => group.values.length > 0);
  const serviceInvalid =
    invalidField !== null &&
    SERVICE_FIELDS.includes(invalidField as (typeof SERVICE_FIELDS)[number]);

  return (
    <fieldset hidden={hidden} disabled={disabled}>
      <legend>
        <Icon name="trend" size={18} />{' '}
        {broker
          ? tx('Intereses profesionales', 'Professional interests')
          : tx(
              'Preferencias e intereses en mercados de EE. UU.',
              'U.S. Market Preferences & Interests',
            )}
      </legend>
      <div className={styles.grid}>
        {!broker && (
          <div
            className={`${styles.field} ${styles.fullWidth}`}
            data-field="investor_level"
          >
            <label
              className={styles.sectionBlockTitle}
              htmlFor="investor_level_select"
            >
              {tx(
                '1. Nivel de experiencia (opcional)',
                '1. Experience level (optional)',
              )}
            </label>
            <select
              id="investor_level_select"
              name="investor_level"
              value={investorLevel}
              onChange={(e) => onChangeInvestorLevel(e.target.value)}
              tabIndex={-1}
              className={styles.hiddenNativeSelect}
            >
              <option value="">{tx('Sin especificar', 'Unspecified')}</option>
              <option value="beginner">{tx('Principiante', 'Beginner')}</option>
              <option value="experienced">
                {tx('Con experiencia', 'Experienced')}
              </option>
            </select>

            <div
              className={styles.experienceCardsGrid}
              role="radiogroup"
              aria-label={tx(
                'Selector visual de trayectoria bursátil',
                'Visual trading background selector',
              )}
            >
              <button
                type="button"
                role="radio"
                aria-checked={investorLevel === 'beginner'}
                onClick={() =>
                  onChangeInvestorLevel(
                    investorLevel === 'beginner' ? '' : 'beginner',
                  )
                }
                className={`${styles.experienceCard} ${investorLevel === 'beginner' ? styles.experienceCardActive : ''}`}
              >
                <div className={styles.experienceCardTop}>
                  <span className={styles.experienceIcon}>
                    <Icon name="user" size={20} />
                  </span>
                  <span className={styles.experienceRadio} />
                </div>
                <strong>{tx('Principiante', 'Beginner')}</strong>
                <small>
                  {tx(
                    'Iniciando en Wall Street · Instrumentos de menor volatilidad, ETFs y herramientas de aprendizaje.',
                    'Getting started on Wall Street · Lower-volatility instruments, ETFs, and learning tools.',
                  )}
                </small>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={investorLevel === 'experienced'}
                onClick={() =>
                  onChangeInvestorLevel(
                    investorLevel === 'experienced' ? '' : 'experienced',
                  )
                }
                className={`${styles.experienceCard} ${investorLevel === 'experienced' ? styles.experienceCardActive : ''}`}
              >
                <div className={styles.experienceCardTop}>
                  <span className={styles.experienceIcon}>
                    <Icon name="trend" size={20} />
                  </span>
                  <span className={styles.experienceRadio} />
                </div>
                <strong>{tx('Con experiencia', 'Experienced')}</strong>
                <small>
                  {tx(
                    'Operación activa en las bolsas de EE. UU. · Órdenes avanzadas (Limit, Stop Loss, Take Profit) y análisis bursátil.',
                    'Active trading on U.S. exchanges · Advanced order types (Limit, Stop Loss, Take Profit) and market analytics.',
                  )}
                </small>
              </button>
            </div>

            {invalidField === 'investor_level' && fieldError && (
              <small className={styles.fieldError} role="alert">
                {fieldError}
              </small>
            )}
          </div>
        )}

        <div
          className={`${styles.field} ${styles.fullWidth}`}
          data-field="interests"
          role="group"
          aria-labelledby="interests-label"
        >
          <div className={styles.sectorHeaderRow}>
            <span className={styles.sectionBlockTitle} id="interests-label">
              {broker
                ? tx(
                    'Mercados y sectores de interés (opcional)',
                    'Markets and sectors of interest (optional)',
                  )
                : tx('2. Intereses (opcional)', '2. Interests (optional)')}
            </span>
            <span className={styles.sectorCounterBadge}>
              {selectedInterests.length}{' '}
              {selectedInterests.length === 1
                ? tx('seleccionado', 'selected')
                : tx('seleccionados', 'selected')}
            </span>
          </div>

          {broker && (
            <p className={styles.fieldHelp}>
              {tx(
                'Selecciona los mercados y sectores que sigues en tu actividad como comisionista.',
                'Select the markets and sectors you follow in your work as a broker.',
              )}
            </p>
          )}

          {interestsPending && (
            <small className={styles.fieldHelp}>
              {tx(
                'Cargando intereses disponibles…',
                'Loading available interests…',
              )}
            </small>
          )}

          {!interestsPending && interestsError && (
            <p className={styles.fieldHelp} role="alert">
              {tx(
                'No se pudieron cargar los intereses disponibles.',
                'Could not load the available interests.',
              )}{' '}
              <button
                type="button"
                className={styles.termsLink}
                onClick={onRetryInterests}
              >
                {tx('Reintentar', 'Retry')}
              </button>
            </p>
          )}

          {!interestsPending && !interestsError && groups.length === 0 && (
            <small className={styles.fieldHelp}>
              {tx(
                'Todavía no hay intereses disponibles. Puedes continuar y elegirlos más tarde desde tu perfil.',
                'Interests are not available yet. You can continue and pick them later from your profile.',
              )}
            </small>
          )}

          {!interestsPending &&
            !interestsError &&
            groups.map((group) => (
              <div
                key={group.key}
                role="group"
                aria-labelledby={`interests-${group.key}-label`}
              >
                <p
                  className={styles.sectionBlockTitle}
                  id={`interests-${group.key}-label`}
                >
                  {group.title}
                </p>
                <div className={styles.interestCatalogGrid}>
                  {group.values.map((value) => {
                    const isSelected = selectedInterests.includes(value);
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-label={value}
                        aria-pressed={isSelected}
                        onClick={() => onToggleInterest(value)}
                        className={`${styles.interestCard} ${isSelected ? styles.interestCardActive : ''}`}
                      >
                        <div className={styles.interestCardTop}>
                          <span className={styles.interestSectorIcon}>
                            <Icon name={group.icon} size={18} />
                          </span>
                          <span className={styles.interestCheckBadge}>
                            {isSelected ? '✓' : '+'}
                          </span>
                        </div>
                        <strong className={styles.interestCardTitle}>
                          {value}
                        </strong>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

          {invalidField === 'interests' && fieldError && (
            <small className={styles.fieldError} role="alert">
              {fieldError}
            </small>
          )}

          {selectedInterests.length > 0 && (
            <div
              className={styles.selectedInterests}
              aria-label={tx('Intereses seleccionados', 'Selected interests')}
            >
              <span className={styles.selectedTitle}>
                {tx('Intereses seleccionados', 'Selected interests')} (
                {selectedInterests.length}):
              </span>
              <div className={styles.interestChips}>
                {selectedInterests.map((interest) => (
                  <span key={interest} className={styles.interestChip}>
                    {interest}
                    <button
                      type="button"
                      className={styles.chipRemove}
                      onClick={() => onRemoveInterest(interest)}
                      aria-label={`${tx('Quitar', 'Remove')} ${interest}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {selectedInterests.map((interest) => (
        <input key={interest} type="hidden" name="interests" value={interest} />
      ))}

      <div className={styles.servicesSection}>
        <span className={styles.sectionBlockTitle}>
          {broker
            ? tx('Información de mercado', 'Market information')
            : tx(
                '3. Servicios Adicionales y Acompañamiento',
                '3. Additional Services & Advisory',
              )}
        </span>
        <div
          className={`${styles.servicesGrid} ${broker ? styles.professionalServices : ''}`}
        >
          <label
            className={`${styles.check} ${styles.serviceCard}`}
            data-field="monthly_report"
          >
            <div className={styles.serviceCardHeader}>
              <span className={styles.serviceCardIcon}>
                <Icon name="file" size={18} />
              </span>
              <input type="checkbox" name="monthly_report" />
            </div>
            <div className={styles.serviceCardBody}>
              <strong>
                {tx(
                  'Recibir el informe mensual',
                  'Receive monthly market report',
                )}
              </strong>
              <small>
                {tx(
                  'Resumen mensual para seguir el mercado estadounidense.',
                  'Monthly summary to follow U.S. markets.',
                )}
              </small>
            </div>
            <em className={styles.serviceCardTagAccent}>
              {tx('Opcional', 'Optional')}
            </em>
          </label>

          {!broker && (
            <label
              className={`${styles.check} ${styles.serviceCard}`}
              data-field="broker_requested"
            >
              <div className={styles.serviceCardHeader}>
                <span className={styles.serviceCardIcon}>
                  <Icon name="users" size={18} />
                </span>
                <input type="checkbox" name="broker_requested" />
              </div>
              <div className={styles.serviceCardBody}>
                <strong>
                  {tx(
                    'Solicitar acompañamiento de un comisionista',
                    'Request licensed broker guidance',
                  )}
                </strong>
                <small>
                  {tx(
                    'Asesoría personalizada para estructurar tu portafolio en USD.',
                    'Personalized advisory to structure your USD portfolio.',
                  )}
                </small>
              </div>
              <em className={styles.serviceCardTagMuted}>
                {tx('Opcional', 'Optional')}
              </em>
            </label>
          )}

          {!broker && (
            <label
              className={`${styles.check} ${styles.serviceCard}`}
              data-field="premium_requested"
            >
              <div className={styles.serviceCardHeader}>
                <span className={styles.serviceCardIcon}>
                  <Icon name="star" size={18} />
                </span>
                <input type="checkbox" name="premium_requested" />
              </div>
              <div className={styles.serviceCardBody}>
                <strong>
                  {tx('Solicitar el plan prémium', 'Request premium plan')}
                </strong>
                <small>
                  {tx(
                    'Acceso a listas de seguimiento avanzadas y alertas de precio en tiempo real.',
                    'Access to advanced watchlists and real-time price alerts.',
                  )}
                </small>
              </div>
              <em className={styles.serviceCardTagAccent}>
                {tx('Simulación Pro', 'Pro Simulation')}
              </em>
            </label>
          )}
        </div>
        {serviceInvalid && fieldError && (
          <small className={styles.fieldError} role="alert">
            {fieldError}
          </small>
        )}
      </div>
    </fieldset>
  );
}
