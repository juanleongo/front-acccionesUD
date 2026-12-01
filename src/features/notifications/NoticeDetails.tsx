'use client';

import type { ReactNode } from 'react';
import {
  formatDecimalNumber,
  formatMarketDateTime,
  formatPercent,
  formatUsd,
} from '@/lib/formatters';
import { formatShareQuantity } from '@/lib/share-quantity';
import { useLocale } from '@/lib/i18n';
import { fieldLabels, valueLabels } from './notification-labels';
import styles from './notifications.module.css';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const enumFields = new Set([
  'event',
  'status',
  'cause',
  'direction',
  'side',
  'type',
  'comparator',
  'report_type',
]);
const nestedGroups = new Set([
  'before',
  'after',
  'period',
  'details',
  'realized_pnl',
]);

export function hasNoticeDetails(payload: Record<string, unknown>) {
  return Object.keys(payload).some((key) => Object.hasOwn(fieldLabels, key));
}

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
  'reference_commission',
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
  const currency =
    typeof payload.currency === 'string' ? payload.currency : 'USD';

  function visibleFields(record: Record<string, unknown>) {
    return Object.entries(record).filter(
      ([key, value]) =>
        Object.hasOwn(fieldLabels, key) &&
        (value != null || key === 'before') &&
        !(
          record.closed === true &&
          (key === 'open_time' || key === 'close_time')
        ),
    );
  }
  const fields = visibleFields(payload);
  const label = (key: string) => tx(...fieldLabels[key]!);

  function render(
    value: unknown,
    key: string,
    depth = 0,
    unitKey = key,
  ): ReactNode {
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
            <li key={index}>{render(item, key, depth + 1, unitKey)}</li>
          ))}
        </ul>
      ) : (
        tx('Sin registros', 'No records')
      );
    if (typeof value === 'object') {
      const children = visibleFields(value as Record<string, unknown>);
      return children.length ? (
        <dl className={styles.nestedDetails}>
          {children.map(([name, item]) => (
            <div key={name}>
              <dt>{label(name)}</dt>
              <dd>
                {render(
                  item,
                  name,
                  depth + 1,
                  monetaryFields.has(unitKey) ? unitKey : name,
                )}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        tx('No informado', 'Not provided')
      );
    }
    if (typeof value === 'boolean') {
      if (key === 'closed')
        return value ? tx('Cerrada', 'Closed') : tx('Abierta', 'Open');
      return value ? tx('Sí', 'Yes') : tx('No', 'No');
    }
    const numeric =
      typeof value === 'number' ||
      (typeof value === 'string' &&
        /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value));
    if (
      numeric &&
      Number.isFinite(Number(value)) &&
      !key.endsWith('_id') &&
      key !== 'id'
    ) {
      if (key === 'profitability')
        return formatPercent(Number(value) / 100, locale);
      if (monetaryFields.has(unitKey)) {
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
    if (typeof value === 'string') {
      if (
        (key === 'open_time' || key === 'close_time') &&
        /^\d{2}:\d{2}(?::\d{2})?$/.test(value)
      ) {
        const time = new Date(
          `2000-01-01T${value.length === 5 ? value + ':00' : value}Z`,
        );
        if (Number.isFinite(time.getTime()))
          return new Intl.DateTimeFormat(intl, {
            timeStyle: 'short',
            timeZone: 'UTC',
          }).format(time);
      }
      if (
        enumFields.has(key) ||
        (key === 'reason' && /^[a-z0-9]+(?:_[a-z0-9]+)+$/i.test(value))
      ) {
        const labels = Object.hasOwn(valueLabels, value.toLowerCase())
          ? valueLabels[value.toLowerCase()]
          : undefined;
        return labels
          ? tx(...labels)
          : tx('Sin detalle disponible', 'Details unavailable');
      }
    }
    return String(value);
  }

  return fields.length ? (
    <dl className={styles.details}>
      {fields.map(([key, value]) => (
        <div
          key={key}
          className={nestedGroups.has(key) ? styles.detailGroup : undefined}
        >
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
