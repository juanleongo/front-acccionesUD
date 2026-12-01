'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon } from '@/components/ui/Icon';
import { useLocale } from '@/lib/i18n';
import { eventLabels } from './notification-labels';
import { fetchNotices, type Notice } from './notifications-api';
import styles from './live-notifications.module.css';

/** New-to-this-dashboard alerts, not backend read/unread state. */
export function LiveNotifications({
  userId,
  onOpen,
}: {
  userId: string;
  onOpen: () => void;
}) {
  return <LiveSession key={userId} userId={userId} onOpen={onOpen} />;
}

function LiveSession({
  userId,
  onOpen,
}: {
  userId: string;
  onOpen: () => void;
}) {
  const { tx } = useLocale();
  const client = useQueryClient();
  const [queue, setQueue] = useState<Notice[]>([]);
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    const cached = client.getQueryData<Notice[]>(['notifications', userId]);
    seen.current = cached ? new Set(cached.map((item) => item.id)) : null;
    return client.getQueryCache().subscribe((event) => {
      if (
        event.type !== 'updated' ||
        event.action.type !== 'success' ||
        event.query.queryKey[0] !== 'notifications' ||
        event.query.queryKey[1] !== userId
      )
        return;
      const notices = event.query.state.data as Notice[] | undefined;
      if (!notices) return;
      if (!seen.current) {
        seen.current = new Set(notices.map((item) => item.id));
        return;
      }
      const fresh = notices.filter((item) => !seen.current!.has(item.id));
      for (const item of notices) seen.current.add(item.id);
      if (fresh.length) {
        setQueue((current) => [
          ...current,
          ...fresh.sort(
            (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at),
          ),
        ]);
        void client.invalidateQueries({ queryKey: ['brokers'] });
        void client.invalidateQueries({ queryKey: ['orders'] });
      }
    });
  }, [client, userId]);
  const query = useQuery({
    queryKey: ['notifications', userId],
    queryFn: ({ signal }) => fetchNotices(signal),
    enabled: Boolean(userId),
    staleTime: 0,
    refetchInterval: 3000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    retry: false,
  });
  const current = queue[0];
  const label = current ? eventLabels[current.event_type] : undefined;
  const accepted =
    current?.event_type === 'broker_link_updates' &&
    String(current.payload.status).toLowerCase() === 'active';
  const heading =
    current?.title ||
    (accepted
      ? tx('Tu comisionista te aceptó', 'Your broker accepted your request')
      : label
        ? tx(...label)
        : tx('Nueva notificación', 'New notification'));
  const body =
    current?.body ||
    (typeof current?.payload.message === 'string'
      ? current.payload.message
      : accepted
        ? tx(
            'El vínculo con tu comisionista ya está activo.',
            'Your broker relationship is now active.',
          )
        : current?.event_type === 'market_open'
          ? tx(
              'El mercado ha abierto. Consulta tus instrumentos y órdenes.',
              'The market has opened. Check your instruments and orders.',
            )
          : current?.event_type === 'market_close'
            ? tx(
                'El mercado ha cerrado. Consulta el estado de tus órdenes.',
                'The market has closed. Check the status of your orders.',
              )
            : tx(
                'Hay una actualización en tu cuenta. Abre la bandeja para ver el detalle.',
                'Your account has an update. Open the inbox for details.',
              ));
  return (
    <aside
      className={styles.stack}
      aria-label={tx('Avisos en vivo', 'Live notices')}
    >
      <div className={styles.announcement} role="status" aria-atomic="true">
        {current ? `${heading}. ${body}` : ''}
      </div>
      {current && (
        <section className={styles.toast} key={current.id}>
          <div className={styles.heading}>
            <span className={styles.icon}>
              <Icon name="bell" size={19} />
            </span>
            <strong>{heading}</strong>
            <button
              type="button"
              className={styles.close}
              aria-label={tx('Cerrar este aviso', 'Dismiss this notice')}
              onClick={() => setQueue((items) => items.slice(1))}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
          <p>{body}</p>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primary}
              onClick={() => {
                setQueue([]);
                onOpen();
              }}
            >
              {tx('Ver notificaciones', 'View notifications')}{' '}
              <Icon name="arrow" size={15} />
            </button>
            {queue.length > 1 && (
              <span>
                {tx(
                  queue.length === 2
                    ? '1 aviso más'
                    : `${queue.length - 1} avisos más`,
                  queue.length === 2
                    ? '1 more notice'
                    : `${queue.length - 1} more notices`,
                )}
              </span>
            )}
          </div>
        </section>
      )}
      {query.isError && query.data !== undefined && !current && (
        <div className={styles.connection} role="status">
          <span>
            {tx(
              'No se pudieron actualizar las notificaciones.',
              'Could not refresh notifications.',
            )}
          </span>
          <button
            type="button"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            {tx('Reintentar', 'Retry')}
          </button>
        </div>
      )}
    </aside>
  );
}
