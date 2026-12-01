'use client';

import type { z } from 'zod';
import { Icon } from '@/components/ui/Icon';
import { LoadingState } from '@/components/ui/LoadingState';
import { formatMarketDateTime } from '@/lib/formatters';
import { useLocale } from '@/lib/i18n';
import type * as api from './premium-api';
import {
  PremiumBadge,
  PremiumDialog,
  PremiumEmpty,
  PremiumMoney,
} from './PremiumUi';
import styles from './premium.module.css';

type Plan = z.infer<typeof api.planSchema>;
type Subscription = z.infer<typeof api.subscriptionSchema>;
type Payment = z.infer<typeof api.paymentSchema>;

export function PremiumSubscription({
  subscription,
  nextChargeAt,
  hasPremium,
  loading,
  available,
  canCancel,
  busy,
  onCancel,
}: {
  subscription: Subscription | null | undefined;
  nextChargeAt: string | null | undefined;
  hasPremium: boolean;
  loading: boolean;
  available: boolean;
  canCancel: boolean;
  busy: boolean;
  onCancel: () => void;
}) {
  const { tx, locale } = useLocale();
  const date = (value: string | null | undefined) =>
    value
      ? formatMarketDateTime(value, locale, { timeZone: 'America/New_York' })
      : tx('No disponible', 'Unavailable');
  return (
    <section className={styles.card}>
      <header className={styles.heading}>
        <span className={styles.iconTile}>
          <Icon name="shield" />
        </span>
        <div className={styles.headingText}>
          <h3 className={styles.title}>
            {hasPremium && !subscription
              ? tx('Acceso y facturación', 'Access and billing')
              : tx('Suscripción actual', 'Current subscription')}
          </h3>
          <p className={styles.note}>
            {tx(
              'Consulta si tu cuenta tiene un plan de pago y cuándo se renueva.',
              'Check whether your account has a paid plan and when it renews.',
            )}
          </p>
        </div>
      </header>
      {loading ? (
        <LoadingState
          mode="compact"
          label={tx('Consultando suscripción…', 'Loading subscription…')}
        />
      ) : subscription ? (
        <div className={styles.stack}>
          <div className={styles.row}>
            <strong>
              {subscription.plan === 'monthly'
                ? tx('Premium mensual', 'Monthly Premium')
                : tx('Premium anual', 'Annual Premium')}
            </strong>
            <PremiumBadge status={subscription.status} />
          </div>
          <dl className={styles.summary}>
            <div>
              <dt>{tx('Inicio del período', 'Period started')}</dt>
              <dd>{date(subscription.current_period_start)}</dd>
            </div>
            <div>
              <dt>{tx('Fin del período', 'Period ends')}</dt>
              <dd>{date(subscription.current_period_end)}</dd>
            </div>
            <div>
              <dt>
                {subscription.cancel_at_period_end
                  ? tx('Renovación', 'Renewal')
                  : tx('Próximo cobro', 'Next charge')}
              </dt>
              <dd>
                {subscription.cancel_at_period_end
                  ? tx(
                      'Cancelada al finalizar el período',
                      'Canceled at period end',
                    )
                  : date(nextChargeAt)}
              </dd>
            </div>
          </dl>
          {subscription.cancel_at_period_end && (
            <p className={styles.info}>
              {tx(
                'Conservas el acceso hasta el final del período contratado.',
                'You keep access until the end of your billing period.',
              )}
            </p>
          )}
          {canCancel && (
            <div>
              <button
                type="button"
                className={styles.secondaryButton}
                disabled={busy}
                onClick={onCancel}
              >
                {tx('Cancelar renovación', 'Cancel renewal')}
              </button>
            </div>
          )}
        </div>
      ) : available && hasPremium ? (
        <p className={styles.success}>
          <Icon name="shield" size={18} />
          {tx(
            'Tu acceso Premium está habilitado. Tu cuenta no tiene una suscripción de pago registrada.',
            'Your Premium access is enabled. There is no paid subscription on your account.',
          )}
        </p>
      ) : available ? (
        <PremiumEmpty
          title={tx(
            'No tienes una suscripción contratada.',
            'No subscription purchased yet.',
          )}
          detail={tx(
            'Puedes elegir un plan para organizar tus listas y objetivos de precio.',
            'Choose a plan to organize your watchlists and price targets.',
          )}
        />
      ) : null}
    </section>
  );
}

export function PremiumPlans({
  plans,
  loading,
  busy,
  onChoose,
}: {
  plans: readonly Plan[] | undefined;
  loading: boolean;
  busy: boolean;
  onChoose: (code: 'monthly' | 'annual') => void;
}) {
  const { tx } = useLocale();
  const monthly = plans?.find((plan) => plan.code === 'monthly');
  const annual = plans?.find((plan) => plan.code === 'annual');
  // Display-only comparison. Checkout continues using the server's plan code.
  const saving =
    monthly && annual && monthly.currency === annual.currency
      ? Math.round(Number(monthly.price) * 100) * 12 -
        Math.round(Number(annual.price) * 100)
      : 0;
  return (
    <section
      className={styles.plansSection}
      aria-labelledby="premium-plans-title"
    >
      <header className={styles.sectionIntro}>
        <span className={styles.eyebrow}>
          {tx('A TU RITMO', 'AT YOUR PACE')}
        </span>
        <h3 id="premium-plans-title" className={styles.sectionTitle}>
          {tx('Elige cómo quieres continuar', 'Choose how to continue')}
        </h3>
        <p className={styles.note}>
          {tx(
            'Las mismas herramientas. Tú eliges el período.',
            'The same tools. You choose the billing period.',
          )}
        </p>
      </header>
      {loading ? (
        <LoadingState
          mode="compact"
          label={tx('Consultando planes…', 'Loading plans…')}
        />
      ) : plans?.length === 0 ? (
        <PremiumEmpty
          title={tx('No hay planes disponibles.', 'No plans available.')}
          detail={tx(
            'Vuelve a consultar los planes más tarde.',
            'Check again later for available plans.',
          )}
        />
      ) : (
        <div className={styles.planGrid}>
          {plans?.map((plan) => (
            <article
              key={plan.code}
              className={styles.planCard}
              data-annual={plan.code === 'annual'}
            >
              <div className={styles.planTop}>
                <span className={styles.planLabel}>PREMIUM</span>
                <Icon
                  name={plan.code === 'monthly' ? 'calendar' : 'star'}
                  size={22}
                />
              </div>
              <div>
                <h4 className={styles.planTitle}>
                  {plan.code === 'monthly'
                    ? tx('Mes a mes.', 'Month by month.')
                    : tx(
                        'Un año de posibilidades.',
                        'A year of possibilities.',
                      )}
                </h4>
                <p className={styles.note}>
                  {plan.code === 'monthly'
                    ? tx('Premium mensual', 'Monthly Premium')
                    : tx('Premium anual', 'Annual Premium')}
                </p>
              </div>
              <div className={styles.planPriceBlock}>
                <div className={styles.planPrice}>
                  <PremiumMoney amount={plan.price} currency={plan.currency} />
                </div>
                <span className={styles.hint}>
                  {plan.code === 'monthly'
                    ? tx('Un cobro por mes', 'One charge per month')
                    : tx('Un único cobro por año', 'One charge per year')}
                </span>
                {plan.code === 'annual' &&
                  Number.isFinite(saving) &&
                  saving > 0 && (
                    <span className={styles.saving}>
                      <Icon name="check" size={16} />
                      <span>
                        {tx('Ahorras', 'Save')}{' '}
                        <PremiumMoney
                          amount={String(saving / 100)}
                          currency={plan.currency}
                        />{' '}
                        {tx(
                          'frente a 12 pagos mensuales',
                          'compared with 12 monthly payments',
                        )}
                      </span>
                    </span>
                  )}
              </div>
              <ul className={styles.benefits}>
                <li>
                  <Icon name="check" size={17} />
                  {tx(
                    'Listas de seguimiento personalizadas',
                    'Personalized watchlists',
                  )}
                </li>
                <li>
                  <Icon name="check" size={17} />
                  {tx(
                    'Alertas para tus objetivos de precio',
                    'Alerts for your price targets',
                  )}
                </li>
                <li>
                  <Icon name="check" size={17} />
                  {tx(
                    'Pausa y reactiva tus alertas',
                    'Pause and reactivate your alerts',
                  )}
                </li>
              </ul>
              <button
                type="button"
                className={styles.button}
                disabled={busy}
                onClick={() => onChoose(plan.code)}
              >
                {tx('Contratar plan', 'Subscribe')}
                <Icon name="arrow" size={16} />
              </button>
            </article>
          ))}
        </div>
      )}
      <p className={styles.catalogNote}>
        <Icon name="info" size={17} />
        <span>
          {tx(
            'Precios del catálogo actual. La renovación es automática; puedes cancelar la próxima renovación y conservar el período contratado. Las comisiones de tus órdenes se consultan por separado.',
            'Current catalog prices. Renewal is automatic; you can cancel the next renewal and keep access for the current billing period. Order commissions are shown separately.',
          )}
        </span>
      </p>
    </section>
  );
}

export function PremiumPayments({
  items,
  loading,
  pageNumber,
  fetching,
  hasNext,
  onPrevious,
  onNext,
  onInspect,
  detail,
  detailLoading,
  detailError,
  onCloseDetail,
  onRetryDetail,
}: {
  items: readonly Payment[] | undefined;
  loading: boolean;
  pageNumber: number;
  fetching: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onInspect: (id: string) => void;
  detail: Payment | undefined;
  detailLoading: boolean;
  detailError: string;
  onCloseDetail: () => void;
  onRetryDetail: () => void;
}) {
  const { tx, locale } = useLocale();
  const date = (value: string | null) =>
    value
      ? formatMarketDateTime(value, locale, { timeZone: 'America/New_York' })
      : tx('No disponible', 'Unavailable');
  const plan = (value: string) =>
    value === 'monthly'
      ? tx('Mensual', 'Monthly')
      : value === 'annual'
        ? tx('Anual', 'Annual')
        : tx('Suscripción', 'Subscription');
  return (
    <section className={styles.card}>
      <header className={styles.heading}>
        <span className={styles.iconTile}>
          <Icon name="file" />
        </span>
        <div>
          <h3 className={styles.title}>
            {tx('Historial de pagos', 'Payment history')}
          </h3>
          <p className={styles.note}>
            {tx(
              'Cobros de tu suscripción. Las fechas se muestran en hora de Nueva York (ET).',
              'Subscription charges. Dates use New York time (ET).',
            )}
          </p>
        </div>
      </header>
      {loading ? (
        <LoadingState
          mode="compact"
          label={tx('Consultando pagos…', 'Loading payments…')}
        />
      ) : items?.length === 0 ? (
        <PremiumEmpty
          title={tx(
            'Aún no hay pagos registrados.',
            'No payments recorded yet.',
          )}
          detail={tx(
            'Aquí aparecerán tus cobros cuando sean confirmados.',
            'Confirmed charges will appear here.',
          )}
          icon="file"
        />
      ) : (
        items && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption>
                {tx('Pagos de la suscripción', 'Subscription payments')}
              </caption>
              <thead>
                <tr>
                  {[
                    tx('Fecha', 'Date'),
                    tx('Plan', 'Plan'),
                    tx('Monto', 'Amount'),
                    tx('Resultado', 'Result'),
                    tx('Detalle', 'Details'),
                  ].map((label) => (
                    <th scope="col" key={label}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((p) => (
                  <tr key={p.id}>
                    <td data-label={tx('Fecha', 'Date')}>
                      {date(p.occurred_at)}
                    </td>
                    <td data-label={tx('Plan', 'Plan')}>{plan(p.plan)}</td>
                    <td data-label={tx('Monto', 'Amount')}>
                      <PremiumMoney amount={p.amount} currency={p.currency} />
                    </td>
                    <td data-label={tx('Resultado', 'Result')}>
                      <PremiumBadge status={p.result} />
                    </td>
                    <td data-label={tx('Detalle', 'Details')}>
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => onInspect(p.id)}
                      >
                        {tx('Ver detalle', 'View details')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
      <div className={styles.pagination}>
        <button
          type="button"
          className={styles.secondaryButton}
          disabled={pageNumber === 1 || fetching}
          onClick={onPrevious}
        >
          {tx('Anterior', 'Previous')}
        </button>
        <span className={styles.note}>
          {tx('Página', 'Page')} {pageNumber}
        </span>
        <button
          type="button"
          className={styles.secondaryButton}
          disabled={!hasNext || fetching}
          onClick={onNext}
        >
          {tx('Siguiente', 'Next')}
        </button>
      </div>
      {(detail || detailLoading || detailError) && (
        <PremiumDialog
          title={tx('Detalle del pago', 'Payment details')}
          hint={tx(
            'Información del cobro y del período contratado.',
            'Charge and billing period details.',
          )}
          onClose={onCloseDetail}
        >
          {detailLoading ? (
            <LoadingState
              mode="compact"
              label={tx('Consultando detalle…', 'Loading details…')}
            />
          ) : detailError ? (
            <div role="alert" className={styles.error}>
              {detailError}
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={onRetryDetail}
              >
                {tx('Reintentar', 'Retry')}
              </button>
            </div>
          ) : (
            detail && (
              <div className={styles.stack}>
                <div className={styles.price}>
                  <PremiumMoney
                    amount={detail.amount}
                    currency={detail.currency}
                  />
                </div>
                <PremiumBadge status={detail.result} />
                <dl className={styles.summary}>
                  <div>
                    <dt>{tx('Plan', 'Plan')}</dt>
                    <dd>{plan(detail.plan)}</dd>
                  </div>
                  <div>
                    <dt>{tx('Fecha del pago', 'Payment date')}</dt>
                    <dd>{date(detail.occurred_at)}</dd>
                  </div>
                  <div>
                    <dt>{tx('Período contratado', 'Billing period')}</dt>
                    <dd>
                      {date(detail.period_start)} — {date(detail.period_end)}
                    </dd>
                  </div>
                </dl>
              </div>
            )
          )}
        </PremiumDialog>
      )}
    </section>
  );
}
