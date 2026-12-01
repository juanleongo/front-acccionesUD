'use client';

import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { Icon } from '@/components/ui/Icon';
import { LoadingState } from '@/components/ui/LoadingState';
import { formatMarketDateTime, formatUsd } from '@/lib/formatters';
import { useLocale } from '@/lib/i18n';
import { AssetLogo } from '@/components/market/AssetLogo';
import { formatShareQuantity } from '@/lib/share-quantity';
import type { BrokerEntryContext } from '../brokers-types';
import * as api from '../brokers-api';
import * as schemas from '../brokers-schemas';
import { formatProposalStatus, getProposalStatusTone } from '../broker-labels';
import { BrokerAvatar } from './BrokerAvatar';
import styles from './broker-overview.module.css';

export type BrokerPortalTab =
  'clients' | 'create' | 'proposals' | 'reviews' | 'reports' | 'profile';

export interface BrokerDashboardOverviewProps {
  userId: string;
  firstName: string;
  fullName: string;
  userEmail?: string;
  userPhone?: string;
  mfaEnrolled?: boolean;
  canSwitchToInvestor: boolean;
  workspaceView: 'broker' | 'investor';
  marketSessionSlot?: ReactNode;
  onSwitchWorkspace: (view: 'broker' | 'investor') => void;
  onOpenBrokerTab: (tab: BrokerPortalTab, context?: BrokerEntryContext) => void;
  onNavigateSection: (section: 'markets' | 'notifications' | 'orders') => void;
  onOpenAccountProfile?: () => void;
}

const PROPOSAL_PRIORITY: Record<string, number> = {
  accepted: 0,
  conversion_failed: 1,
  sent: 2,
  approved: 3,
};

export function BrokerDashboardOverview({
  userId,
  firstName,
  fullName,
  userEmail,
  userPhone,
  mfaEnrolled,
  canSwitchToInvestor,
  workspaceView,
  marketSessionSlot,
  onSwitchWorkspace,
  onOpenBrokerTab,
  onOpenAccountProfile,
}: BrokerDashboardOverviewProps) {
  const { locale, tx } = useLocale();
  const baseKey = ['brokers', userId, 'broker'] as const;

  const clientsQuery = useQuery({
    queryKey: [...baseKey, 'clients'],
    queryFn: ({ signal }) => api.fetchBrokerClients(signal),
    staleTime: 10_000,
    retry: false,
    refetchInterval: 30_000,
  });

  const requestsQuery = useQuery({
    queryKey: [...baseKey, 'requests'],
    queryFn: ({ signal }) => api.fetchBrokerLinkRequests(signal),
    staleTime: 10_000,
    retry: false,
    refetchInterval: 30_000,
  });

  const profileQuery = useQuery({
    queryKey: [...baseKey, 'profile'],
    queryFn: ({ signal }) =>
      api.brokerRequest(
        `brokers/${userId}`,
        schemas.brokerSchema,
        'GET',
        undefined,
        undefined,
        signal,
      ),
    enabled: Boolean(userId),
    retry: false,
    refetchInterval: 30_000,
  });

  const proposalsQuery = useQuery({
    queryKey: [...baseKey, 'proposals', {}, ''],
    queryFn: ({ signal }) => api.fetchProposals('broker', {}, signal),
    retry: false,
    refetchInterval: 30_000,
  });

  const acceptedQuery = useQuery({
    queryKey: [...baseKey, 'proposals', { status: 'accepted' }, ''],
    queryFn: ({ signal }) =>
      api.fetchProposals(
        'broker',
        { status: 'accepted', page_size: '10' },
        signal,
      ),
    retry: false,
    refetchInterval: 30_000,
  });

  const reviewsQuery = useQuery({
    queryKey: [...baseKey, 'reviews'],
    queryFn: ({ signal }) =>
      api.brokerRequest(
        'broker/order-reviews',
        z.array(schemas.orderSchema),
        'GET',
        undefined,
        undefined,
        signal,
      ),
    retry: false,
    refetchInterval: 30_000,
  });

  const clients = clientsQuery.data ?? [];
  const requests = requestsQuery.data ?? [];
  const proposals = proposalsQuery.data?.items ?? [];
  const orderReviews = reviewsQuery.data ?? [];
  const accepted = acceptedQuery.data?.items ?? [];
  const acceptedHasMore = Boolean(acceptedQuery.data?.next_cursor);
  const profile = profileQuery.data;
  const reputation = profile?.reputation;

  const authorizedCount = clients.filter((c) => c.trading_authorized).length;
  const reviewEnabledCount = clients.filter(
    (c) => c.order_review_enabled,
  ).length;
  const acceptedProposalsCount = accepted.length;
  const pendingActionsTotal =
    requests.length + acceptedProposalsCount + orderReviews.length;
  const inboxLoading =
    requestsQuery.isPending ||
    acceptedQuery.isPending ||
    reviewsQuery.isPending;
  const inboxError =
    requestsQuery.isError || acceptedQuery.isError || reviewsQuery.isError;
  const count = (
    query: { isPending: boolean; isError: boolean },
    value: number,
    more = false,
  ) =>
    query.isError ? '—' : query.isPending ? '…' : `${value}${more ? '+' : ''}`;

  const profileIncomplete =
    profileQuery.isSuccess &&
    (!profile?.specialty.trim() || !(profile.description ?? '').trim());

  const inboxTarget: BrokerPortalTab =
    orderReviews.length > 0
      ? 'reviews'
      : acceptedProposalsCount > 0
        ? 'proposals'
        : 'clients';

  const prioritizedProposals = [
    ...new Map(
      [
        ...(proposalsQuery.isSuccess ? proposals : []),
        ...(acceptedQuery.isSuccess ? accepted : []),
      ].map((item) => [item.id, item]),
    ).values(),
  ]
    .sort(
      (a, b) =>
        (PROPOSAL_PRIORITY[a.status] ?? 9) - (PROPOSAL_PRIORITY[b.status] ?? 9),
    )
    .slice(0, 5);

  const ratingLabel = profileQuery.isError
    ? tx('No disponible', 'Unavailable')
    : profileQuery.isPending
      ? '…'
      : reputation?.average !== null && reputation?.average !== undefined
        ? `★ ${Number(reputation.average).toLocaleString(locale, {
            minimumFractionDigits: 1,
            maximumFractionDigits: 2,
          })}`
        : tx('Sin reseñas', 'No reviews');

  return (
    <div className={styles.container}>
      <section
        className={styles.welcomeCard}
        aria-label={tx(
          'Resumen operativo del comisionista',
          'Broker operations overview',
        )}
      >
        <div className={styles.welcomeTopRow}>
          <div className={styles.welcomeCopy}>
            <div className={styles.badgeRow}>
              <span className={styles.brokerBadge}>
                <Icon name="shield" size={13} />
                {tx('Comisionista Certificado', 'Certified Broker')}
              </span>
              {profile?.firm_name && (
                <span className={styles.firmPill}>{profile.firm_name}</span>
              )}
            </div>
            <h2 className={styles.welcomeTitle}>
              {tx(`¡Hola, ${firstName}!`, `Hello, ${firstName}!`)}
            </h2>
            <p className={styles.welcomeSubtitle}>
              {tx(
                'Tu centro operativo de asesoría: gestiona vinculaciones, prepara propuestas y revisa las órdenes de tus clientes.',
                'Your advisory operations hub: manage client links, prepare proposals, and review client orders.',
              )}
            </p>
          </div>

          {canSwitchToInvestor && (
            <div className={styles.welcomeRight}>
              <div
                className={styles.workspaceSwitch}
                role="group"
                aria-label={tx('Vista del panel', 'Dashboard view')}
              >
                <button
                  type="button"
                  aria-pressed={workspaceView === 'broker'}
                  className={`${styles.workspaceBtn} ${workspaceView === 'broker' ? styles.workspaceBtnActive : ''}`}
                  onClick={() => onSwitchWorkspace('broker')}
                >
                  {tx('Portal Comisionista', 'Broker Portal')}
                </button>
                <button
                  type="button"
                  aria-pressed={workspaceView === 'investor'}
                  className={`${styles.workspaceBtn} ${workspaceView === 'investor' ? styles.workspaceBtnActive : ''}`}
                  onClick={() => onSwitchWorkspace('investor')}
                >
                  {tx('Espacio Inversionista', 'Investor Space')}
                </button>
              </div>
            </div>
          )}
        </div>

        {marketSessionSlot && (
          <div className={styles.welcomeMarketStrip}>{marketSessionSlot}</div>
        )}
      </section>

      {profileIncomplete && (
        <section
          className={styles.profileAlert}
          aria-label={tx(
            'Completa tu perfil profesional',
            'Complete your professional profile',
          )}
        >
          <div className={styles.profileAlertCopy}>
            <div className={styles.profileAlertIcon}>
              <Icon name="user" size={18} />
            </div>
            <div className={styles.profileAlertText}>
              <strong>
                {tx(
                  'Completa tu ficha pública en el directorio de asesores',
                  'Complete your public advisor directory profile',
                )}
              </strong>
              <span>
                {tx(
                  'Agrega tu especialidad, certificaciones y descripción para aparecer destacado ante inversionistas.',
                  'Add your specialty, certifications, and bio so investors can discover and link with you.',
                )}
              </span>
            </div>
          </div>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => onOpenBrokerTab('profile')}
          >
            {tx(
              'Completar perfil profesional',
              'Complete professional profile',
            )}{' '}
            <Icon name="arrow" size={15} />
          </button>
        </section>
      )}

      <div className={styles.metricsGrid}>
        <article className={`${styles.metricCard} ${styles.metricBlue}`}>
          <div className={styles.metricHead}>
            <div className={styles.metricTitleGroup}>
              <h3 className={styles.metricTitle}>
                {tx('Cartera de Clientes', 'Client Portfolio')}
              </h3>
              <p className={styles.metricSub}>
                {clientsQuery.isError
                  ? tx(
                      'No se pudieron consultar los vínculos.',
                      'Could not load client links.',
                    )
                  : clientsQuery.isPending
                    ? tx(
                        'Consultando vínculos activos…',
                        'Loading active links…',
                      )
                    : `${authorizedCount} ${tx('con trading autorizado', 'trading authorized')} · ${reviewEnabledCount} ${tx('en supervisión', 'order review')}`}
              </p>
            </div>
            <div className={styles.metricIconBox}>
              <Icon name="users" size={18} />
            </div>
          </div>
          <div className={styles.metricValue}>
            {clientsQuery.isPending
              ? '…'
              : clientsQuery.isError
                ? '—'
                : clients.length}
            <small>{tx('clientes activos', 'active clients')}</small>
          </div>
          <div className={styles.metricFooter}>
            <button
              type="button"
              className={styles.metricLinkBtn}
              onClick={() => onOpenBrokerTab('clients')}
            >
              {tx('Administrar cartera', 'Manage portfolio')}{' '}
              <Icon name="arrow" size={14} />
            </button>
          </div>
        </article>

        <article className={`${styles.metricCard} ${styles.metricWarning}`}>
          <div className={styles.metricHead}>
            <div className={styles.metricTitleGroup}>
              <h3 className={styles.metricTitle}>
                {tx('Bandeja Operativa', 'Action Inbox')}
              </h3>
              <p className={styles.metricSub}>
                {`${count(requestsQuery, requests.length)} ${tx('solicitudes', 'requests')} · ${count(acceptedQuery, acceptedProposalsCount, acceptedHasMore)} ${tx('aceptadas', 'accepted')} · ${count(reviewsQuery, orderReviews.length)} ${tx('órdenes', 'orders')}`}
              </p>
            </div>
            <div className={styles.metricIconBox}>
              <Icon name="bell" size={18} />
            </div>
          </div>
          <div className={styles.metricValue}>
            {inboxError
              ? '—'
              : inboxLoading
                ? '…'
                : `${pendingActionsTotal}${acceptedHasMore ? '+' : ''}`}
            <small>{tx('por atender', 'pending')}</small>
          </div>
          <div className={styles.metricFooter}>
            <button
              type="button"
              className={styles.metricLinkBtn}
              onClick={() =>
                onOpenBrokerTab(
                  inboxTarget,
                  inboxTarget === 'proposals'
                    ? { status: 'accepted' }
                    : undefined,
                )
              }
            >
              {tx('Atender pendientes', 'Review pending')}{' '}
              <Icon name="arrow" size={14} />
            </button>
          </div>
        </article>

        <article className={`${styles.metricCard} ${styles.metricGreen}`}>
          <div className={styles.metricHead}>
            <div className={styles.metricTitleGroup}>
              <h3 className={styles.metricTitle}>
                {tx('Propuestas Convertidas', 'Converted Proposals')}
              </h3>
              <p className={styles.metricSub}>
                {profileQuery.isError
                  ? tx(
                      'Historial de conversiones no disponible.',
                      'Conversion history unavailable.',
                    )
                  : profileQuery.isPending
                    ? tx('Consultando historial…', 'Loading history…')
                    : `${reputation?.distinct_investors} ${tx('inversionistas históricos', 'historical investors')}`}
              </p>
            </div>
            <div className={styles.metricIconBox}>
              <Icon name="file" size={18} />
            </div>
          </div>
          <div className={styles.metricValue}>
            {profileQuery.isError
              ? '—'
              : profileQuery.isPending
                ? '…'
                : reputation?.converted_proposals}
            <small>{tx('órdenes generadas', 'orders created')}</small>
          </div>
          <div className={styles.metricFooter}>
            <button
              type="button"
              className={styles.metricLinkBtn}
              onClick={() => onOpenBrokerTab('create')}
            >
              {tx('Emitir propuesta', 'Create proposal')}{' '}
              <Icon name="arrow" size={14} />
            </button>
          </div>
        </article>

        <article className={`${styles.metricCard} ${styles.metricAccent}`}>
          <div className={styles.metricHead}>
            <div className={styles.metricTitleGroup}>
              <h3 className={styles.metricTitle}>
                {tx('Reputación Pública', 'Public Reputation')}
              </h3>
              <p className={styles.metricSub}>
                {profileQuery.isError
                  ? tx(
                      'No se pudo consultar tu reputación.',
                      'Could not load your reputation.',
                    )
                  : profileQuery.isPending
                    ? tx('Consultando reputación…', 'Loading reputation…')
                    : `${reputation?.reviews_count} ${tx('reseñas verificadas', 'verified reviews')} · ${profile?.years_experience} ${tx('años de experiencia', 'yrs experience')}`}
              </p>
            </div>
            <div className={styles.metricIconBox}>
              <Icon name="star" size={18} />
            </div>
          </div>
          <div className={styles.metricValue}>
            {ratingLabel}
            {profileQuery.isSuccess &&
              reputation?.average !== null &&
              reputation?.average !== undefined && (
                <small>{tx('de 5.0', '/ 5.0')}</small>
              )}
          </div>
          <div className={styles.metricFooter}>
            <button
              type="button"
              className={styles.metricLinkBtn}
              onClick={() => onOpenBrokerTab('profile')}
            >
              {tx('Editar ficha profesional', 'Edit professional profile')}{' '}
              <Icon name="arrow" size={14} />
            </button>
          </div>
        </article>
      </div>

      <div className={styles.columnsGrid}>
        <div className={styles.columnStack}>
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <h2 className={styles.panelTitle}>
                  <Icon name="users" size={18} />
                  {tx(
                    'Solicitudes y Clientes Vinculados',
                    'Requests & Linked Clients',
                  )}
                </h2>
                <p className={styles.panelSubtitle}>
                  {tx(
                    'Inversionistas que han solicitado tu acompañamiento o ya forman parte de tu cartera.',
                    'Investors requesting your advisory or currently linked in your client portfolio.',
                  )}
                </p>
              </div>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => onOpenBrokerTab('clients')}
              >
                {tx('Gestionar en Portal', 'Open in Portal')}
              </button>
            </div>

            {requestsQuery.isError && (
              <div role="alert" className={styles.errorBox}>
                <span>
                  {tx(
                    'No se pudieron cargar las solicitudes de vinculación.',
                    'Could not load link requests.',
                  )}
                </span>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => void requestsQuery.refetch()}
                >
                  {tx('Reintentar', 'Retry')}
                </button>
              </div>
            )}

            {requestsQuery.isPending && (
              <LoadingState
                mode="compact"
                label={tx('Consultando solicitudes…', 'Loading requests…')}
              />
            )}
            {requestsQuery.isSuccess && requests.length > 0 && (
              <div className={styles.listGrid}>
                {requests.map((req) => (
                  <div
                    key={req.id}
                    className={`${styles.itemCard} ${styles.requestHighlight}`}
                  >
                    <div className={styles.itemIdentity}>
                      <BrokerAvatar
                        brokerId={req.investor_id}
                        name={req.investor_name}
                        size={42}
                      />
                      <div className={styles.itemMeta}>
                        <span className={styles.itemName}>
                          {req.investor_name}
                        </span>
                        <span className={styles.itemHint}>
                          {tx('Solicitud recibida el', 'Request received on')}{' '}
                          {formatMarketDateTime(req.requested_at, locale)}
                        </span>
                      </div>
                    </div>
                    <div className={styles.badgesRow}>
                      <span className={styles.badgeWarning}>
                        {tx('Pendiente de respuesta', 'Awaiting response')}
                      </span>
                      <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={() => onOpenBrokerTab('clients')}
                      >
                        {tx('Responder', 'Respond')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {clientsQuery.isPending ? (
              <LoadingState
                mode="compact"
                label={tx('Consultando tus clientes…', 'Loading clients…')}
              />
            ) : clientsQuery.isError ? (
              <div role="alert" className={styles.errorBox}>
                <span>
                  {tx(
                    'No se pudo consultar tu cartera de clientes.',
                    'Could not load your client portfolio.',
                  )}
                </span>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => void clientsQuery.refetch()}
                >
                  {tx('Reintentar', 'Retry')}
                </button>
              </div>
            ) : clients.length === 0 ? (
              <div className={styles.emptyBox}>
                {tx(
                  'Aún no tienes inversionistas vinculados a tu cartera. Cuando un inversionista te solicite desde el directorio, aparecerá aquí para que aceptes su vinculación.',
                  'You have no linked investors yet. When an investor requests your advisory from the directory, it will appear here for approval.',
                )}
              </div>
            ) : (
              <div className={styles.listGrid}>
                {clients.slice(0, 6).map((client) => (
                  <div key={client.investor_id} className={styles.itemCard}>
                    <div className={styles.itemIdentity}>
                      <BrokerAvatar
                        brokerId={client.investor_id}
                        name={client.name}
                        size={42}
                        verified={client.trading_authorized}
                      />
                      <div className={styles.itemMeta}>
                        <span className={styles.itemName}>{client.name}</span>
                        <span className={styles.itemHint}>
                          {tx('Vinculado desde:', 'Linked since:')}{' '}
                          {formatMarketDateTime(client.since, locale, {
                            includeTime: false,
                          })}
                        </span>
                      </div>
                    </div>
                    <div className={styles.badgesRow}>
                      <span
                        className={
                          client.trading_authorized
                            ? styles.badgeSuccess
                            : styles.badgeNeutral
                        }
                      >
                        {client.trading_authorized
                          ? tx('Trading autorizado', 'Trading authorized')
                          : tx(
                              'Autorización de conversión pendiente',
                              'Conversion authorization pending',
                            )}
                      </span>
                      <span
                        className={
                          client.order_review_enabled
                            ? styles.badgeWarning
                            : styles.badgeNeutral
                        }
                      >
                        {client.order_review_enabled
                          ? tx('Revisión activa', 'Review on')
                          : tx('Sin revisión previa', 'Direct orders')}
                      </span>
                      <button
                        type="button"
                        className={styles.secondaryBtn}
                        onClick={() =>
                          onOpenBrokerTab('create', {
                            clientId: client.investor_id,
                          })
                        }
                      >
                        {tx('Proponer', 'Propose')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <h2 className={styles.panelTitle}>
                  <Icon name="file" size={18} />
                  {tx(
                    'Propuestas Recientes y Órdenes en Revisión',
                    'Recent Proposals & Orders in Review',
                  )}
                </h2>
                <p className={styles.panelSubtitle}>
                  {tx(
                    'Seguimiento de recomendaciones enviadas a clientes y órdenes pendientes de autorización.',
                    'Track recommendations sent to clients and orders awaiting your approval.',
                  )}
                </p>
              </div>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={() => onOpenBrokerTab('create')}
              >
                {tx('+ Nueva Propuesta', '+ New Proposal')}
              </button>
            </div>

            {reviewsQuery.isPending && (
              <LoadingState
                mode="compact"
                label={tx(
                  'Consultando órdenes en revisión…',
                  'Loading orders in review…',
                )}
              />
            )}
            {reviewsQuery.isError && (
              <div role="alert" className={styles.errorBox}>
                <span>
                  {tx(
                    'No se pudieron consultar las órdenes en revisión.',
                    'Could not load orders in review.',
                  )}
                </span>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => void reviewsQuery.refetch()}
                >
                  {tx('Reintentar', 'Retry')}
                </button>
              </div>
            )}
            {reviewsQuery.isSuccess && orderReviews.length > 0 && (
              <div className={`${styles.itemCard} ${styles.requestHighlight}`}>
                <div className={styles.itemMeta}>
                  <span className={styles.itemName}>
                    {tx(
                      `${orderReviews.length} ${orderReviews.length === 1 ? 'orden espera' : 'órdenes esperan'} tu firma de comisionista`,
                      `${orderReviews.length} client ${orderReviews.length === 1 ? 'order awaits' : 'orders await'} your broker review`,
                    )}
                  </span>
                  <span className={styles.itemHint}>
                    {tx(
                      'Revisa símbolo, modalidad y monto estimado antes de aprobar su envío a bolsa.',
                      'Verify symbol, order type, and estimated amount before approving submission.',
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => onOpenBrokerTab('reviews')}
                >
                  {tx('Revisar órdenes', 'Review orders')}{' '}
                  <Icon name="arrow" size={14} />
                </button>
              </div>
            )}

            {acceptedQuery.isPending && (
              <LoadingState
                mode="compact"
                label={tx(
                  'Consultando propuestas aceptadas…',
                  'Loading accepted proposals…',
                )}
              />
            )}
            {acceptedQuery.isError && (
              <div role="alert" className={styles.errorBox}>
                <span>
                  {tx(
                    'No se pudieron consultar las propuestas aceptadas.',
                    'Could not load accepted proposals.',
                  )}
                </span>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => void acceptedQuery.refetch()}
                >
                  {tx('Reintentar', 'Retry')}
                </button>
              </div>
            )}
            {acceptedQuery.isSuccess && acceptedHasMore && (
              <p className={styles.finePrint}>
                {tx(
                  `Hay al menos ${accepted.length} propuestas aceptadas. Abre la bandeja para consultar las demás.`,
                  `There are at least ${accepted.length} accepted proposals. Open the inbox to view the others.`,
                )}
              </p>
            )}
            {proposalsQuery.isPending && (
              <LoadingState
                mode="compact"
                label={tx('Consultando propuestas…', 'Loading proposals…')}
              />
            )}
            {proposalsQuery.isError && (
              <div role="alert" className={styles.errorBox}>
                <span>
                  {tx(
                    'No se pudieron consultar las propuestas recientes.',
                    'Could not load recent proposals.',
                  )}
                </span>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => void proposalsQuery.refetch()}
                >
                  {tx('Reintentar', 'Retry')}
                </button>
              </div>
            )}
            {proposalsQuery.isSuccess &&
              acceptedQuery.isSuccess &&
              prioritizedProposals.length === 0 && (
                <div className={styles.emptyBox}>
                  {tx(
                    'Todavía no has emitido propuestas de inversión. Selecciona un cliente vinculado para recomendar su próxima operación en las bolsas de EE. UU.',
                    'You have not sent any investment proposals yet. Select a linked client to recommend a trade on U.S. exchanges.',
                  )}
                </div>
              )}
            {prioritizedProposals.length > 0 && (
              <div className={styles.listGrid}>
                {prioritizedProposals.map((item) => {
                  const tone = getProposalStatusTone(item.status);
                  const badgeClass =
                    tone === 'success'
                      ? styles.badgeSuccess
                      : tone === 'error'
                        ? styles.badgeError
                        : styles.badgeWarning;
                  return (
                    <div key={item.id} className={styles.recentProposal}>
                      <div className={styles.itemIdentity}>
                        <AssetLogo symbol={item.symbol} />
                        <div className={styles.itemMeta}>
                          <div className={styles.badgesRow}>
                            <strong className={styles.itemName}>
                              {item.symbol}
                            </strong>
                            <span
                              className={
                                item.side === 'buy'
                                  ? styles.sideTagBuy
                                  : styles.sideTagSell
                              }
                            >
                              {item.side === 'buy'
                                ? tx('Compra', 'Buy')
                                : tx('Venta', 'Sell')}
                            </span>
                          </div>
                          <span className={styles.itemHint}>
                            {item.investor.name} ·{' '}
                            {item.type === 'limit'
                              ? tx('Orden límite', 'Limit order')
                              : tx('Orden de mercado', 'Market order')}
                          </span>
                        </div>
                      </div>
                      <dl className={styles.recentMetrics}>
                        <div>
                          <dt>
                            {tx('Cantidad de acciones', 'Share quantity')}
                          </dt>
                          <dd>{formatShareQuantity(item.qty, locale)}</dd>
                        </div>
                        <div>
                          <dt>{tx('Monto estimado', 'Estimated amount')}</dt>
                          <dd>
                            {formatUsd(item.estimated_cost, { withCode: true })}
                          </dd>
                        </div>
                      </dl>
                      <div className={styles.recentActions}>
                        <span className={badgeClass}>
                          {formatProposalStatus(item.status, locale)}
                        </span>
                        <button
                          type="button"
                          className={styles.secondaryBtn}
                          aria-label={
                            tx('Abrir propuesta', 'Open proposal') +
                            ' ' +
                            item.symbol
                          }
                          onClick={() =>
                            onOpenBrokerTab('proposals', {
                              proposalId: item.id,
                            })
                          }
                        >
                          {tx('Abrir', 'Open')}
                          <Icon name="arrow" size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className={styles.columnStack}>
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <h2 className={styles.panelTitle}>
                  <Icon name="user" size={18} />
                  {tx(
                    'Tu Ficha en el Directorio',
                    'Your Public Directory Card',
                  )}
                </h2>
              </div>
              <div className={styles.badgesRow}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => onOpenBrokerTab('profile')}
                >
                  {tx('Editar', 'Edit')}
                </button>
                {onOpenAccountProfile && (
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={onOpenAccountProfile}
                  >
                    {tx('Cuenta', 'Account')}
                  </button>
                )}
              </div>
            </div>

            {profileQuery.isPending ? (
              <LoadingState
                mode="compact"
                label={tx('Cargando tu perfil público…', 'Loading profile…')}
              />
            ) : profileQuery.isError ? (
              <div role="alert" className={styles.errorBox}>
                <span>
                  {tx(
                    'No se pudo cargar tu ficha de comisionista.',
                    'Could not load your broker card.',
                  )}
                </span>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => void profileQuery.refetch()}
                >
                  {tx('Reintentar', 'Retry')}
                </button>
              </div>
            ) : (
              <>
                <div className={styles.profileSummaryRow}>
                  <BrokerAvatar
                    brokerId={profile?.id ?? userId}
                    name={profile?.name ?? fullName}
                    size={52}
                    verified
                  />
                  <div className={styles.itemMeta}>
                    <span className={styles.itemName}>
                      {profile?.name ?? fullName}
                    </span>
                    <span className={styles.itemHint}>
                      {profile?.firm_name ||
                        tx('Firma por definir', 'Firm pending')}
                      {profile?.specialty ? ` · ${profile.specialty}` : ''}
                    </span>
                    <span className={styles.itemHint}>
                      {profile?.years_experience ?? '—'}{' '}
                      {tx('años de experiencia', 'years of experience')} ·{' '}
                      {ratingLabel}
                    </span>
                  </div>
                </div>
                {(userEmail || userPhone) && (
                  <div className={styles.accountSnapshot}>
                    {userEmail && (
                      <div className={styles.accountSnapshotRow}>
                        <span>{tx('Correo', 'Email')}</span>
                        <strong>{userEmail}</strong>
                      </div>
                    )}
                    {userPhone && (
                      <div className={styles.accountSnapshotRow}>
                        <span>{tx('Teléfono', 'Phone')}</span>
                        <strong>{userPhone}</strong>
                      </div>
                    )}
                    {mfaEnrolled !== undefined && (
                      <div className={styles.accountSnapshotRow}>
                        <span>{tx('Seguridad 2FA', '2FA security')}</span>
                        <strong>
                          {mfaEnrolled
                            ? tx('● Activa', '● Active')
                            : tx('○ Pendiente', '○ Pending')}
                        </strong>
                      </div>
                    )}
                  </div>
                )}
                {profile?.certifications &&
                  profile.certifications.length > 0 && (
                    <div className={styles.certChips}>
                      {profile.certifications.slice(0, 4).map((cert) => (
                        <span key={cert} className={styles.certChip}>
                          {cert}
                        </span>
                      ))}
                    </div>
                  )}
                {profile?.description && (
                  <p className={styles.finePrint}>{profile.description}</p>
                )}
              </>
            )}
          </section>

          <section className={`${styles.panel} ${styles.panelAccent}`}>
            <div>
              <h2 className={styles.panelTitle}>
                <Icon name="file" size={18} />
                {tx(
                  'De la propuesta a la ejecución',
                  'From proposal to execution',
                )}
              </h2>
              <p className={styles.panelSubtitle}>
                {tx(
                  'Cada paso conserva la decisión del cliente y los permisos de tu vínculo.',
                  'Each step respects the client’s decision and your link permissions.',
                )}
              </p>
            </div>
            <ol className={styles.processSteps}>
              <li className={styles.processStep}>
                <strong className={styles.itemName}>
                  {tx('Prepara la propuesta', 'Prepare the proposal')}
                </strong>
                <p className={styles.itemHint}>
                  {tx(
                    'Con un vínculo activo puedes recomendar una operación, aunque aún no tengas autorización de conversión.',
                    'With an active link you can recommend a trade even without conversion authorization.',
                  )}
                </p>
              </li>
              <li className={styles.processStep}>
                <strong className={styles.itemName}>
                  {tx('El cliente decide', 'The client decides')}
                </strong>
                <p className={styles.itemHint}>
                  {tx(
                    'El inversionista acepta la versión vigente. Si modificas la propuesta, debe aceptarla de nuevo.',
                    'The investor accepts the current version. If you change the proposal, they must accept it again.',
                  )}
                </p>
              </li>
              <li className={styles.processStep}>
                <strong className={styles.itemName}>
                  {tx('Revisa y convierte', 'Review and convert')}
                </strong>
                <p className={styles.itemHint}>
                  {tx(
                    'Para aprobar la conversión necesitas una autorización de trading vigente. También puedes declinar la propuesta aceptada.',
                    'Approving conversion requires current trading authorization. You may also decline the accepted proposal.',
                  )}
                </p>
              </li>
              <li className={styles.processStep}>
                <strong className={styles.itemName}>
                  {tx('Consulta la ejecución', 'Check execution')}
                </strong>
                <p className={styles.itemHint}>
                  {tx(
                    'Aprobar no significa que la orden esté ejecutada. Consulta su estado y los importes y comisiones confirmados para esa operación.',
                    'Approval does not mean the order has executed. Check its status and the amounts and fees confirmed for that trade.',
                  )}
                </p>
              </li>
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
