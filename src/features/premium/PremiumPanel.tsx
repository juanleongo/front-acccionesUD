'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Icon } from '@/components/ui/Icon';
import { LoadingState } from '@/components/ui/LoadingState';
import {
  PremiumSubscription,
  PremiumPlans,
  PremiumPayments,
} from './PremiumBilling';
import { PremiumBadge, PremiumDialog, PremiumMoney } from './PremiumUi';
import { premiumErrorMessage } from './premium-errors';
import { useLocale } from '@/lib/i18n';
import { isAdministrationOnly } from '@/lib/workspace-access';
import * as api from './premium-api';
import { PremiumTools } from './PremiumTools';
import styles from './premium.module.css';
const liveStatuses = ['active', 'trialing', 'past_due'];
export function PremiumPanel({
  returnStatus,
}: {
  returnStatus?: 'success' | 'cancel';
}) {
  const { tx } = useLocale();
  const router = useRouter();
  const client = useQueryClient();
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
  const user = useQuery({
    queryKey: ['premium', 'entitlement'],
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
    refetchInterval: (query) =>
      returnStatus === 'success' &&
      !isAdministrationOnly(query.state.data?.roles ?? []) &&
      !query.state.data?.is_premium &&
      query.state.dataUpdateCount < 12
        ? 5000
        : false,
  });
  const uid = user.data?.user_id;
  const administrationOnly = isAdministrationOnly(user.data?.roles ?? []);
  const investor = Boolean(user.data?.roles.includes('investor'));
  useEffect(() => {
    if (administrationOnly) router.replace('/admin');
  }, [administrationOnly, router]);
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
    enabled: investor,
    retry: false,
  });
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
      returnStatus === 'success' &&
      query.state.dataUpdateCount < 12 &&
      !['active', 'trialing'].includes(
        query.state.data?.subscription?.status ?? '',
      )
        ? 5000
        : false,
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
    enabled: investor,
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
  const subscription = current.data?.subscription;
  const active = liveStatuses.includes(subscription?.status ?? '');
  const planName = (code: string) =>
    code === 'monthly'
      ? tx('Mensual', 'Monthly')
      : code === 'annual'
        ? tx('Anual', 'Annual')
        : code;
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
    if (lock.current) return;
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
  if (user.isPending || administrationOnly) {
    return (
      <LoadingState
        label={
          administrationOnly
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
          {user.data && (
            <PremiumBadge
              status={user.data.is_premium ? 'premium' : 'standard'}
            />
          )}
          <button
            type="button"
            className={styles.secondaryButton}
            disabled={busy || refreshing || user.isPending || Boolean(confirm)}
            aria-busy={refreshing}
            onClick={() => void refreshStatus()}
          >
            <Icon name="exchange" size={17} />
            {refreshing
              ? tx('Consultando…', 'Checking…')
              : tx('Actualizar estado', 'Refresh status')}
          </button>
        </div>
      </header>
      {returnStatus && (
        <div className={styles.returnNotice} role="status">
          <span className={styles.iconTile}>
            <Icon name={returnStatus === 'success' ? 'shield' : 'info'} />
          </span>
          <div>
            <strong>
              {returnStatus === 'success'
                ? tx('Estado de tu suscripción', 'Your subscription status')
                : tx(
                    'Has vuelto del proceso de pago',
                    'You returned from checkout',
                  )}
            </strong>
            <p className={styles.note}>
              {returnStatus === 'success'
                ? tx(
                    'Has regresado de Stripe. El acceso premium solo se activa cuando el servidor confirma el pago.',
                    'You returned from Stripe. Premium access activates only after server confirmation.',
                  )
                : tx(
                    'Saliste del proceso de pago. Consulta el estado antes de iniciar otro intento.',
                    'You left checkout. Check the status before starting another attempt.',
                  )}
            </p>
          </div>
        </div>
      )}
      {[user, plans, current, payments]
        .filter((query) => query.isError)
        .map((query, i) => (
          <div key={i} role="alert" className={styles.error}>
            <span>{premiumErrorMessage(query.error, tx)}</span>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => void query.refetch()}
            >
              {tx('Reintentar', 'Retry')}
            </button>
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
      {investor && (
        <>
          <div className={styles.billingLayout}>
            <PremiumSubscription
              subscription={subscription}
              nextChargeAt={current.data?.next_charge_at}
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
            <PremiumPlans
              plans={plans.data}
              loading={plans.isPending}
              canSubscribe={current.isSuccess && !active}
              busy={busy || refreshing}
              onChoose={(code) => {
                setSelectedPlan(code);
                setConfirm('checkout');
                setConsent(false);
                setCheckoutUrl('');
                setError('');
              }}
            />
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
        </>
      )}
      {user.data?.is_premium ? (
        <PremiumTools userId={user.data.user_id} />
      ) : (
        user.isSuccess && (
          <div className={styles.accessNote}>
            <Icon name="lock" />
            <p className={styles.note}>
              {tx(
                'Las listas y alertas se habilitan al confirmar tu acceso premium.',
                'Watchlists and alerts become available after premium access is confirmed.',
              )}
            </p>
          </div>
        )
      )}
      {confirm && (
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
