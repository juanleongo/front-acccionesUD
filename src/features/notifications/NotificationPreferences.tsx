'use client';

import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon } from '@/components/ui/Icon';
import { LoadingState } from '@/components/ui/LoadingState';
import { ApiError } from '@/lib/api/errors';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { useLocale } from '@/lib/i18n';
import {
  channelNames,
  fetchPreferences,
  fetchTelegram,
  savePreferences,
  saveTelegram,
  type Preference,
} from './notifications-api';
import { eventLabels } from './notification-labels';
import {
  preferenceEvents,
  type NotificationAudience,
} from './notification-audience';
import styles from './notifications.module.css';

export function NotificationPreferences({
  userId,
  audience = 'account',
}: {
  userId: string;
  audience?: NotificationAudience;
}) {
  const { tx } = useLocale();
  const client = useQueryClient();
  const inFlight = useRef(false);
  const key = ['notification-preferences', userId];
  const telegramKey = ['notification-telegram', userId];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => fetchPreferences(signal),
    enabled: Boolean(userId),
    staleTime: 60_000,
  });
  const telegram = useQuery({
    queryKey: telegramKey,
    queryFn: ({ signal }) => fetchTelegram(signal),
    enabled: Boolean(userId),
    staleTime: 60_000,
  });
  const availableEvents = preferenceEvents(audience);
  const [event, setEvent] = useState<Preference['event_type']>(
    audience === 'administration' ? 'market_open' : 'price_changes',
  );
  const [draft, setDraft] = useState<Preference[]>([]);
  const [chat, setChat] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const labels = {
    in_app: tx('En la aplicación', 'In app'),
    email: tx('Correo', 'Email'),
    sms: 'SMS',
    telegram: 'Telegram',
  };
  const saved = query.data?.preferences ?? [];
  const active = availableEvents.flatMap((eventType) => {
    const enabled = channelNames.filter((channel) => {
      if (channel === 'in_app') return true;
      const stored = saved.find(
        (p) => p.event_type === eventType && p.channel === channel,
      );
      return stored?.enabled === true;
    });
    return enabled.length ? [{ eventType, enabled }] : [];
  });
  const highlighted = active
    .filter(
      ({ eventType, enabled }) =>
        eventType === event || enabled.some((channel) => channel !== 'in_app'),
    )
    .sort(
      (a, b) => Number(b.eventType === event) - Number(a.eventType === event),
    );
  const remaining = active.filter(
    ({ eventType }) =>
      !highlighted.some((item) => item.eventType === eventType),
  );
  const preferenceRow = ({ eventType, enabled }: (typeof active)[number]) => (
    <li key={eventType} data-current={eventType === event}>
      <strong>{tx(...eventLabels[eventType]!)}</strong>
      <span>{enabled.map((channel) => labels[channel]).join(' · ')}</span>
    </li>
  );
  const linkedChat = telegram.isPending
    ? tx('Consultando el Chat ID vinculado…', 'Checking the linked Chat ID…')
    : telegram.isError
      ? tx(
          'No se pudo consultar el Chat ID vinculado.',
          'Could not check the linked Chat ID.',
        )
      : telegram.data.chat_id
        ? `${tx('Chat ID vinculado:', 'Linked Chat ID:')} ${telegram.data.chat_id}`
        : tx('Sin Chat ID vinculado', 'No linked Chat ID');
  async function persist(operation: () => Promise<unknown>, success: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await operation();
      setMessage(success);
    } catch (cause) {
      const status =
        cause instanceof ApiError ? cause.metadata.status : undefined;
      setError(
        status === 401
          ? tx(
              'Tu sesión terminó. Vuelve a iniciar sesión para guardar los cambios.',
              'Your session ended. Sign in again to save changes.',
            )
          : status === 403
            ? tx(
                'Tu cuenta no tiene permiso para guardar este cambio.',
                'Your account does not have permission to save this change.',
              )
            : status === 422
              ? tx(
                  'El servicio no aceptó los datos. Revisa los canales elegidos, tu teléfono y el chat de Telegram vinculado.',
                  'The service did not accept the data. Check the selected channels, your phone and linked Telegram chat.',
                )
              : status === 429
                ? tx(
                    'Hay demasiadas solicitudes. Espera un momento e intenta de nuevo.',
                    'Too many requests. Wait a moment and try again.',
                  )
                : tx(
                    'No se pudo guardar el cambio. Comprueba tu conexión y vuelve a intentarlo; tus cambios siguen pendientes.',
                    'Could not save this change. Check your connection and retry; your changes are still pending.',
                  ),
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      className={styles.card}
      aria-label={tx(
        'Preferencias de notificación',
        'Notification preferences',
      )}
    >
      <div className={styles.sectionHeading}>
        <span className={styles.headingIcon}>
          <Icon name="bell" size={22} />
        </span>
        <div>
          <h2>{tx('Canales de notificación', 'Notification channels')}</h2>
          <p className={styles.muted}>
            {tx(
              'Elige dónde recibir las novedades de tu cuenta.',
              'Choose where to receive updates on your account.',
            )}
          </p>
        </div>
      </div>
      <p className={styles.muted}>
        {tx(
          'SMS es simulado; correo y Telegram dependen de la configuración del servicio.',
          'SMS is simulated; email and Telegram depend on service configuration.',
        )}
      </p>
      {query.isPending ? (
        <LoadingState
          label={tx('Cargando preferencias…', 'Loading preferences…')}
        />
      ) : query.isError ? (
        <div role="alert" className={styles.error}>
          {tx(
            'No se pudieron cargar las preferencias.',
            'Could not load preferences.',
          )}{' '}
          <button
            className={styles.button}
            type="button"
            onClick={() => void query.refetch()}
          >
            {tx('Reintentar', 'Retry')}
          </button>
        </div>
      ) : (
        <>
          <div className={styles.preferenceLayout}>
            <form
              className={styles.preferenceForm}
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                if (!draft.length) return;
                const changes = [...draft];
                void persist(
                  async () => {
                    const saved = await savePreferences(changes);
                    client.setQueryData(key, saved);
                    setDraft([]);
                  },
                  tx('Preferencias guardadas.', 'Preferences saved.'),
                );
              }}
            >
              <label className={styles.field} htmlFor="notice-event">
                {tx('Tipo de aviso', 'Event type')}
              </label>
              <CustomSelect
                id="notice-event"
                value={event}
                disabled={busy}
                onChange={(value) => {
                  if (availableEvents.some((eventType) => eventType === value))
                    setEvent(value as Preference['event_type']);
                }}
                options={availableEvents.map((value) => ({
                  value,
                  label: tx(...eventLabels[value]!),
                }))}
              />
              <div className={styles.checks}>
                {channelNames.map((channel) => {
                  const stored = query.data.preferences.find(
                    (p) => p.event_type === event && p.channel === channel,
                  );
                  const enabled =
                    channel === 'in_app' ||
                    (
                      draft.find(
                        (p) => p.event_type === event && p.channel === channel,
                      ) ??
                      query.data.preferences.find(
                        (p) => p.event_type === event && p.channel === channel,
                      )
                    )?.enabled === true;
                  const missingChat =
                    channel === 'telegram' && !telegram.data?.chat_id;
                  return (
                    <label key={channel} data-selected={enabled}>
                      <input
                        type="checkbox"
                        aria-label={labels[channel]}
                        aria-describedby={`notice-channel-${channel}-hint`}
                        disabled={
                          busy ||
                          channel === 'in_app' ||
                          (missingChat && !enabled)
                        }
                        checked={enabled}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setMessage('');
                          setError('');
                          setDraft((current) => [
                            ...current.filter(
                              (p) =>
                                p.event_type !== event || p.channel !== channel,
                            ),
                            ...(checked === (stored?.enabled ?? false)
                              ? []
                              : [
                                  {
                                    event_type: event,
                                    channel,
                                    enabled: checked,
                                  },
                                ]),
                          ]);
                        }}
                      />
                      <span>
                        {labels[channel]}
                        <small id={`notice-channel-${channel}-hint`}>
                          {channel === 'in_app'
                            ? tx('Siempre disponible', 'Always available')
                            : channel === 'telegram'
                              ? missingChat
                                ? tx(
                                    'Vincula tu chat para activarlo',
                                    'Link your chat to enable it',
                                  )
                                : tx('Chat vinculado', 'Chat linked')
                              : channel === 'sms'
                                ? tx(
                                    'Requiere teléfono; envío simulado',
                                    'Requires a phone; simulated delivery',
                                  )
                                : tx(
                                    'Correo registrado en tu cuenta',
                                    'Email registered on your account',
                                  )}
                        </small>
                      </span>
                    </label>
                  );
                })}
              </div>
              {draft.length > 0 && (
                <p role="status" className={styles.pending}>
                  {tx(
                    draft.length === 1
                      ? '1 cambio pendiente de guardar.'
                      : `${draft.length} cambios pendientes de guardar.`,
                    draft.length === 1
                      ? '1 unsaved change.'
                      : `${draft.length} unsaved changes.`,
                  )}
                </p>
              )}
              <div className={styles.actions}>
                <button
                  className={`${styles.button} ${styles.primaryButton}`}
                  type="submit"
                  disabled={busy || !draft.length}
                >
                  {busy
                    ? tx('Guardando…', 'Saving…')
                    : tx('Guardar preferencias', 'Save preferences')}
                </button>
                {draft.length > 0 && (
                  <button
                    className={styles.button}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setDraft([]);
                      setError('');
                      setMessage('');
                    }}
                  >
                    {tx('Descartar cambios', 'Discard changes')}
                  </button>
                )}
              </div>
            </form>
            {active.length > 0 && (
              <section
                className={styles.summary}
                aria-label={tx('Preferencias activas', 'Active preferences')}
              >
                <h3>{tx('Preferencias activas', 'Active preferences')}</h3>
                <p className={styles.muted}>
                  {tx(
                    'Configuración guardada en tu cuenta.',
                    'Settings saved to your account.',
                  )}
                </p>
                <p className={styles.channelPolicy}>
                  <Icon name="check" size={16} />
                  {tx(
                    audience === 'administration'
                      ? 'En la aplicación · Avisos de la plataforma'
                      : 'En la aplicación · Todos los avisos',
                    audience === 'administration'
                      ? 'In app · Platform notices'
                      : 'In app · All notices',
                  )}
                </p>
                <ul>{highlighted.map(preferenceRow)}</ul>
                {remaining.length > 0 && (
                  <details className={styles.allPreferences}>
                    <summary>
                      {tx('Ver todos los avisos', 'View all notices')}
                    </summary>
                    <ul>{remaining.map(preferenceRow)}</ul>
                  </details>
                )}
              </section>
            )}
          </div>
        </>
      )}
      <form
        className={styles.telegram}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!chat.trim() || chat.trim().length > 100) {
            setError(
              tx(
                'Ingresa un chat ID de hasta 100 caracteres.',
                'Enter a chat ID up to 100 characters.',
              ),
            );
            return;
          }
          void persist(
            async () => {
              const nextChat = chat.trim();
              const linked = await saveTelegram(nextChat);
              client.setQueryData(telegramKey, linked);
              setChat('');
            },
            tx('Chat de Telegram vinculado.', 'Telegram chat linked.'),
          );
        }}
      >
        <div className={styles.toolbar}>
          <div>
            <p className={styles.eyebrow}>
              {tx('Conecta tus canales', 'Connect your channels')}
            </p>
            <h3>Telegram</h3>
          </div>
          <p className={styles.linked} aria-live="polite">
            {linkedChat}
          </p>
        </div>
        <label className={styles.field} htmlFor="notice-chat">
          {tx(
            'ID del chat (no es el nombre de usuario)',
            'Chat ID (not your username)',
          )}
        </label>
        <input
          id="notice-chat"
          value={chat}
          maxLength={100}
          disabled={busy}
          onChange={(e) => {
            setChat(e.target.value);
            setMessage('');
          }}
        />
        <p className={styles.muted}>
          {tx(
            '¿Cómo obtengo mi Chat ID? Abre Telegram, escribe al bot',
            'How do I get my Chat ID? Open Telegram, message the bot',
          )}{' '}
          <a
            href="https://t.me/getidsbot"
            target="_blank"
            rel="noopener noreferrer"
          >
            @getidsbot
          </a>{' '}
          {tx(
            'y pulsa «Iniciar» o envía /start; el bot te responderá con tu Chat ID.',
            'and tap Start or send /start; the bot replies with your Chat ID.',
          )}
        </p>
        <div className={styles.actions}>
          <button
            className={`${styles.button} ${styles.primaryButton}`}
            type="submit"
            disabled={busy || telegram.isPending || !chat.trim()}
          >
            {tx('Vincular chat', 'Link chat')}
          </button>
          <button
            className={styles.button}
            type="button"
            disabled={busy || !telegram.data?.chat_id}
            onClick={() =>
              void persist(
                async () => {
                  const unlinked = await saveTelegram(null);
                  setChat('');
                  client.setQueryData(telegramKey, unlinked);
                  setDraft((current) =>
                    current.filter((p) => p.channel !== 'telegram'),
                  );
                  await client.invalidateQueries({ queryKey: key });
                },
                tx('Chat desvinculado.', 'Chat unlinked.'),
              )
            }
          >
            {tx('Desvincular chat', 'Unlink chat')}
          </button>
        </div>
      </form>
      {telegram.isError && (
        <button
          className={styles.button}
          type="button"
          disabled={telegram.isFetching}
          onClick={() => void telegram.refetch()}
        >
          {tx('Reintentar consulta de Telegram', 'Retry Telegram lookup')}
        </button>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {message && (
        <p role="status" className={styles.success}>
          {message}
        </p>
      )}
    </section>
  );
}
