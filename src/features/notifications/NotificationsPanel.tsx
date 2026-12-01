'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { DatePicker } from '@/components/ui/DatePicker';
import { Icon } from '@/components/ui/Icon';
import { LoadingState } from '@/components/ui/LoadingState';
import { browserHttp } from '@/lib/api/client';
import { formatMarketDateTime, formatUsd } from '@/lib/formatters';
import { useLocale } from '@/lib/i18n';
import { formatShareQuantity } from '@/lib/share-quantity';
import { fetchNotices, type Notice } from './notifications-api';
import { eventLabels, valueLabels } from './notification-labels';
import { NotificationPreferences } from './NotificationPreferences';
import { NoticeDetails, hasNoticeDetails } from './NoticeDetails';
import { describeNotice } from './notice-presentation';
import type { NotificationAudience } from './notification-audience';
import styles from './notifications.module.css';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const proposalPreviewSchema = z.object({
  id: z.string(),
  status: z.string(),
  current_version: z.number(),
  broker: z.object({ id: z.string(), name: z.string() }),
  investor: z.object({ id: z.string(), name: z.string() }),
  versions: z.array(
    z.object({
      version: z.number(),
      symbol: z.string(),
      side: z.string(),
      qty: z.union([z.string(), z.number()]).transform(String),
      type: z.string(),
      estimated_cost: z.union([z.string(), z.number()]).transform(String),
    }),
  ),
});

function ProposalNoticeDetail({
  proposalId,
  isBroker,
  enabled,
}: {
  proposalId: string;
  isBroker: boolean;
  enabled: boolean;
}) {
  const { locale, tx } = useLocale();
  const query = useQuery({
    queryKey: ['notifications', 'proposal-preview', proposalId, isBroker],
    enabled: enabled && UUID_PATTERN.test(proposalId),
    retry: false,
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      const primary = isBroker
        ? `/api/v1/broker/proposals/${proposalId}`
        : `/api/v1/proposals/${proposalId}`;
      const secondary = isBroker
        ? `/api/v1/proposals/${proposalId}`
        : `/api/v1/broker/proposals/${proposalId}`;
      try {
        return await browserHttp.request({
          path: primary,
          response: 'json',
          parse: proposalPreviewSchema.parse,
          signal,
        });
      } catch {
        return await browserHttp.request({
          path: secondary,
          response: 'json',
          parse: proposalPreviewSchema.parse,
          signal,
        });
      }
    },
  });

  if (!enabled) return null;
  if (query.isPending) {
    return (
      <LoadingState
        mode="compact"
        label={tx(
          'Consultando detalle de la propuesta…',
          'Loading proposal details…',
        )}
      />
    );
  }
  const data = query.data;
  if (!data) return null;
  const active =
    data.versions.find((v) => v.version === data.current_version) ??
    data.versions.at(-1);
  if (!active) return null;
  const sideText = valueLabels[active.side]
    ? tx(...valueLabels[active.side]!)
    : tx('No informada', 'Not provided');
  const typeText = valueLabels[active.type]
    ? tx(...valueLabels[active.type]!)
    : tx('No informada', 'Not provided');
  const statusText = valueLabels[data.status]
    ? tx(...valueLabels[data.status]!)
    : tx('No informado', 'Not provided');

  return (
    <div className={styles.proposalPreview}>
      <div className={styles.proposalPreviewHead}>
        <strong>
          {sideText} · {formatShareQuantity(active.qty, locale)} {active.symbol}
        </strong>
        <span className={styles.eventBadge}>{statusText}</span>
      </div>
      <div className={styles.proposalPreviewGrid}>
        <div>
          <span>{tx('Modalidad', 'Order type')}</span>
          <strong>{typeText}</strong>
        </div>
        <div>
          <span>{tx('Costo estimado', 'Estimated cost')}</span>
          <strong>
            {formatUsd(active.estimated_cost, { withCode: true })}
          </strong>
        </div>
        <div>
          <span>{tx('Comisionista', 'Broker')}</span>
          <strong>{data.broker.name}</strong>
        </div>
        <div>
          <span>{tx('Inversionista', 'Investor')}</span>
          <strong>{data.investor.name}</strong>
        </div>
      </div>
    </div>
  );
}

function NoticeCard({
  item,
  isBroker,
  onOpenNotice,
}: {
  item: Notice;
  isBroker: boolean;
  onOpenNotice?: (notice: Notice) => void;
}) {
  const { locale, tx } = useLocale();
  const [detailOpen, setDetailOpen] = useState(false);
  const { category, heading, body, icon, subject } = describeNotice(
    item,
    locale,
  );
  const highlights =
    item.event_type === 'market_open'
      ? ['observed_at', 'next_open']
      : item.event_type === 'market_close'
        ? ['observed_at', 'next_open', 'next_close']
        : item.event_type === 'market_schedule_changes'
          ? ['effective_from']
          : item.event_type === 'daily_summary'
            ? ['period', 'executions_count']
            : item.event_type === 'price_changes'
              ? ['comparator', 'threshold', 'observed_price']
              : ['order_executions', 'execution_confirmations'].includes(
                    item.event_type,
                  )
                ? ['side', 'qty', 'price', 'reference_commission']
                : item.event_type === 'balance_changes'
                  ? ['amount']
                  : ['scheduled_for'];
  const overview = Object.fromEntries(
    highlights
      .filter((key) => item.payload[key] != null)
      .map((key) => [key, item.payload[key]]),
  );
  const detail = Object.fromEntries(
    Object.entries(item.payload).filter(
      ([key]) => !['event', ...highlights].includes(key),
    ),
  );
  if (typeof item.payload.currency === 'string' && Object.keys(overview).length)
    overview.currency = item.payload.currency;
  const previewProposal = UUID_PATTERN.test(
    typeof item.payload.proposal_id === 'string'
      ? item.payload.proposal_id
      : '',
  );
  const proposalId =
    typeof item.payload.proposal_id === 'string'
      ? item.payload.proposal_id
      : '';
  const hasProposal =
    Boolean(proposalId) ||
    item.event_type === 'proposal_updates' ||
    item.event_type === 'proposals';
  const actionLabel = hasProposal
    ? tx('Ir a la propuesta →', 'Open proposal →')
    : item.event_type === 'approval_requests'
      ? tx('Revisar órdenes →', 'Review orders →')
      : item.event_type === 'broker_link_updates'
        ? tx('Ver vínculo →', 'View link →')
        : item.event_type === 'daily_summary'
          ? tx('Ver reportes →', 'Open reports →')
          : item.event_type === 'execution_confirmations' ||
              item.event_type === 'order_executions' ||
              item.event_type === 'order_updates'
            ? tx('Ver órdenes →', 'View orders →')
            : item.event_type === 'balance_changes'
              ? tx('Ver fondos →', 'View funds →')
              : item.event_type === 'price_changes' ||
                  item.event_type.startsWith('market_')
                ? tx('Ver mercados →', 'View markets →')
                : tx('Abrir Acciones UD', 'Open Acciones UD');

  const canNavigate =
    Boolean(onOpenNotice) &&
    (Boolean(item.action_url) ||
      hasProposal ||
      item.event_type.startsWith('market_') ||
      item.event_type === 'execution_confirmations' ||
      item.event_type === 'approval_requests' ||
      item.event_type === 'broker_link_updates' ||
      item.event_type === 'order_executions' ||
      item.event_type === 'order_updates' ||
      item.event_type === 'balance_changes' ||
      item.event_type === 'daily_summary' ||
      item.event_type === 'price_changes');

  return (
    <article className={styles.notice} data-severity={item.severity ?? 'info'}>
      <div className={styles.toolbar}>
        <div className={styles.noticeIdentity}>
          <span className={styles.noticeIcon}>
            <Icon name={icon} size={21} />
          </span>
          <div className={styles.noticeHeading}>
            <span className={styles.noticeCategory}>{category}</span>
            <h4>{heading}</h4>
          </div>
        </div>
        <time dateTime={item.created_at}>
          {formatMarketDateTime(item.created_at, locale, {
            timeZone: 'America/Bogota',
          })}
        </time>
      </div>
      {body && <p className={styles.noticeMessage}>{body}</p>}
      {subject && <p className={styles.symbol}>{subject}</p>}
      {Object.keys(overview).length > 0 && (
        <div className={styles.noticeHighlights}>
          <NoticeDetails payload={overview} />
        </div>
      )}
      <div className={styles.noticeActions}>
        {canNavigate && onOpenNotice ? (
          <button
            type="button"
            className={styles.action}
            onClick={() => onOpenNotice(item)}
          >
            {actionLabel}
          </button>
        ) : item.action_url ? (
          <a
            className={styles.action}
            href={item.action_url}
            target="_blank"
            rel="noreferrer"
          >
            {tx('Abrir Acciones UD', 'Open Acciones UD')}
          </a>
        ) : null}
      </div>
      {(hasNoticeDetails(detail) || previewProposal) && (
        <details
          className={styles.detailAccordion}
          onToggle={(event) => setDetailOpen(event.currentTarget.open)}
        >
          <summary>
            {detailOpen
              ? tx('Ocultar detalle', 'Hide details')
              : tx('Ver detalle', 'View details')}{' '}
            <span aria-hidden="true">⌄</span>
          </summary>
          {previewProposal && (
            <ProposalNoticeDetail
              proposalId={proposalId}
              isBroker={isBroker}
              enabled={detailOpen}
            />
          )}
          {hasNoticeDetails(detail) && <NoticeDetails payload={detail} />}
        </details>
      )}
    </article>
  );
}

const colombiaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Bogota',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
export function noticeDate(value: string) {
  return colombiaDate.format(new Date(value));
}
export function NotificationsPanel({
  userId,
  audience = 'account',
  liveUpdates = false,
  isBroker = false,
  onOpenNotice,
}: {
  userId: string;
  audience?: NotificationAudience;
  liveUpdates?: boolean;
  isBroker?: boolean;
  onOpenNotice?: (notice: Notice) => void;
}) {
  return (
    <NotificationWorkspace
      key={`${userId}:${audience}`}
      userId={userId}
      audience={audience}
      liveUpdates={liveUpdates}
      isBroker={isBroker}
      onOpenNotice={onOpenNotice}
    />
  );
}

function NotificationWorkspace({
  userId,
  audience,
  liveUpdates,
  isBroker,
  onOpenNotice,
}: {
  userId: string;
  audience: NotificationAudience;
  liveUpdates: boolean;
  isBroker: boolean;
  onOpenNotice?: ((notice: Notice) => void) | undefined;
}) {
  const { tx } = useLocale();
  const [tab, setTab] = useState('activity');
  const [event, setEvent] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['notifications', userId],
    queryFn: ({ signal }) => fetchNotices(signal),
    enabled: Boolean(userId) && tab === 'activity',
    staleTime: liveUpdates ? 0 : 15000,
    refetchInterval: liveUpdates ? 3000 : 30000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const items = [...(query.data ?? [])].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
  );
  const invalidRange = Boolean(from && to && from > to);
  const filtered = invalidRange
    ? []
    : items.filter(
        (item) =>
          (!event || item.event_type === event) &&
          (!from || noticeDate(item.created_at) >= from) &&
          (!to || noticeDate(item.created_at) <= to),
      );
  const pages = Math.max(1, Math.ceil(filtered.length / 10));
  const current = Math.min(page, pages);
  const title = (type: string) => {
    const label = Object.hasOwn(eventLabels, type)
      ? eventLabels[type]
      : undefined;
    return label ? tx(...label) : tx('Aviso de tu cuenta', 'Account notice');
  };
  return (
    <div className={styles.workspace}>
      <div className={styles.heading}>
        <span className={styles.headingIcon}>
          <Icon name="bell" size={26} />
        </span>
        <div>
          <p className={styles.eyebrow}>
            {tx(
              'Tu actividad, en un solo lugar',
              'Your activity, in one place',
            )}
          </p>
          <h2>
            {audience === 'administration'
              ? tx('Notificaciones de tu cuenta', 'Your account notifications')
              : tx('Centro de notificaciones', 'Notification center')}
          </h2>
          <p className={styles.muted}>
            {audience === 'administration'
              ? tx(
                  'Novedades de tu cuenta y de la plataforma.',
                  'Updates on your account and the platform.',
                )
              : tx(
                  'Novedades de tus inversiones y tu cuenta.',
                  'Updates on your investments and account.',
                )}
          </p>
        </div>
      </div>
      <div
        className={styles.tabs}
        aria-label={tx('Vistas de notificaciones', 'Notification views')}
      >
        <button
          className={styles.button}
          type="button"
          aria-pressed={tab === 'activity'}
          onClick={() => setTab('activity')}
        >
          {tx('Actividad', 'Activity')}
        </button>
        <button
          className={styles.button}
          type="button"
          aria-pressed={tab === 'preferences'}
          onClick={() => setTab('preferences')}
        >
          {tx('Preferencias', 'Preferences')}
        </button>
      </div>
      {tab === 'preferences' ? (
        <NotificationPreferences userId={userId} audience={audience} />
      ) : (
        <section
          className={styles.card}
          aria-label={tx('Bandeja de notificaciones', 'Notification inbox')}
        >
          <div className={styles.toolbar}>
            <div>
              <h3>{tx('Actividad reciente', 'Recent activity')}</h3>
              <p className={styles.muted}>
                {tx(
                  'Consulta hasta 100 avisos recientes. Las fechas se muestran en hora de Colombia.',
                  'Browse up to 100 recent notices. Dates are shown in Colombia time.',
                )}
              </p>
            </div>
            <button
              className={styles.button}
              type="button"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              <Icon name="exchange" size={16} /> {tx('Actualizar', 'Refresh')}
            </button>
          </div>
          <div className={styles.filters}>
            <div>
              <label className={styles.field} htmlFor="notice-type">
                {tx('Tipo', 'Type')}
              </label>
              <CustomSelect
                id="notice-type"
                value={event}
                onChange={(value) => {
                  setEvent(value);
                  setPage(1);
                }}
                options={[
                  { value: '', label: tx('Todos', 'All') },
                  ...Array.from(
                    new Set(items.map((item) => item.event_type)),
                  ).map((value) => ({
                    value,
                    label: title(value),
                  })),
                ]}
              />
            </div>
            <div>
              <label className={styles.field} htmlFor="notice-from">
                {tx('Desde', 'From')}
              </label>
              <DatePicker
                id="notice-from"
                label={tx('Desde', 'From')}
                value={from}
                onChange={(value) => {
                  setFrom(value);
                  setPage(1);
                }}
              />
            </div>
            <div>
              <label className={styles.field} htmlFor="notice-to">
                {tx('Hasta', 'To')}
              </label>
              <DatePicker
                id="notice-to"
                label={tx('Hasta', 'To')}
                value={to}
                onChange={(value) => {
                  setTo(value);
                  setPage(1);
                }}
              />
            </div>
            <button
              className={styles.button}
              type="button"
              onClick={() => {
                setEvent('');
                setFrom('');
                setTo('');
                setPage(1);
              }}
            >
              {tx('Limpiar', 'Clear')}
            </button>
          </div>
          {invalidRange && (
            <p role="alert" className={styles.error}>
              {tx(
                'La fecha inicial debe ser anterior o igual a la final.',
                'Start date must be on or before end date.',
              )}
            </p>
          )}
          {query.isError && (
            <p role="alert" className={styles.error}>
              {tx(
                'No se pudieron actualizar los avisos. Intenta de nuevo con Actualizar.',
                'Could not refresh notices. Use Refresh to try again.',
              )}
            </p>
          )}
          {query.isPending ? (
            <LoadingState
              label={tx(
                'Consultando notificaciones…',
                'Loading notifications…',
              )}
            />
          ) : !query.isError && !filtered.length && !invalidRange ? (
            <p className={styles.empty}>
              {items.length
                ? tx(
                    'No hay avisos con estos filtros.',
                    'No notices match these filters.',
                  )
                : tx(
                    'Todavía no tienes notificaciones.',
                    'You have no notifications yet.',
                  )}
            </p>
          ) : null}
          <div className={styles.list}>
            {filtered.slice((current - 1) * 10, current * 10).map((item) => (
              <NoticeCard
                key={item.id}
                item={item}
                isBroker={isBroker}
                {...(onOpenNotice ? { onOpenNotice } : {})}
              />
            ))}
          </div>
          <div className={styles.pagination}>
            <button
              className={styles.button}
              type="button"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
            >
              {tx('Anterior', 'Previous')}
            </button>
            <span>
              {tx(
                `Página ${current} de ${pages} · ${filtered.length} avisos`,
                `Page ${current} of ${pages} · ${filtered.length} notices`,
              )}
            </span>
            <button
              className={styles.button}
              type="button"
              disabled={current === pages}
              onClick={() => setPage(current + 1)}
            >
              {tx('Siguiente', 'Next')}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
