'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ApiError } from '@/lib/api';
import { useLocale } from '@/lib/i18n';
import { PasswordRecoveryShell } from './PasswordRecoveryShell';
import { requestPasswordReset } from './password-api';
import styles from './login.module.css';

export function PasswordRecoveryRequest() {
  const { tx } = useLocale();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [invalidEmail, setInvalidEmail] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setInvalidEmail(false);
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setInvalidEmail(true);
      setError(
        tx(
          'Ingresa un correo electrónico válido (ej. nombre@correo.com).',
          'Enter a valid email address (e.g. name@domain.com).',
        ),
      );
      return;
    }
    setBusy(true);
    try {
      await requestPasswordReset(value);
      setSent(true);
    } catch (cause) {
      const status =
        cause instanceof ApiError ? cause.metadata.status : undefined;
      if (status === 429) {
        setError(
          tx(
            'Demasiadas solicitudes. Espera unos minutos antes de intentarlo de nuevo.',
            'Too many requests. Please wait a few minutes before trying again.',
          ),
        );
      } else {
        setError(
          tx(
            'No pudimos procesar la solicitud. Inténtalo de nuevo.',
            'We could not process the request. Please try again.',
          ),
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <PasswordRecoveryShell
      title={tx('Recuperar contraseña', 'Reset password')}
      description={tx(
        'Escribe el correo de tu cuenta y te enviaremos un enlace para crear una contraseña nueva.',
        'Enter your account email and we will send you a link to create a new password.',
      )}
    >
      {sent ? (
        <>
          <p className={styles.recoverySuccess} role="status">
            {tx(
              'Si existe una cuenta con ese correo, enviamos un enlace para restablecer la contraseña.',
              'If an account exists for that email, we sent a link to reset the password.',
            )}
          </p>
          <Link href="/login" className={styles.secondaryButton}>
            {tx('Volver a iniciar sesión', 'Back to sign in')}
          </Link>
        </>
      ) : (
        <form onSubmit={submit} noValidate>
          <fieldset disabled={busy} className={styles.fieldset}>
            <label htmlFor="recovery-email" className={styles.fieldLabel}>
              {tx('Correo electrónico', 'Email address')}
            </label>
            <input
              id="recovery-email"
              type="email"
              name="email"
              className={styles.inputControl}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (invalidEmail) {
                  setInvalidEmail(false);
                  setError('');
                }
              }}
              placeholder={tx('correo@ejemplo.com', 'name@example.com')}
              autoComplete="email"
              aria-invalid={invalidEmail || undefined}
              maxLength={254}
              required
            />
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              className={styles.submitButton}
              disabled={busy}
            >
              {busy
                ? tx('Enviando…', 'Sending…')
                : tx('Enviar enlace', 'Send link')}
            </button>
          </fieldset>
        </form>
      )}
    </PasswordRecoveryShell>
  );
}
