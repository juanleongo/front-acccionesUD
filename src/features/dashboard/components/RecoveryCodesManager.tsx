'use client';

import { useRef, useState } from 'react';
import { z } from 'zod';
import { browserHttp } from '@/lib/api/client';
import { ApiError } from '@/lib/api';
import { Icon } from '@/components/ui/Icon';
import { useLocale } from '@/lib/i18n';
import styles from './recovery-codes-manager.module.css';

const codesSchema = z.object({
  recovery_codes: z.array(z.string().min(1)).min(1),
});

export function RecoveryCodesManager({ enrolled }: { enrolled: boolean }) {
  const { tx } = useLocale();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const pending = useRef(false);
  async function regenerate() {
    if (pending.current || !confirm || !enrolled) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await browserHttp.request({
        path: '/api/v1/users/me/mfa/recovery-codes',
        method: 'POST',
        response: 'json',
        parse: codesSchema.parse,
      });
      setCodes(result.recovery_codes);
      setConfirm(false);
      setSaved(false);
    } catch (failure) {
      setConfirm(false);
      setError(
        failure instanceof ApiError && failure.metadata.status === 409
          ? tx(
              'No se pueden regenerar los códigos con el estado actual de MFA. Verifica que esté activo.',
              'Codes cannot be regenerated with the current MFA state. Check that MFA is enabled.',
            )
          : tx(
              'No se pudieron recuperar los nuevos códigos. Si la conexión se interrumpió, la operación pudo completarse; vuelve a confirmar una regeneración para obtener un conjunto válido.',
              'Could not retrieve the new codes. If the connection was interrupted, the operation may have completed; confirm a new regeneration to obtain a valid set.',
            ),
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  function text() {
    return `${tx('Acciones UD — Códigos de recuperación MFA', 'Acciones UD — MFA recovery codes')}\n\n${codes?.join('\n') ?? ''}\n\n${tx('Cada código se puede usar una sola vez. Guarda este archivo en un lugar privado.', 'Each code can be used once. Store this file privately.')}\n`;
  }
  async function copy() {
    setError('');
    try {
      await navigator.clipboard.writeText(text());
      setMessage(tx('Códigos copiados.', 'Codes copied.'));
    } catch {
      setError(
        tx(
          'No se pudo copiar. Descarga el archivo o copia los códigos manualmente.',
          'Could not copy. Download the file or copy the codes manually.',
        ),
      );
    }
  }
  function download() {
    setError('');
    try {
      const url = URL.createObjectURL(
        new Blob([text()], { type: 'text/plain;charset=utf-8' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = 'acciones-ud-codigos-mfa.txt';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(
        tx(
          'Descarga iniciada. Verifica que hayas guardado el archivo.',
          'Download started. Check that you saved the file.',
        ),
      );
    } catch {
      setError(
        tx(
          'No se pudo descargar. Copia los códigos antes de salir.',
          'Could not download. Copy your codes before leaving.',
        ),
      );
    }
  }
  return (
    <section
      className={styles.card}
      aria-label={tx('Códigos de recuperación MFA', 'MFA recovery codes')}
    >
      <header className={styles.header}>
        <span className={styles.icon}>
          <Icon name="shield" size={20} />
        </span>
        <div>
          <h3>{tx('Códigos de recuperación MFA', 'MFA recovery codes')}</h3>
          <p>
            {tx(
              'Recupera el acceso si pierdes tu aplicación autenticadora. Cada código se usa una vez.',
              'Recover access if you lose your authenticator app. Each code can be used once.',
            )}
          </p>
        </div>
      </header>
      {!enrolled ? (
        <p>
          {tx(
            'Activa MFA antes de regenerar códigos.',
            'Enable MFA before regenerating codes.',
          )}
        </p>
      ) : codes ? (
        <>
          <p className={styles.warning}>
            {tx(
              'Los códigos anteriores ya no son válidos. Guarda estos nuevos antes de cerrar esta vista o recargar la página.',
              'Previous codes are no longer valid. Save these new codes before closing this view or reloading the page.',
            )}
          </p>
          <ul
            className={styles.codes}
            aria-label={tx(
              'Nuevos códigos de recuperación',
              'New recovery codes',
            )}
          >
            {codes.map((code, i) => (
              <li key={i}>
                <code>{code}</code>
              </li>
            ))}
          </ul>
          <div className={styles.actions}>
            <button type="button" onClick={() => void copy()}>
              {tx('Copiar códigos', 'Copy codes')}
            </button>
            <button type="button" onClick={download}>
              {tx('Descargar códigos (.txt)', 'Download codes (.txt)')}
            </button>
          </div>
          <label className={styles.saved}>
            <input
              type="checkbox"
              checked={saved}
              onChange={(e) => setSaved(e.target.checked)}
            />
            {tx(
              'Ya guardé mis códigos en un lugar seguro',
              'I saved my codes somewhere safe',
            )}
          </label>
          <button
            type="button"
            className={styles.primary}
            disabled={!saved}
            onClick={() => {
              setCodes(null);
              setSaved(false);
              setError('');
              setMessage(tx('Códigos ocultos.', 'Codes hidden.'));
            }}
          >
            {tx('Finalizar y ocultar códigos', 'Finish and hide codes')}
          </button>
        </>
      ) : confirm ? (
        <div className={styles.confirm}>
          <p className={styles.warning}>
            {tx(
              'Esta operación invalida todos tus códigos de recuperación anteriores. ¿Quieres generar nuevos códigos?',
              'This replaces all your previous recovery codes. Generate new codes?',
            )}
          </p>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primary}
              disabled={busy}
              onClick={() => void regenerate()}
            >
              {busy
                ? tx('Generando…', 'Generating…')
                : tx('Confirmar regeneración', 'Confirm regeneration')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirm(false)}
            >
              {tx('Cancelar', 'Cancel')}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setConfirm(true);
            setError('');
            setMessage('');
          }}
        >
          {tx('Regenerar códigos de recuperación', 'Regenerate recovery codes')}
        </button>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {message && (
        <p className={styles.success} role="status">
          {message}
        </p>
      )}
    </section>
  );
}
