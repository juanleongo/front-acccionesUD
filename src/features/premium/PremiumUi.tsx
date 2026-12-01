'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useLocale } from '@/lib/i18n';
import styles from './premium.module.css';

export function PremiumBadge({ status }: { status: string }) {
  const { tx } = useLocale();
  const labels: Record<string, string> = {
    active: tx('Activa', 'Active'),
    trialing: tx('En prueba', 'Trialing'),
    past_due: tx('Pago pendiente', 'Past due'),
    pending_checkout: tx('Pago por completar', 'Checkout pending'),
    canceled: tx('Cancelada', 'Canceled'),
    unpaid: tx('Sin pagar', 'Unpaid'),
    incomplete: tx('Incompleta', 'Incomplete'),
    incomplete_expired: tx('Expirada', 'Expired'),
    inactive: tx('Pausada', 'Paused'),
    triggered: tx('Objetivo alcanzado', 'Target reached'),
    paid: tx('Pagado', 'Paid'),
    failed: tx('No completado', 'Failed'),
    premium: tx('Premium activo', 'Premium active'),
    standard: tx('Cuenta estándar', 'Standard account'),
  };
  const tone = ['active', 'trialing', 'paid', 'premium'].includes(status)
    ? 'success'
    : ['failed', 'unpaid'].includes(status)
      ? 'error'
      : ['past_due', 'pending_checkout', 'triggered', 'incomplete'].includes(
            status,
          )
        ? 'warning'
        : 'neutral';
  return (
    <span className={styles.badge} data-tone={tone}>
      {labels[status] ?? tx('Estado por confirmar', 'Status to be confirmed')}
    </span>
  );
}

export function PremiumMoney({
  amount,
  currency = 'USD',
  maximumFractionDigits = 2,
}: {
  amount: string;
  currency?: string;
  maximumFractionDigits?: number;
}) {
  const { intl } = useLocale();
  return (
    <span className={styles.money}>
      {new Intl.NumberFormat(intl, {
        style: 'currency',
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits,
      }).format(Number(amount))}
      <small> {currency}</small>
    </span>
  );
}

export function PremiumEmpty({
  title,
  detail,
  icon = 'star',
}: {
  title: string;
  detail: string;
  icon?: IconName;
}) {
  return (
    <div className={styles.empty}>
      <span className={styles.iconTile}>
        <Icon name={icon} size={26} />
      </span>
      <h4>{title}</h4>
      <p>{detail}</p>
    </div>
  );
}

export function PremiumDialog({
  title,
  hint,
  busy = false,
  onClose,
  children,
}: {
  title: string;
  hint: string;
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { tx } = useLocale();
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
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={`${titleId}-hint`}
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header className={styles.heading}>
        <span className={styles.iconTile}>
          <Icon name="shield" />
        </span>
        <div className={styles.headingText}>
          <span className={styles.eyebrow}>
            {tx('TU CUENTA · ACCIONES UD', 'YOUR ACCOUNT · ACCIONES UD')}
          </span>
          <h3 id={titleId} className={styles.title}>
            {title}
          </h3>
        </div>
        <button
          type="button"
          className={styles.iconButton}
          aria-label={tx('Cerrar', 'Close')}
          disabled={busy}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </header>
      <p className={styles.note} id={`${titleId}-hint`}>
        {hint}
      </p>
      {children}
    </dialog>
  );
}
