'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { DatePicker } from '@/components/ui/DatePicker';
import { Icon } from '@/components/ui/Icon';
import { LoadingState } from '@/components/ui/LoadingState';
import { formatMarketDateTime } from '@/lib/formatters';
import { useLocale } from '@/lib/i18n';
import { fetchNotices } from './notifications-api';
import { eventLabels } from './notification-labels';
import { NotificationPreferences } from './NotificationPreferences';
import { NoticeDetails } from './NoticeDetails';
import type { NotificationAudience } from './notification-audience';
import styles from './notifications.module.css';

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
}: {
  userId: string;
  audience?: NotificationAudience;
}) {
  return (
    <NotificationWorkspace
      key={`${userId}:${audience}`}
      userId={userId}
      audience={audience}
    />
  );
}

function NotificationWorkspace({
  userId,
  audience,
}: {
  userId: string;
  audience: NotificationAudience;
}) {
  const { locale, tx } = useLocale();
  const [tab, setTab] = useState('activity');
  const [event, setEvent] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['notifications', userId],
    queryFn: ({ signal }) => fetchNotices(signal),
    enabled: Boolean(userId) && tab === 'activity',
    staleTime: 15000,
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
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
    const label = eventLabels[type];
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
                  'Últimos 100 avisos. Filtros y páginas aplican a los avisos recuperados. Fechas en hora de Colombia.',
                  'Latest 100 notices. Filters and pages apply to the retrieved notices. Dates use Colombia time.',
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
            {filtered.slice((current - 1) * 10, current * 10).map((item) => {
              const body =
                item.body ?? item.payload.message ?? item.payload.body;
              const noticeTitle = item.title?.trim()
                ? item.title
                : typeof item.payload.title === 'string' &&
                    item.payload.title.trim()
                  ? item.payload.title
                  : title(item.event_type);
              return (
                <article
                  className={styles.notice}
                  key={item.id}
                  data-severity={item.severity ?? 'info'}
                >
                  <div className={styles.toolbar}>
                    <div className={styles.noticeHeading}>
                      <span className={styles.eventBadge}>
                        {title(item.event_type)}
                      </span>
                      <h4>{noticeTitle}</h4>
                    </div>
                    <time dateTime={item.created_at}>
                      {formatMarketDateTime(item.created_at, locale, {
                        timeZone: 'America/Bogota',
                      })}
                    </time>
                  </div>
                  {typeof body === 'string' && (
                    <p className={styles.muted}>{body}</p>
                  )}
                  {item.action_url && (
                    <a
                      className={styles.action}
                      href={item.action_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {tx('Abrir Acciones UD', 'Open Acciones UD')}
                    </a>
                  )}
                  {!item.body && typeof item.payload.symbol === 'string' && (
                    <p className={styles.symbol}>{item.payload.symbol}</p>
                  )}
                  <details>
                    <summary>{tx('Ver detalle', 'View details')}</summary>
                    <NoticeDetails payload={item.payload} />
                  </details>
                </article>
              );
            })}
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
