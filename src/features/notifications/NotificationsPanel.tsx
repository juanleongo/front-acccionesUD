'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { Icon } from '@/components/ui/Icon';
import { formatMarketDateTime } from '@/lib/formatters';
import { useLocale } from '@/lib/i18n';
import { fetchNotices } from './notifications-api';
import { eventLabels, fieldLabels } from './notification-labels';
import { NotificationPreferences } from './NotificationPreferences';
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
function displayValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'object')
    return Object.values(value).map(displayValue).join(' · ');
  return String(value);
}

export function NotificationsPanel({ userId }: { userId: string }) {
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
        <Icon name="bell" size={26} />
        <div>
          <h2>{tx('Centro de notificaciones', 'Notification center')}</h2>
          <p className={styles.muted}>
            {tx(
              'Novedades de tus inversiones y tu cuenta.',
              'Updates on your investments and account.',
            )}
          </p>
        </div>
      </div>
      <div
        className={styles.actions}
        aria-label={tx('Vistas de notificaciones', 'Notification views')}
      >
        <button
          type="button"
          aria-pressed={tab === 'activity'}
          onClick={() => setTab('activity')}
        >
          {tx('Actividad', 'Activity')}
        </button>
        <button
          type="button"
          aria-pressed={tab === 'preferences'}
          onClick={() => setTab('preferences')}
        >
          {tx('Preferencias', 'Preferences')}
        </button>
      </div>
      {tab === 'preferences' ? (
        <NotificationPreferences userId={userId} />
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
              type="button"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              {query.isFetching
                ? tx('Actualizando…', 'Refreshing…')
                : tx('Actualizar', 'Refresh')}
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
                    label: eventLabels[value] ? title(value) : value,
                  })),
                ]}
              />
            </div>
            <div>
              <label className={styles.field} htmlFor="notice-from">
                {tx('Desde', 'From')}
              </label>
              <input
                id="notice-from"
                type="date"
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div>
              <label className={styles.field} htmlFor="notice-to">
                {tx('Hasta', 'To')}
              </label>
              <input
                id="notice-to"
                type="date"
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <button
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
            <p role="status" className={styles.muted}>
              {tx('Consultando notificaciones…', 'Loading notifications…')}
            </p>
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
              const fields = Object.entries(item.payload).filter(
                ([key]) => fieldLabels[key],
              );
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
                    <h4>{noticeTitle}</h4>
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
                    {fields.length ? (
                      <dl className={styles.details}>
                        {fields.map(([key, value]) => (
                          <div key={key}>
                            <dt>{tx(...fieldLabels[key]!)}</dt>
                            <dd>{displayValue(value)}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p className={styles.muted}>
                        {tx(
                          'Este aviso no incluye información adicional.',
                          'This notice has no additional information.',
                        )}
                      </p>
                    )}
                  </details>
                </article>
              );
            })}
          </div>
          <div className={styles.pagination}>
            <button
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
              type="button"
              disabled={current === pages}
              onClick={() => setPage(current + 1)}
            >
              {tx('Siguiente', 'Next')}
            </button>
          </div>
          <p className={styles.muted}>
            {tx(
              'Actualización automática cada 30 segundos mientras esta vista está activa.',
              'Automatically refreshes every 30 seconds while this view is active.',
            )}
          </p>
        </section>
      )}
    </div>
  );
}
