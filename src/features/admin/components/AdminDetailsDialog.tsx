'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/components/ui/Icon';
import { useLocale } from '@/lib/i18n';
import {
  adminDetailLabel,
  collectAdminDetails,
  formatAdminDetail,
} from './admin-detail-format';
import styles from './admin-details.module.css';

export interface AdminDetailsProps {
  title: string;
  dialogTitle?: string | undefined;
  value?: Record<string, unknown>;
  children?: ReactNode;
  description?: string | undefined;
  unit?: string | undefined;
  context?: Record<string, unknown> | undefined;
}

function AdminDetailsDialog({
  title,
  dialogTitle,
  value,
  children,
  description,
  unit,
  context,
  onClose,
  returnFocusTo,
}: AdminDetailsProps & {
  onClose: () => void;
  returnFocusTo: RefObject<HTMLButtonElement | null>;
}) {
  const { locale, tx } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const details = collectAdminDetails(value ?? {});
  const contextRows = collectAdminDetails(context ?? {}, false).rows;
  const fieldPath = (path: string[]) =>
    path
      .map((key) =>
        /^\d+$/.test(key)
          ? tx(`Elemento ${key}`, `Item ${key}`)
          : adminDetailLabel(key, locale),
      )
      .join(' › ');
  useEffect(() => {
    const node = dialog.current;
    const previous = returnFocusTo.current ?? document.activeElement;
    if (typeof node?.showModal === 'function') node.showModal();
    else node?.setAttribute('open', '');
    return () => {
      if (typeof node?.close === 'function') node.close();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, [returnFocusTo]);
  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-modal="true"
      aria-describedby={description ? `${titleId}-description` : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className={styles.header}>
        <span className={styles.icon}>
          <Icon name="file" size={24} />
        </span>
        <div className={styles.heading}>
          <span className={styles.eyebrow}>
            {tx('Información del registro', 'Record information')}
          </span>
          <h2 id={titleId}>{dialogTitle ?? title}</h2>
        </div>
        {unit && <span className={styles.badge}>{unit}</span>}
        <button
          type="button"
          className={styles.closeIcon}
          aria-label={tx('Cerrar detalle', 'Close details')}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </header>
      <div className={styles.body}>
        {description && (
          <p className={styles.description} id={`${titleId}-description`}>
            {description}
          </p>
        )}
        {contextRows.length > 0 && (
          <dl
            className={styles.context}
            aria-label={tx('Contexto del evento', 'Event context')}
          >
            {contextRows.map((field, index) => (
              <div key={index}>
                <dt>{fieldPath(field.path)}</dt>
                <dd>
                  {formatAdminDetail(
                    field.value,
                    field.path,
                    locale,
                    field.path.length === 1 && field.path[0] === 'value'
                      ? unit
                      : undefined,
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {details.channels.map((group, index) => (
          <section
            className={styles.group}
            key={`channels-${index}`}
            aria-label={fieldPath(group.path)}
          >
            <h3 className={styles.groupTitle}>{fieldPath(group.path)}</h3>
            <div className={styles.badges}>
              {group.channels.map((channel, channelIndex) => (
                <span
                  className={styles.badge}
                  key={`${channel}-${channelIndex}`}
                >
                  {adminDetailLabel(channel, locale)}
                </span>
              ))}
            </div>
          </section>
        ))}
        {details.deliveries.map((group, index) => (
          <section className={styles.group} key={`delivery-${index}`}>
            <h3 className={styles.groupTitle}>{fieldPath(group.path)}</h3>
            <div
              className={styles.tableScroll}
              tabIndex={0}
              role="region"
              aria-label={tx(
                'Tabla de entregas por canal',
                'Delivery table by channel',
              )}
            >
              <table
                className={styles.deliveryTable}
                aria-label={fieldPath(group.path)}
              >
                <thead>
                  <tr>
                    <th scope="col">{tx('Canal', 'Channel')}</th>
                    <th scope="col">{tx('Enviados', 'Sent')}</th>
                    <th scope="col">{tx('Fallidos', 'Failed')}</th>
                    <th scope="col">{tx('Pendientes', 'Pending')}</th>
                  </tr>
                </thead>
                <tbody>
                  {group.channels.map((delivery) => (
                    <tr key={delivery.channel}>
                      <th scope="row">
                        {adminDetailLabel(delivery.channel, locale)}
                      </th>
                      {(['sent', 'failed', 'pending'] as const).map((field) => (
                        <td
                          key={field}
                          data-tone={
                            field === 'failed' && Number(delivery[field]) > 0
                              ? 'warning'
                              : 'neutral'
                          }
                        >
                          {formatAdminDetail(
                            delivery[field],
                            [...group.path, delivery.channel, field],
                            locale,
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
        {details.rows.length > 0 && (
          <section className={styles.group}>
            <h3 className={styles.groupTitle}>
              {tx('Detalle de los datos', 'Data details')}
            </h3>
            <div className={styles.tableScroll}>
              <table
                className={styles.fieldsTable}
                aria-label={tx(
                  'Campos y valores del registro',
                  'Record fields and values',
                )}
              >
                <thead>
                  <tr>
                    <th scope="col">{tx('Campo', 'Field')}</th>
                    <th scope="col">{tx('Valor', 'Value')}</th>
                  </tr>
                </thead>
                <tbody>
                  {details.rows.map((row, index) => (
                    <tr key={index}>
                      <th scope="row">{fieldPath(row.path)}</th>
                      <td>
                        {formatAdminDetail(row.value, row.path, locale, unit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        {value && !Object.keys(value).length && (
          <p className={styles.empty}>
            {tx(
              'El servidor no proporciona categorías adicionales para este indicador.',
              'The server does not provide additional categories for this indicator.',
            )}
          </p>
        )}
        {children}
      </div>
      <footer className={styles.footer}>
        <button type="button" className={styles.closeButton} onClick={onClose}>
          {tx('Cerrar', 'Close')}
        </button>
      </footer>
    </dialog>
  );
}

/** A compact trigger never adds detail content or height to the surrounding table row. */
export function AdminDetailsButton(props: AdminDetailsProps) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={styles.trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Icon name="file" size={16} />
        {props.title}
        <Icon name="arrow" size={15} />
      </button>
      {open &&
        createPortal(
          <AdminDetailsDialog
            {...props}
            returnFocusTo={trigger}
            onClose={() => setOpen(false)}
          />,
          document.body,
        )}
    </>
  );
}
