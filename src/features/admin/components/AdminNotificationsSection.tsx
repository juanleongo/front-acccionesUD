'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { z } from 'zod';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { Icon } from '@/components/ui/Icon';
import { ApiError } from '@/lib/api';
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

const ALL_USERS = 'all-users';
type ReviewedNotification = Readonly<{
  title: string;
  message: string;
  channels: readonly NotificationChannel[];
  userId: string | null;
  recipient: string;
  totp: string;
}>;

function ConfirmationDialog({
  reviewed,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  reviewed: ReviewedNotification;
  busy: boolean;
  error: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { tx } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const node = dialog.current;
    if (typeof node?.showModal === 'function') node.showModal();
    else node?.setAttribute('open', '');
    return () => {
      if (typeof node?.close === 'function') node.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className={styles.notificationDialog}
      aria-labelledby={titleId}
      aria-describedby={`${titleId}-hint`}
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header className={styles.notificationDialogHeader}>
        <span className={styles.notificationIcon}>
          <Icon name={reviewed.userId ? 'bell' : 'users'} size={24} />
        </span>
        <div>
          <span className={styles.pageEyebrow}>
            {tx('Comunicado administrativo', 'Administrative announcement')}
          </span>
          <h2 id={titleId}>{tx('Confirma el envío', 'Confirm send')}</h2>
        </div>
        <button
          type="button"
          className={styles.notificationClose}
          aria-label={tx('Cerrar confirmación', 'Close confirmation')}
          disabled={busy}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </header>
      <p id={`${titleId}-hint`} className={styles.notificationHint}>
        {reviewed.userId
          ? tx(
              'Revisa el destinatario y el contenido antes de enviarlo.',
              'Review the recipient and content before sending.',
            )
          : tx(
              'Este comunicado se enviará a todos los usuarios de la plataforma.',
              'This announcement will be sent to every user on the platform.',
            )}
      </p>
      <section className={styles.notificationSummary}>
        <dl>
          <div>
            <dt>{tx('Destinatario', 'Recipient')}</dt>
            <dd>{reviewed.recipient}</dd>
          </div>
          <div>
            <dt>{tx('Canales', 'Channels')}</dt>
            <dd>
              {reviewed.channels
                .map((channel) => {
                  const item = CHANNELS.find((entry) => entry.id === channel)!;
                  return tx(item.es, item.en);
                })
                .join(' · ')}
            </dd>
          </div>
          <div>
            <dt>{tx('Título', 'Title')}</dt>
            <dd>{reviewed.title}</dd>
          </div>
          <div>
            <dt>{tx('Mensaje', 'Message')}</dt>
            <dd>{reviewed.message}</dd>
          </div>
        </dl>
      </section>
      {error && (
        <p className={styles.alertError} role="alert">
          {error}
        </p>
      )}
      <footer className={styles.formActions}>
        <button
          type="button"
          className={styles.btnSecondary}
          disabled={busy}
          onClick={onClose}
        >
          {tx('Volver a editar', 'Back to editing')}
        </button>
        <button
          type="button"
          className={styles.btnPrimary}
          disabled={busy}
          onClick={onConfirm}
        >
          <Icon name="bell" size={16} />
          {busy
            ? tx('Enviando…', 'Sending…')
            : tx('Confirmar envío', 'Confirm send')}
        </button>
      </footer>
    </dialog>
  );
}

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
  const [reviewed, setReviewed] = useState<ReviewedNotification | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AdminNotificationResult | null>(null);

  const selectedUser = users.find((user) => user.userId === target);
  const locked = busy || reviewed !== null;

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

  function validationError(value: ReviewedNotification) {
    if (value.userId !== null && !z.uuid().safeParse(value.userId).success)
      return tx(
        'Selecciona un destinatario válido.',
        'Select a valid recipient.',
      );
    if (!value.title.trim() || value.title.length > 120)
      return tx(
        'Ingresa un título de 1 a 120 caracteres.',
        'Enter a title between 1 and 120 characters.',
      );
    if (!value.message.trim() || value.message.length > 2000)
      return tx(
        'Ingresa un mensaje de 1 a 2000 caracteres.',
        'Enter a message between 1 and 2000 characters.',
      );
    if (
      !value.channels.length ||
      value.channels.length > 4 ||
      value.channels.some(
        (channel) => !CHANNELS.some((item) => item.id === channel),
      )
    )
      return tx(
        'Selecciona al menos un canal de envío.',
        'Select at least one channel.',
      );
    if (!/^\d{6}$/.test(value.totp))
      return tx(
        'Ingresa el código de autenticación de 6 dígitos.',
        'Enter the 6-digit authentication code.',
      );
    return '';
  }

  function review(event: FormEvent) {
    event.preventDefault();
    if (locked || inFlight.current) return;
    setResult(null);
    if (!target || (target !== ALL_USERS && !selectedUser)) {
      setError(
        tx(
          'Selecciona a quién enviar el comunicado.',
          'Choose who will receive the announcement.',
        ),
      );
      return;
    }
    const next: ReviewedNotification = {
      title: title.trim(),
      message: message.trim(),
      channels: [...channels],
      userId: target === ALL_USERS ? null : target,
      recipient: selectedUser
        ? `${selectedUser.fullName} (${selectedUser.email})`
        : tx('Todos los usuarios', 'All users'),
      totp,
    };
    const invalid = validationError(next);
    setError(invalid);
    if (!invalid) setReviewed(next);
  }

  function resultMessage(sent: AdminNotificationResult) {
    const deliveries = sent.channels.map((channel) => sent.deliveries[channel]);
    if (
      deliveries.length > 0 &&
      deliveries.every(
        (delivery) => delivery && delivery.sent === 0 && delivery.pending === 0,
      ) &&
      deliveries.some((delivery) => delivery && delivery.failed > 0)
    )
      return tx(
        'No se confirmó ninguna entrega. Revisa los canales antes de preparar otro envío.',
        'No deliveries were confirmed. Review the channels before preparing another send.',
      );
    if (deliveries.some((delivery) => delivery && delivery.failed > 0))
      return tx(
        'Comunicado procesado con entregas fallidas. Revisa el detalle por canal.',
        'Announcement processed with failed deliveries. Review the channel details.',
      );
    if (deliveries.some((delivery) => delivery && delivery.pending > 0))
      return tx(
        'Comunicado procesado. Hay entregas pendientes de confirmación.',
        'Announcement processed. Some deliveries are awaiting confirmation.',
      );
    if (
      deliveries.some(
        (delivery) => !delivery || delivery.sent < sent.recipients,
      ) ||
      !deliveries.length
    )
      return tx(
        'Comunicado procesado. El servidor no confirmó todas las entregas.',
        'Announcement processed. The server did not confirm every delivery.',
      );
    if (sent.recipients === 0)
      return tx(
        'No se encontraron destinatarios para este comunicado.',
        'No recipients were found for this announcement.',
      );
    return tx(
      `El servidor confirmó las entregas a ${sent.recipients} usuario(s).`,
      `The server confirmed delivery to ${sent.recipients} user(s).`,
    );
  }

  async function confirm() {
    if (inFlight.current || !reviewed) return;
    const invalid = validationError(reviewed);
    if (invalid) {
      setError(invalid);
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const sent = await sendAdminNotification({
        title: reviewed.title,
        message: reviewed.message,
        channels: [...reviewed.channels],
        user_id: reviewed.userId,
        totp_code: reviewed.totp,
      });
      setResult(sent);
      setReviewed(null);
      setTitle('');
      setMessage('');
      setTotp('');
      onSent(resultMessage(sent));
    } catch (cause) {
      const status =
        cause instanceof ApiError ? cause.metadata.status : undefined;
      setError(
        status === 403
          ? tx(
              'Tu cuenta no tiene permiso para enviar este comunicado.',
              'Your account does not have permission to send this announcement.',
            )
          : status === 404
            ? tx(
                'No se encontró el usuario destinatario seleccionado.',
                'The selected recipient user was not found.',
              )
            : status === 409
              ? tx(
                  'Activa primero la autenticación TOTP en tu cuenta antes de enviar comunicados.',
                  'Enable TOTP authentication on your account before sending announcements.',
                )
              : status === 401 || status === 422
                ? tx(
                    'No se pudo enviar la notificación. Revisa la sesión, el código de autenticación y los datos.',
                    'Could not send the notification. Check the session, authentication code and details.',
                  )
                : tx(
                    'No recibimos confirmación del envío. Consulta la bandeja antes de volver a enviarlo.',
                    'We did not receive send confirmation. Check the inbox before sending it again.',
                  ),
      );
    } finally {
      setBusy(false);
      inFlight.current = false;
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
          <fieldset className={styles.notificationFields} disabled={locked}>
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
                  disabled={locked}
                  onChange={setTarget}
                  options={[
                    {
                      value: '',
                      label: tx(
                        'Selecciona un destinatario',
                        'Choose a recipient',
                      ),
                      disabled: true,
                    },
                    {
                      value: ALL_USERS,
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

            {error && !reviewed && (
              <p className={styles.alertError} role="alert">
                {error}
              </p>
            )}

            <div className={styles.formActions}>
              <button
                type="submit"
                className={styles.btnPrimary}
                disabled={locked}
              >
                <Icon name="bell" size={14} />{' '}
                {tx('Revisar envío', 'Review send')}
              </button>
              <button
                type="button"
                className={styles.btnSecondary}
                disabled={locked}
                onClick={() => {
                  setTitle('');
                  setMessage('');
                  setTotp('');
                  setTarget('');
                  setChannels(['in_app']);
                  setError('');
                  setResult(null);
                  setReviewed(null);
                }}
              >
                {tx('Limpiar', 'Reset')}
              </button>
            </div>
          </fieldset>
        </form>

        {reviewed && (
          <ConfirmationDialog
            reviewed={reviewed}
            busy={busy}
            error={error}
            onClose={() => {
              if (inFlight.current) return;
              setReviewed(null);
              setError('');
            }}
            onConfirm={() => void confirm()}
          />
        )}

        {result && (
          <section
            className={styles.notificationResult}
            role="status"
            data-tone={
              result.channels.some(
                (channel) => (result.deliveries[channel]?.failed ?? 0) > 0,
              )
                ? 'warning'
                : 'neutral'
            }
          >
            <h3>
              {tx('Resultado del envío', 'Send result')} · {result.recipients}{' '}
              {tx('usuarios', 'users')}
            </h3>
            <p className={styles.notificationHint}>{resultMessage(result)}</p>
            <ul>
              {result.channels.map((channel) => {
                const delivery = result.deliveries[channel];
                return (
                  <li
                    key={channel}
                    data-tone={
                      (delivery?.failed ?? 0) > 0 ? 'warning' : 'neutral'
                    }
                  >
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
