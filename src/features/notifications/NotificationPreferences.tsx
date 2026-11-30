'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { useLocale } from '@/lib/i18n';
import {
  eventNames,
  channelNames,
  fetchPreferences,
  fetchTelegram,
  savePreferences,
  saveTelegram,
  type Preference,
} from './notifications-api';
import { eventLabels } from './notification-labels';
import styles from './notifications.module.css';

export function NotificationPreferences({ userId }: { userId: string }) {
  const { tx } = useLocale();
  const client = useQueryClient();
  const key = ['notification-preferences', userId];
  const telegramKey = ['notification-telegram', userId];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => fetchPreferences(signal),
  });
  const telegram = useQuery({
    queryKey: telegramKey,
    queryFn: ({ signal }) => fetchTelegram(signal),
  });
  const [event, setEvent] = useState<Preference['event_type']>('price_changes');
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
  const active = eventNames.flatMap((eventType) => {
    const enabled = channelNames.filter((channel) => {
      if (channel === 'in_app') return true;
      const pending = draft.find(
        (p) => p.event_type === eventType && p.channel === channel,
      );
      const stored = saved.find(
        (p) => p.event_type === eventType && p.channel === channel,
      );
      return (pending ?? stored)?.enabled === true;
    });
    return enabled.length ? [{ eventType, enabled }] : [];
  });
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
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await operation();
      setMessage(success);
    } catch {
      setError(
        tx(
          'No se pudo guardar. Para SMS necesitas un teléfono y para Telegram un chat vinculado. Revisa los datos e intenta de nuevo.',
          'Could not save. SMS requires a phone and Telegram a linked chat. Check your details and retry.',
        ),
      );
    } finally {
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
      <h2>{tx('Canales de notificación', 'Notification channels')}</h2>
      <p className={styles.muted}>
        {tx(
          'Los avisos en la aplicación permanecen activos. SMS es simulado; correo y Telegram dependen de la configuración del servicio.',
          'In-app notices remain enabled. SMS is simulated; email and Telegram depend on service configuration.',
        )}
      </p>
      {query.isPending ? (
        <p className={styles.muted}>
          {tx('Cargando preferencias…', 'Loading preferences…')}
        </p>
      ) : query.isError ? (
        <div role="alert" className={styles.error}>
          {tx(
            'No se pudieron cargar las preferencias.',
            'Could not load preferences.',
          )}{' '}
          <button type="button" onClick={() => void query.refetch()}>
            {tx('Reintentar', 'Retry')}
          </button>
        </div>
      ) : (
        <>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void persist(
                async () => {
                  const saved = await savePreferences(draft);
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
              onChange={(value) => setEvent(value as Preference['event_type'])}
              options={eventNames.map((value) => ({
                value,
                label: tx(...eventLabels[value]!),
              }))}
            />
            <div className={styles.checks}>
              {channelNames.map((channel) => {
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
                return (
                  <label key={channel}>
                    <input
                      type="checkbox"
                      disabled={busy || channel === 'in_app'}
                      checked={enabled}
                      onChange={(e) =>
                        setDraft((current) => [
                          ...current.filter(
                            (p) =>
                              p.event_type !== event || p.channel !== channel,
                          ),
                          {
                            event_type: event,
                            channel,
                            enabled: e.target.checked,
                          },
                        ])
                      }
                    />
                    {labels[channel]}
                  </label>
                );
              })}
            </div>
            <button type="submit" disabled={busy || !draft.length}>
              {tx('Guardar preferencias', 'Save preferences')}
            </button>
          </form>
          {active.length > 0 && (
            <section
              className={styles.summary}
              aria-label={tx('Preferencias activas', 'Active preferences')}
            >
              <h3>{tx('Preferencias activas', 'Active preferences')}</h3>
              <ul>
                {active.map(({ eventType, enabled }) => (
                  <li key={eventType}>
                    <strong>{tx(...eventLabels[eventType]!)}</strong>
                    <span>
                      {enabled.map((channel) => labels[channel]).join(' · ')}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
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
              await saveTelegram(nextChat);
              client.setQueryData(telegramKey, { chat_id: nextChat });
            },
            tx('Chat de Telegram vinculado.', 'Telegram chat linked.'),
          );
        }}
      >
        <h3>Telegram</h3>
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
          onChange={(e) => setChat(e.target.value)}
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
          <button type="submit" disabled={busy}>
            {tx('Vincular chat', 'Link chat')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void persist(
                async () => {
                  await saveTelegram(null);
                  setChat('');
                  client.setQueryData(telegramKey, { chat_id: null });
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
      <p className={styles.linked} aria-live="polite">
        {linkedChat}
      </p>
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
