'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ApiError } from '@/lib/api';
import { useLocale } from '@/lib/i18n';
import { PasswordRecoveryShell } from './PasswordRecoveryShell';
import { confirmPasswordReset } from './password-api';
import styles from './login.module.css';

const PASSWORD_POLICY = /^(?=.*[A-Za-z])(?=.*\d)[\s\S]{8,128}$/;

export function PasswordResetForm({ token }: { token: string }) {
  const { tx } = useLocale();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  if (!token) {
    return (
      <PasswordRecoveryShell
        title={tx('Enlace no válido', 'Invalid link')}
        description={tx(
          'Este enlace no incluye un token de recuperación.',
          'This link does not include a recovery token.',
        )}
      >
        <p className={styles.error} role="alert">
          {tx(
            'Solicita un enlace nuevo desde la página de recuperación.',
            'Request a new link from the recovery page.',
          )}
        </p>
        <Link href="/recuperar-contrasena" className={styles.secondaryButton}>
          {tx('Solicitar un enlace nuevo', 'Request a new link')}
        </Link>
      </PasswordRecoveryShell>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (!PASSWORD_POLICY.test(password)) {
      setError(
        tx(
          'La contraseña debe tener entre 8 y 128 caracteres e incluir al menos una letra y un número.',
          'The password must be 8-128 characters long and include at least one letter and one number.',
        ),
      );
      return;
    }
    if (password !== confirmation) {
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
      await confirmPasswordReset({
        token,
        new_password: password,
        confirm_password: confirmation,
      });
      setDone(true);
    } catch (cause) {
      const status =
        cause instanceof ApiError ? cause.metadata.status : undefined;
      const code = cause instanceof ApiError ? cause.metadata.code : undefined;
      if (status === 400 && code === 'PASSWORD_RESET_INVALID') {
        setError(
          tx(
            'El enlace no es válido o venció. Solicita uno nuevo.',
            'This link is invalid or expired. Request a new one.',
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

  if (done) {
    return (
      <PasswordRecoveryShell
        title={tx('Contraseña actualizada', 'Password updated')}
        description={tx(
          'Tu contraseña cambió y cerramos las sesiones abiertas de tu cuenta.',
          'Your password changed and we closed the open sessions on your account.',
        )}
      >
        <p className={styles.recoverySuccess} role="status">
          {tx(
            'Ya puedes iniciar sesión con tu nueva contraseña.',
            'You can now sign in with your new password.',
          )}
        </p>
        <Link href="/login" className={styles.secondaryButton}>
          {tx('Iniciar sesión', 'Sign in')}
        </Link>
      </PasswordRecoveryShell>
    );
  }

  return (
    <PasswordRecoveryShell
      title={tx('Crea una contraseña nueva', 'Create a new password')}
      description={tx(
        'Define la nueva contraseña de tu cuenta. Al guardarla se cerrarán todas tus sesiones.',
        'Set a new password for your account. Saving it will close all your sessions.',
      )}
    >
      <form onSubmit={submit} noValidate>
        <fieldset disabled={busy} className={styles.fieldset}>
          <label htmlFor="reset-password" className={styles.fieldLabel}>
            {tx('Nueva contraseña', 'New password')}
          </label>
          <input
            id="reset-password"
            type="password"
            name="new_password"
            className={styles.inputControl}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={tx(
              'Mínimo 8 caracteres con letra y número',
              'At least 8 characters with a letter and a number',
            )}
            autoComplete="new-password"
            maxLength={128}
            required
          />
          <label htmlFor="reset-confirmation" className={styles.fieldLabel}>
            {tx('Confirmar contraseña', 'Confirm password')}
          </label>
          <input
            id="reset-confirmation"
            type="password"
            name="confirm_password"
            className={styles.inputControl}
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            placeholder={tx(
              'Repite la nueva contraseña',
              'Repeat the new password',
            )}
            autoComplete="new-password"
            maxLength={128}
            required
          />
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <button type="submit" className={styles.submitButton} disabled={busy}>
            {busy
              ? tx('Guardando…', 'Saving…')
              : tx('Cambiar contraseña', 'Change password')}
          </button>
        </fieldset>
      </form>
    </PasswordRecoveryShell>
  );
}
