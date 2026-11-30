'use client';

import { useState, type FormEvent } from 'react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { Icon } from '@/components/ui/Icon';
import { useLocale } from '@/lib/i18n';
import {
  sendAdminNotification,
  type AdminNotificationResult,
  type ManagedUserItem,
  type NotificationChannel,
} from '../admin-api';
import styles from '../admin.module.css';

const CHANNELS: ReadonlyArray<{
  id: NotificationChannel;
  es: string;
  en: string;
}> = [
  { id: 'in_app', es: 'Aplicación', en: 'In-app' },
  { id: 'email', es: 'Correo electrónico', en: 'Email' },
  { id: 'sms', es: 'SMS', en: 'SMS' },
  { id: 'telegram', es: 'Telegram', en: 'Telegram' },
];

export interface AdminNotificationsSectionProps {
  users: ManagedUserItem[];
  onSent: (message: string) => void;
}

export function AdminNotificationsSection({
  users,
  onSent,
}: AdminNotificationsSectionProps) {
  const { tx } = useLocale();
  const [target, setTarget] = useState('');
  const [channels, setChannels] = useState<NotificationChannel[]>(['in_app']);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [totp, setTotp] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AdminNotificationResult | null>(null);

  const selectedUser = users.find((user) => user.userId === target);
  const targetLabel = selectedUser
    ? `${selectedUser.fullName} (${selectedUser.email})`
    : tx('Todos los usuarios', 'All users');

  function channelLabel(channel: NotificationChannel) {
    const found = CHANNELS.find((item) => item.id === channel);
    return found ? tx(found.es, found.en) : channel;
  }

  function toggleChannel(channel: NotificationChannel) {
    setChannels((previous) =>
      previous.includes(channel)
        ? previous.filter((item) => item !== channel)
        : [...previous, channel],
    );
  }

  function review(event: FormEvent) {
    event.preventDefault();
    setError('');
    setResult(null);
    if (!title.trim()) {
      setError(tx('Ingresa un título para la notificación.', 'Enter a title.'));
      return;
    }
    if (!message.trim()) {
      setError(
        tx('Ingresa el mensaje de la notificación.', 'Enter the message.'),
      );
      return;
    }
    if (!channels.length) {
      setError(
        tx(
          'Selecciona al menos un canal de envío.',
          'Select at least one channel.',
        ),
      );
      return;
    }
    if (!/^\d{6}$/.test(totp)) {
      setError(
        tx(
          'Ingresa el código de autenticación de 6 dígitos.',
          'Enter the 6-digit authentication code.',
        ),
      );
      return;
    }
    setReviewing(true);
  }

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const sent = await sendAdminNotification({
        title: title.trim(),
        message: message.trim(),
        channels,
        user_id: target || null,
        totp_code: totp,
      });
      setResult(sent);
      setReviewing(false);
      setTitle('');
      setMessage('');
      setTotp('');
      onSent(
        tx(
          `Notificación enviada a ${sent.recipients} usuario(s).`,
          `Notification sent to ${sent.recipients} user(s).`,
        ),
      );
    } catch {
      setError(
        tx(
          'No se pudo enviar la notificación. Revisa la sesión, el código de autenticación y los datos.',
          'Could not send the notification. Check the session, authentication code and details.',
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <span className={styles.pageEyebrow}>
          {tx('Comunicaciones', 'Communications')}
        </span>
        <h1>{tx('Enviar notificaciones', 'Send notifications')}</h1>
        <p>
          {tx(
            'Envía un aviso a un usuario o a toda la plataforma por uno o varios canales. SMS permanece simulado en este entorno.',
            'Send one announcement to a user or the whole platform through one or more channels. SMS remains simulated in this environment.',
          )}
        </p>
      </div>

      <div className={`${styles.tableCard} ${styles.cardNarrow}`}>
        <div className={styles.tableHeader}>
          <h2>{tx('Nuevo comunicado', 'New announcement')}</h2>
          <span className={styles.headerMeta}>
            {tx('Requiere TOTP', 'TOTP required')}
          </span>
        </div>

        <form onSubmit={review} noValidate>
          <div className={styles.formGrid}>
            <div className={styles.formField}>
              <label htmlFor="notification-target">
                {tx('Destinatario', 'Recipient')}
              </label>
              <CustomSelect
                id="notification-target"
                searchable
                searchPlaceholder={tx('Buscar usuario…', 'Search user…')}
                value={target}
                onChange={setTarget}
                options={[
                  {
                    value: '',
                    label: tx('Todos los usuarios', 'All users'),
                  },
                  ...users.map((user) => ({
                    value: user.userId,
                    label: `${user.fullName} · ${user.email}`,
                  })),
                ]}
              />
              <small>
                {tx(
                  'Solo se listan los usuarios cargados en el directorio.',
                  'Only users loaded in the directory are listed.',
                )}
              </small>
            </div>

            <div className={styles.formField}>
              <label htmlFor="notification-title">
                {tx('Título', 'Title')}
              </label>
              <input
                id="notification-title"
                type="text"
                maxLength={120}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={tx(
                  'Ej. Mantenimiento programado',
                  'E.g. Scheduled maintenance',
                )}
                required
              />
            </div>
          </div>

          <div className={styles.formField}>
            <label htmlFor="notification-message">
              {tx('Mensaje', 'Message')}
            </label>
            <textarea
              id="notification-message"
              maxLength={2000}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder={tx(
                'Escribe el contenido que recibirán los usuarios.',
                'Write the content users will receive.',
              )}
              required
            />
            <small>{message.length}/2000</small>
          </div>

          <fieldset className={styles.channelGrid}>
            <legend>{tx('Canales', 'Channels')}</legend>
            {CHANNELS.map((channel) => (
              <label className={styles.channelOption} key={channel.id}>
                <input
                  type="checkbox"
                  checked={channels.includes(channel.id)}
                  onChange={() => toggleChannel(channel.id)}
                />
                {tx(channel.es, channel.en)}
              </label>
            ))}
          </fieldset>

          <div className={styles.formField}>
            <label htmlFor="notification-totp">
              {tx(
                'Código de autenticación (6 dígitos)',
                'Authentication code (6 digits)',
              )}
            </label>
            <input
              id="notification-totp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={totp}
              onChange={(event) => setTotp(event.target.value)}
              required
            />
          </div>

          {error && (
            <p className={styles.alertError} role="alert">
              {error}
            </p>
          )}

          <div className={styles.formActions}>
            <button type="submit" className={styles.btnPrimary} disabled={busy}>
              <Icon name="bell" size={14} />{' '}
              {tx('Revisar envío', 'Review send')}
            </button>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => {
                setTitle('');
                setMessage('');
                setTotp('');
                setTarget('');
                setChannels(['in_app']);
                setError('');
                setResult(null);
                setReviewing(false);
              }}
            >
              {tx('Limpiar', 'Reset')}
            </button>
          </div>
        </form>

        {reviewing && (
          <section className={styles.notificationSummary} aria-live="polite">
            <h3>{tx('Confirma el envío', 'Confirm send')}</h3>
            <dl>
              <div>
                <dt>{tx('Destinatario', 'Recipient')}</dt>
                <dd>{targetLabel}</dd>
              </div>
              <div>
                <dt>{tx('Canales', 'Channels')}</dt>
                <dd>{channels.map(channelLabel).join(' · ')}</dd>
              </div>
              <div>
                <dt>{tx('Título', 'Title')}</dt>
                <dd>{title.trim()}</dd>
              </div>
              <div>
                <dt>{tx('Mensaje', 'Message')}</dt>
                <dd>{message.trim()}</dd>
              </div>
            </dl>
            <div className={styles.formActions}>
              <button
                type="button"
                className={styles.btnPrimary}
                disabled={busy}
                onClick={() => void confirm()}
              >
                {busy
                  ? tx('Enviando…', 'Sending…')
                  : tx('Confirmar envío', 'Confirm send')}
              </button>
              <button
                type="button"
                className={styles.btnSecondary}
                disabled={busy}
                onClick={() => setReviewing(false)}
              >
                {tx('Volver', 'Back')}
              </button>
            </div>
          </section>
        )}

        {result && (
          <section className={styles.notificationResult} role="status">
            <h3>
              {tx('Resultado del envío', 'Send result')} · {result.recipients}{' '}
              {tx('usuarios', 'users')}
            </h3>
            <ul>
              {result.channels.map((channel) => {
                const delivery = result.deliveries[channel];
                return (
                  <li key={channel}>
                    <strong>{channelLabel(channel)}</strong>{' '}
                    {delivery
                      ? tx(
                          `${delivery.sent} enviados · ${delivery.failed} fallidos · ${delivery.pending} pendientes`,
                          `${delivery.sent} sent · ${delivery.failed} failed · ${delivery.pending} pending`,
                        )
                      : tx('Sin datos', 'No data')}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
