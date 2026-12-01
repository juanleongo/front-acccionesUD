'use client';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Icon } from '@/components/ui/Icon';
import { LoadingState } from '@/components/ui/LoadingState';
import { isUnauthorizedApiError } from '@/lib/api/errors';
import {
  PremiumSubscription,
  PremiumPlans,
  PremiumPayments,
} from './PremiumBilling';
import { PremiumBadge, PremiumDialog, PremiumMoney } from './PremiumUi';
import { premiumErrorMessage } from './premium-errors';
import { useLocale } from '@/lib/i18n';
import { staffOnlyHome } from '@/lib/workspace-access';
import * as api from './premium-api';
import { PremiumTools } from './PremiumTools';
import styles from './premium.module.css';
const liveStatuses = ['active', 'trialing', 'past_due'];
const entitlementKey = ['premium', 'entitlement'] as const;
const premiumTabs = ['billing', 'tools'] as const;
type PremiumTab = (typeof premiumTabs)[number];
function checkoutPollDelay(state: {
  dataUpdateCount: number;
  errorUpdateCount: number;
  error: unknown;
}) {
  const attempts = state.dataUpdateCount + state.errorUpdateCount;
  if (attempts >= 15 || isUnauthorizedApiError(state.error)) return false;
  return attempts < 6 ? 2000 : 5000;
}

export function PremiumPanel({
  returnStatus,
}: {
  returnStatus?: 'success' | 'cancel';
}) {
  const { tx } = useLocale();
  const router = useRouter();
  const client = useQueryClient();
  const tabsId = useId();
  const [activeTab, setActiveTab] = useState<PremiumTab>('tools');
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'annual'>(
    'monthly',
  );
  const [confirm, setConfirm] = useState<'checkout' | 'cancel' | null>(null);
  const [reason, setReason] = useState('');
  const [consent, setConsent] = useState(false);
  const [cursors, setCursors] = useState(['']);
  const [paymentId, setPaymentId] = useState('');
  const [checkoutUrl, setCheckoutUrl] = useState('');
  const afterCheckout = returnStatus === 'success';
  const signInHref = returnStatus
    ? `/login?checkout=${returnStatus}`
    : '/login';
  const user = useQuery({
    queryKey: entitlementKey,
    queryFn: ({ signal }) =>
      api.premiumRequest(
        'users/me',
        api.entitlementSchema,
        'GET',
        undefined,
        undefined,
        signal,
      ),
    retry: false,
    refetchOnMount: afterCheckout ? 'always' : true,
    refetchInterval: (query) =>
      afterCheckout &&
      !staffOnlyHome(query.state.data?.roles ?? []) &&
      !query.state.data?.is_premium
        ? checkoutPollDelay(query.state)
        : false,
  });
  const uid = user.data?.user_id;
  const staffHome = staffOnlyHome(user.data?.roles ?? []);
  const investor = Boolean(user.data?.roles.includes('investor'));
  const hasPremium = user.data?.is_premium === true;
  const signInRequired = isUnauthorizedApiError(user.error);
  const canUseTools = hasPremium && !signInRequired;
  const showTabs = canUseTools && investor;
  const selectedTab = canUseTools
    ? showTabs
      ? activeTab
      : 'tools'
    : 'billing';
  const entitlementState = client.getQueryState(entitlementKey);
  const checkingPayment =
    !hasPremium &&
    (user.isFetching ||
      !entitlementState ||
      checkoutPollDelay(entitlementState) !== false);
  useEffect(() => {
    if (staffHome) router.replace(staffHome);
  }, [staffHome, router]);
  const current = useQuery({
    queryKey: ['premium', uid, 'current'],
    queryFn: ({ signal }) =>
      api.premiumRequest(
        'subscriptions/me',
        api.currentSchema,
        'GET',
        undefined,
        undefined,
        signal,
      ),
    enabled: investor,
    retry: false,
    refetchInterval: (query) =>
      afterCheckout &&
      !['active', 'trialing'].includes(
        query.state.data?.subscription?.status ?? '',
      )
        ? checkoutPollDelay(query.state)
        : false,
  });
  const subscription = current.data?.subscription;
  const active = liveStatuses.includes(subscription?.status ?? '');
  const showPlans =
    investor && !afterCheckout && !hasPremium && current.isSuccess && !active;
  const plans = useQuery({
    queryKey: ['premium', uid, 'plans'],
    queryFn: ({ signal }) =>
      api.premiumRequest(
        'subscriptions/plans',
        z.array(api.planSchema),
        'GET',
        undefined,
        undefined,
        signal,
      ),
    enabled: showPlans,
    retry: false,
  });
  const payments = useQuery({
    queryKey: ['premium', uid, 'payments', cursors.at(-1)],
    queryFn: ({ signal }) =>
      api.premiumRequest(
        'subscriptions/me/payments',
        api.paymentsSchema,
        'GET',
        undefined,
        {
          page_size: '10',
          ...(cursors.at(-1) ? { cursor: cursors.at(-1)! } : {}),
        },
        signal,
      ),
    enabled: investor && (!afterCheckout || hasPremium),
    retry: false,
  });
  const detail = useQuery({
    queryKey: ['premium', uid, 'payment', paymentId],
    queryFn: ({ signal }) =>
      api.premiumRequest(
        `subscriptions/me/payments/${paymentId}`,
        api.paymentSchema,
        'GET',
        undefined,
        undefined,
        signal,
      ),
    enabled: investor && Boolean(paymentId),
    retry: false,
  });
  const planName = (code: string) =>
    code === 'monthly'
      ? tx('Mensual', 'Monthly')
      : code === 'annual'
        ? tx('Anual', 'Annual')
        : code;
  useEffect(() => {
    if (!afterCheckout || !hasPremium) return;
    void client.invalidateQueries({ queryKey: ['users'] });
    void client.invalidateQueries({ queryKey: ['premium', uid, 'current'] });
    void client.invalidateQueries({ queryKey: ['premium', uid, 'payments'] });
  }, [afterCheckout, client, hasPremium, uid]);
  async function refreshStatus() {
    if (lock.current) return;
    lock.current = true;
    setRefreshing(true);
    setError('');
    setNotice('');
    try {
      // Query invalidation normally swallows refetch errors. Wait for every
      // active request and require successful responses before confirming it.
      const queries = client.getQueryCache().findAll({
        type: 'active',
        predicate: ({ queryKey }) =>
          queryKey[0] === 'premium' || queryKey[0] === 'users',
      });
      const results = await Promise.allSettled(
        queries.map(({ queryKey }) =>
          client.invalidateQueries(
            { queryKey, exact: true, refetchType: 'active' },
            { throwOnError: true },
          ),
        ),
      );
      const failed = results.find((result) => result.status === 'rejected');
      if (failed?.status === 'rejected') throw failed.reason;
      setNotice(
        tx('Estado consultado correctamente.', 'Status checked successfully.'),
      );
    } catch {
      setError(
        tx(
          'No se pudo actualizar el estado. Inténtalo de nuevo.',
          'Could not refresh the status. Please try again.',
        ),
      );
    } finally {
      setRefreshing(false);
      lock.current = false;
    }
  }
  async function execute() {
    if (lock.current || (confirm === 'checkout' && !showPlans)) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (confirm === 'checkout') {
        const result = await api.startCheckout(selectedPlan);
        setCheckoutUrl(result.url);
        setConfirm(null);
        window.location.assign(result.url);
      } else {
        await api.cancelSubscription(reason);
        setNotice(
          tx(
            'Cancelación programada al finalizar el período contratado.',
            'Cancellation scheduled for the end of the billing period.',
          ),
        );
        setConfirm(null);
        setReason('');
      }
      await client.invalidateQueries({ queryKey: ['premium'] });
      await client.invalidateQueries({ queryKey: ['users'] });
    } catch (e) {
      setError(premiumErrorMessage(e, tx));
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  const selected = plans.data?.find((plan) => plan.code === selectedPlan);
  if (user.isPending || staffHome) {
    return (
      <LoadingState
        label={
          staffHome
            ? tx('Abriendo administración…', 'Opening administration…')
            : tx('Consultando tu cuenta…', 'Loading your account…')
        }
      />
    );
  }
  return (
    <section className={styles.container} aria-label="Premium">
      <header className={styles.hero}>
        <div className={styles.heading}>
          <span className={styles.iconTile}>
            <Icon name="star" size={26} />
          </span>
          <div className={styles.headingText}>
            <span className={styles.eyebrow}>
              {tx('TU ESPACIO PREMIUM', 'YOUR PREMIUM WORKSPACE')}
            </span>
            <h2 className={styles.heroTitle}>
              <span>{tx('Mi cuenta', 'My')}</span>{' '}
              <em>{tx('Premium', 'Premium account')}</em>
            </h2>
            <p className={styles.note}>
              {tx(
                'Organiza tus ideas, sigue tus acciones y gestiona tu suscripción.',
                'Organize your ideas, follow stocks and manage your subscription.',
              )}
            </p>
          </div>
        </div>
        <div className={styles.heroActions}>
          {user.data && (!afterCheckout || hasPremium) && (
            <PremiumBadge status={hasPremium ? 'premium' : 'standard'} />
          )}
          {!signInRequired && (
            <button
              type="button"
              className={styles.secondaryButton}
              disabled={
                busy || refreshing || user.isPending || Boolean(confirm)
              }
              aria-busy={refreshing}
              onClick={() => void refreshStatus()}
            >
              <Icon name="exchange" size={17} />
              {refreshing
                ? tx('Consultando…', 'Checking…')
                : tx('Actualizar estado', 'Refresh status')}
            </button>
          )}
        </div>
      </header>
      {returnStatus && !signInRequired && (
        <div className={styles.returnNotice} role="status">
          <span className={styles.iconTile}>
            <Icon name={returnStatus === 'success' ? 'shield' : 'info'} />
          </span>
          <div>
            <strong>
              {afterCheckout
                ? hasPremium
                  ? tx('Acceso confirmado', 'Access confirmed')
                  : checkingPayment
                    ? tx(
                        'Comprobando tu suscripción…',
                        'Checking your subscription…',
                      )
                    : tx('Confirmación pendiente', 'Confirmation pending')
                : tx(
                    'Has vuelto del proceso de pago',
                    'You returned from checkout',
                  )}
            </strong>
            <p className={styles.note}>
              {afterCheckout
                ? hasPremium
                  ? tx(
                      'Tus listas de seguimiento y alertas ya están disponibles.',
                      'Your watchlists and alerts are now available.',
                    )
                  : checkingPayment
                    ? tx(
                        'Estamos consultando al servidor. Tus herramientas se habilitarán en cuanto se confirme el acceso.',
                        'We are checking with the server. Your tools will unlock as soon as access is confirmed.',
                      )
                    : tx(
                        'Aún no podemos confirmar el acceso. Usa Actualizar estado para consultar de nuevo el mismo pago.',
                        'Access is still awaiting confirmation. Use Refresh status to check the same payment again.',
                      )
                : tx(
                    'Saliste del proceso de pago. Consulta el estado antes de iniciar otro intento.',
                    'You left checkout. Check the status before starting another attempt.',
                  )}
            </p>
          </div>
        </div>
      )}
      {[user, current, payments, ...(showPlans ? [plans] : [])]
        .filter((query) => query.isError)
        .map((query, i) => (
          <div key={i} role="alert" className={styles.error}>
            {isUnauthorizedApiError(query.error) ? (
              <>
                <span>
                  {afterCheckout
                    ? tx(
                        'Inicia sesión con la misma cuenta para consultar tu suscripción. No tienes que hacer otro pago.',
                        'Sign in with the same account to check your subscription. You do not need to pay again.',
                      )
                    : premiumErrorMessage(query.error, tx)}
                </span>
                <Link href={signInHref} className={styles.secondaryButton}>
                  {tx('Iniciar sesión', 'Sign in')}
                </Link>
              </>
            ) : (
              <>
                <span>{premiumErrorMessage(query.error, tx)}</span>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => void query.refetch()}
                >
                  {tx('Reintentar', 'Retry')}
                </button>
              </>
            )}
          </div>
        ))}
      {user.isSuccess && !investor && (
        <p className={styles.info}>
          {tx(
            'La contratación de planes requiere un perfil de inversionista.',
            'Subscription management requires an investor role.',
          )}
        </p>
      )}
      {error && !confirm && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className={styles.success}>
          {notice}
        </p>
      )}
      {showTabs && (
        <div
          className={styles.premiumTabs}
          role="tablist"
          aria-label={tx('Secciones Premium', 'Premium sections')}
          onKeyDown={(event) => {
            let next: PremiumTab;
            switch (event.key) {
              case 'Home':
                next = 'billing';
                break;
              case 'End':
                next = 'tools';
                break;
              case 'ArrowLeft':
              case 'ArrowRight':
                next = selectedTab === 'tools' ? 'billing' : 'tools';
                break;
              default:
                return;
            }
            event.preventDefault();
            setActiveTab(next);
            document.getElementById(`${tabsId}-${next}-tab`)?.focus();
          }}
        >
          {premiumTabs.map((tab) => (
            <button
              type="button"
              role="tab"
              key={tab}
              id={`${tabsId}-${tab}-tab`}
              aria-selected={tab === selectedTab}
              aria-controls={`${tabsId}-${tab}-panel`}
              tabIndex={tab === selectedTab ? 0 : -1}
              onClick={() => setActiveTab(tab)}
            >
              <Icon name={tab === 'tools' ? 'star' : 'file'} size={17} />
              {tab === 'tools'
                ? tx('Herramientas', 'Tools')
                : tx('Suscripción y pagos', 'Subscription and payments')}
            </button>
          ))}
        </div>
      )}
      {canUseTools && user.data && (
        <div
          id={`${tabsId}-tools-panel`}
          role={showTabs ? 'tabpanel' : undefined}
          aria-labelledby={showTabs ? `${tabsId}-tools-tab` : undefined}
          hidden={selectedTab !== 'tools'}
        >
          <PremiumTools key={user.data.user_id} userId={user.data.user_id} />
        </div>
      )}
      {investor && (!afterCheckout || hasPremium) && (
        <div
          className={styles.billingPanel}
          id={`${tabsId}-billing-panel`}
          role={showTabs ? 'tabpanel' : undefined}
          aria-labelledby={showTabs ? `${tabsId}-billing-tab` : undefined}
          hidden={selectedTab !== 'billing'}
        >
          <div className={showPlans ? styles.billingLayout : undefined}>
            <PremiumSubscription
              subscription={subscription}
              nextChargeAt={current.data?.next_charge_at}
              hasPremium={hasPremium}
              loading={current.isPending}
              available={current.isSuccess}
              canCancel={active && !subscription?.cancel_at_period_end}
              busy={busy || refreshing}
              onCancel={() => {
                setConfirm('cancel');
                setConsent(false);
                setError('');
              }}
            />
            {showPlans && (
              <PremiumPlans
                plans={plans.data}
                loading={plans.isPending}
                busy={busy || refreshing}
                onChoose={(code) => {
                  setSelectedPlan(code);
                  setConfirm('checkout');
                  setConsent(false);
                  setCheckoutUrl('');
                  setError('');
                }}
              />
            )}
          </div>
          <PremiumPayments
            items={payments.data?.items}
            loading={payments.isPending}
            pageNumber={cursors.length}
            fetching={payments.isFetching}
            hasNext={Boolean(payments.data?.next_cursor)}
            onPrevious={() => {
              setCursors((values) => values.slice(0, -1));
              setPaymentId('');
            }}
            onNext={() => {
              setCursors((values) => [...values, payments.data!.next_cursor!]);
              setPaymentId('');
            }}
            onInspect={setPaymentId}
            detail={paymentId ? detail.data : undefined}
            detailLoading={Boolean(paymentId) && detail.isPending}
            detailError={
              paymentId && detail.isError
                ? premiumErrorMessage(detail.error, tx)
                : ''
            }
            onCloseDetail={() => setPaymentId('')}
            onRetryDetail={() => void detail.refetch()}
          />
        </div>
      )}
      {!afterCheckout && !hasPremium && user.isSuccess && (
        <div className={styles.accessNote}>
          <Icon name="lock" />
          <p className={styles.note}>
            {tx(
              'Las listas y alertas se habilitan al confirmar tu acceso premium.',
              'Watchlists and alerts become available after premium access is confirmed.',
            )}
          </p>
        </div>
      )}
      {(confirm === 'cancel' || (confirm === 'checkout' && showPlans)) && (
        <PremiumDialog
          title={
            confirm === 'checkout'
              ? tx('Confirmar contratación', 'Confirm subscription')
              : tx('Confirmar cancelación', 'Confirm cancellation')
          }
          hint={
            confirm === 'checkout'
              ? tx(
                  'Revisa tu plan antes de continuar al pago seguro.',
                  'Review your plan before continuing to secure checkout.',
                )
              : tx(
                  'La cancelación detiene la siguiente renovación; no termina anticipadamente el período actual.',
                  'Cancellation stops the next renewal; it does not end the current period early.',
                )
          }
          busy={busy}
          onClose={() => {
            setConfirm(null);
            setError('');
          }}
        >
          <form
            className={styles.confirmForm}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (!consent || (confirm === 'cancel' && !reason.trim())) return;
              void execute();
            }}
          >
            {confirm === 'checkout' && selected && (
              <div className={styles.selectedPlan}>
                <strong>{planName(selectedPlan)}</strong>
                <div className={styles.price}>
                  <PremiumMoney
                    amount={selected.price}
                    currency={selected.currency}
                  />
                </div>
                <p className={styles.note}>
                  {tx(
                    'Se renueva automáticamente hasta que canceles.',
                    'Renews automatically until canceled.',
                  )}
                </p>
              </div>
            )}
            {confirm === 'cancel' && (
              <label className={styles.field}>
                {tx('Motivo', 'Reason')}
                <textarea
                  className={styles.input}
                  maxLength={500}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  disabled={busy}
                />
              </label>
            )}
            <label className={styles.consent}>
              <input
                type="checkbox"
                checked={consent}
                disabled={busy}
                onChange={(event) => setConsent(event.target.checked)}
              />
              <span>
                {tx(
                  'Confirmo que he leído las condiciones anteriores.',
                  'I confirm I have read the conditions above.',
                )}
              </span>
            </label>
            {error && (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            )}
            <div className={styles.row}>
              <button
                className={
                  confirm === 'cancel' ? styles.dangerButton : styles.button
                }
                disabled={
                  busy || !consent || (confirm === 'cancel' && !reason.trim())
                }
              >
                {busy
                  ? tx('Procesando…', 'Processing…')
                  : tx('Confirmar', 'Confirm')}
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                disabled={busy}
                onClick={() => {
                  setConfirm(null);
                  setError('');
                }}
              >
                {tx('Volver', 'Back')}
              </button>
            </div>
          </form>
        </PremiumDialog>
      )}
      {checkoutUrl && (
        <a className={styles.secondaryButton} href={checkoutUrl}>
          {tx('Continuar en Stripe', 'Continue to Stripe')}
        </a>
      )}
    </section>
  );
}
