'use client';

import { useState, type FormEvent } from 'react';
import { Icon } from '@/components/ui/Icon';
import { ApiError } from '@/lib/api';
import { useLocale } from '@/lib/i18n';
import { changePassword } from '../password-api';
import styles from '../dashboard.module.css';
import ui from './personal-profile.module.css';
import own from './change-password.module.css';

const PASSWORD_POLICY = /^(?=.*[A-Za-z])(?=.*\d)[\s\S]{8,128}$/;

export function ChangePasswordForm({ onChanged }: { onChanged: () => void }) {
  const { tx } = useLocale();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || done) return;
    setError('');
    if (!current) {
      setError(
        tx('Ingresa tu contraseña actual.', 'Enter your current password.'),
      );
      return;
    }
    if (!PASSWORD_POLICY.test(next)) {
      setError(
        tx(
          'La nueva contraseña debe tener entre 8 y 128 caracteres e incluir al menos una letra y un número.',
          'The new password must be 8-128 characters long and include at least one letter and one number.',
        ),
      );
      return;
    }
    if (next !== confirmation) {
      setError(
        tx(
          'La confirmación no coincide con la nueva contraseña.',
          'The confirmation does not match the new password.',
        ),
      );
      return;
    }
    setBusy(true);
    try {
      await changePassword({
        current_password: current,
        new_password: next,
        confirm_password: confirmation,
      });
      setDone(true);
      onChanged();
    } catch (cause) {
      const status =
        cause instanceof ApiError ? cause.metadata.status : undefined;
      const code = cause instanceof ApiError ? cause.metadata.code : undefined;
      if (status === 400 && code === 'INVALID_CURRENT_PASSWORD') {
        setError(
          tx(
            'La contraseña actual no es correcta.',
            'Your current password is incorrect.',
          ),
        );
      } else if (status === 429) {
        setError(
          tx(
            'Demasiados intentos. Espera unos minutos antes de intentarlo de nuevo.',
            'Too many attempts. Please wait a few minutes before trying again.',
          ),
        );
      } else if (status === 422) {
        setError(
          tx(
            'Revisa la nueva contraseña y la confirmación.',
            'Check the new password and its confirmation.',
          ),
        );
      } else {
        setError(
          tx(
            'No pudimos cambiar la contraseña. Inténtalo de nuevo.',
            'We could not change the password. Please try again.',
          ),
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className={ui.panel}
      aria-label={tx('Cambiar contraseña', 'Change password')}
    >
      <header className={own.header}>
        <span className={own.icon}>
          <Icon name="lock" size={20} />
        </span>
        <h3 className={ui.title}>
          {tx('Cambiar contraseña', 'Change password')}
        </h3>
      </header>
      <p className={ui.hint}>
        {tx(
          'Al guardar, cerraremos todas tus sesiones y volverás al inicio de sesión para entrar con la nueva contraseña.',
          'When you save, we will close all your sessions and return you to sign in with the new password.',
        )}
      </p>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={busy || done} className={own.fields}>
          <label className={own.field} htmlFor="change-current-password">
            <span>{tx('Contraseña actual', 'Current password')}</span>
            <input
              id="change-current-password"
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
              maxLength={128}
              required
            />
          </label>
          <label className={own.field} htmlFor="change-new-password">
            <span>{tx('Nueva contraseña', 'New password')}</span>
            <input
              id="change-new-password"
              type="password"
              autoComplete="new-password"
              value={next}
              onChange={(event) => setNext(event.target.value)}
              maxLength={128}
              required
            />
          </label>
          <label className={own.field} htmlFor="change-confirm-password">
            <span>
              {tx('Confirmar nueva contraseña', 'Confirm new password')}
            </span>
            <input
              id="change-confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              maxLength={128}
              required
            />
          </label>
        </fieldset>
        {error && (
          <p className={styles.profileErrorMessage} role="alert">
            {error}
          </p>
        )}
        {done && (
          <p className={styles.profileSuccessMessage} role="status">
            {tx(
              'Contraseña actualizada. Cerrando sesión…',
              'Password updated. Signing out…',
            )}
          </p>
        )}
        <button
          type="submit"
          className={styles.primary}
          disabled={busy || done}
        >
          {busy
            ? tx('Guardando…', 'Saving…')
            : tx('Cambiar contraseña', 'Change password')}
        </button>
      </form>
    </section>
  );
}
