'use client';

import { LoadingState } from '@/components/ui/LoadingState';
import { formatMarketDateTime } from '@/lib/formatters';
import { useLocale } from '@/lib/i18n';
import {
  availableShareQuantity,
  formatShareQuantity,
} from '@/lib/share-quantity';
import styles from '../trading.module.css';

export interface PositionRow {
  symbol: string;
  qty: string;
  reserved_qty: string;
  price: string;
}

export function PositionsCard({
  positions,
  positionsAsOf,
  isPending,
  isError,
}: {
  positions: PositionRow[];
  positionsAsOf: string | undefined;
  isPending: boolean;
  isError: boolean;
}) {
  const { locale, tx } = useLocale();
  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <div>
          <h2 className={styles.cardTitle}>
            {tx('Tus posiciones', 'Your positions')}
          </h2>
          <p className={styles.cardSubtitle}>
            {tx(
              'Las acciones que ya compraste y se ejecutaron. «Cantidad» es el total; «Reservada» está comprometida en órdenes abiertas y «Disponible» es lo que puedes vender.',
              'Shares you already own after execution. Quantity is your total; Reserved is committed to open orders, and Available is what you can sell.',
            )}
          </p>
        </div>
        {positionsAsOf && (
          <span className={styles.badgeTimestamp}>
            {tx('Actualizado:', 'Updated:')}{' '}
            {formatMarketDateTime(positionsAsOf, locale)}
          </span>
        )}
      </div>

      {isPending && (
        <LoadingState
          mode="compact"
          label={tx('Cargando posiciones…', 'Loading positions…')}
        />
      )}

      {isError && (
        <p role="alert" className={styles.alertError}>
          {tx(
            'No se pudieron consultar las posiciones.',
            'Could not load positions.',
          )}
        </p>
      )}

      {!isPending && !isError && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{tx('Instrumento', 'Symbol')}</th>
                <th>{tx('Cantidad', 'Qty')}</th>
                <th>{tx('Reservada', 'Reserved')}</th>
                <th>{tx('Disponible', 'Available')}</th>
              </tr>
            </thead>
            <tbody>
              {positions.map((position) => {
                const available = availableShareQuantity(
                  position.qty,
                  position.reserved_qty,
                );
                return (
                  <tr key={position.symbol}>
                    <td data-label={tx('Instrumento', 'Symbol')}>
                      <strong>{position.symbol}</strong>
                    </td>
                    <td
                      className={styles.tabularNum}
                      data-label={tx('Cantidad', 'Qty')}
                    >
                      {formatShareQuantity(position.qty, locale)}
                    </td>
                    <td
                      className={styles.tabularNum}
                      data-label={tx('Reservada', 'Reserved')}
                    >
                      {formatShareQuantity(position.reserved_qty, locale)}
                    </td>
                    <td
                      className={styles.tabularNum}
                      data-label={tx('Disponible', 'Available')}
                    >
                      <strong>{formatShareQuantity(available, locale)}</strong>
                    </td>
                  </tr>
                );
              })}
              {positions.length === 0 && (
                <tr>
                  <td colSpan={4} className={styles.emptyCell}>
                    {tx(
                      'Todavía no tienes acciones compradas. Aparecerán aquí cuando se ejecute una compra.',
                      'You do not have any positions yet.',
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
