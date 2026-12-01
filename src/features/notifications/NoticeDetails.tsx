'use client';

import type { ReactNode } from 'react';
import {
  formatDecimalNumber,
  formatMarketDateTime,
  formatUsd,
} from '@/lib/formatters';
import { formatShareQuantity } from '@/lib/share-quantity';
import { useLocale } from '@/lib/i18n';
import { fieldLabels, valueLabels } from './notification-labels';
import styles from './notifications.module.css';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const monetaryFields = new Set([
  'amount',
  'observed_price',
  'threshold',
  'price',
  'limit_price',
  'filled_avg_price',
  'commissions',
  'commission',
  'realized_pnl',
  'unrealized_pnl',
  'balance',
  'total',
  'subtotal',
]);

/** Preserve the names and units of nested values instead of flattening objects. */
export function NoticeDetails({
  payload,
}: {
  payload: Record<string, unknown>;
}) {
  const { locale, intl, tx } = useLocale();
  const fields = Object.entries(payload).filter(
    ([key]) => !['title', 'body', 'message'].includes(key),
  );
  const label = (key: string) =>
    fieldLabels[key] ? tx(...fieldLabels[key]) : key.replaceAll('_', ' ');
  const currency =
    typeof payload.currency === 'string' ? payload.currency : 'USD';

  function render(value: unknown, key: string, depth = 0): ReactNode {
    if (value == null) return tx('No informado', 'Not provided');
    if (
      /(^|_)(qty|quantity)$/.test(key) &&
      (typeof value === 'string' || typeof value === 'number')
    )
      return formatShareQuantity(value, locale);
    if (depth > 6) return tx('Detalle no disponible', 'Detail unavailable');
    if (Array.isArray(value))
      return value.length ? (
        <ul className={styles.detailList}>
          {value.map((item, index) => (
            <li key={index}>{render(item, key, depth + 1)}</li>
          ))}
        </ul>
      ) : (
        tx('Sin registros', 'No records')
      );
    if (typeof value === 'object')
      return (
        <dl className={styles.details}>
          {Object.entries(value).map(([name, item]) => (
            <div key={name}>
              <dt>{label(name)}</dt>
              <dd>{render(item, name, depth + 1)}</dd>
            </div>
          ))}
        </dl>
      );
    if (typeof value === 'boolean')
      return value ? tx('Sí', 'Yes') : tx('No', 'No');
    const numeric =
      typeof value === 'number' ||
      (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value));
    if (numeric && !key.endsWith('_id') && key !== 'id') {
      if (monetaryFields.has(key)) {
        if (currency === 'USD')
          return formatUsd(value as number | string, {
            withCode: true,
            maximumFractionDigits: key.includes('price') ? 4 : 2,
          });
        if (/^[A-Z]{3}$/.test(currency))
          return new Intl.NumberFormat(intl, {
            style: 'currency',
            currency,
          }).format(Number(value));
      }
      return formatDecimalNumber(value as number | string, locale);
    }
    if (
      typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value) &&
      !Number.isNaN(Date.parse(value))
    )
      return formatMarketDateTime(
        value.length === 10 ? `${value}T12:00:00Z` : value,
        locale,
        { timeZone: 'America/Bogota', includeTime: value.length > 10 },
      );
    if (typeof value === 'string' && UUID_PATTERN.test(value)) {
      return (
        <code className={styles.refCode} title={value}>
          #{value.slice(0, 8).toUpperCase()}
        </code>
      );
    }
    return typeof value === 'string' && valueLabels[value]
      ? tx(...valueLabels[value])
      : String(value);
  }

  return fields.length ? (
    <dl className={styles.details}>
      {fields.map(([key, value]) => (
        <div key={key}>
          <dt>{label(key)}</dt>
          <dd>{render(value, key)}</dd>
        </div>
      ))}
    </dl>
  ) : (
    <p className={styles.muted}>
      {tx(
        'Este aviso no incluye información adicional.',
        'This notice has no additional information.',
      )}
    </p>
  );
}
