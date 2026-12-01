'use client';

import { formatUsd } from '@/lib/formatters';
import { useLocale } from '@/lib/i18n';
import { formatShareQuantity } from '@/lib/share-quantity';
import { multiplyOrderValues, orderBasePrice } from '../order-estimate';
import type { OrderInput, Preview } from '../trading-api';
import styles from '../order-guidance.module.css';

export function OrderCostBreakdown({
  draft,
  estimate,
}: {
  draft: OrderInput;
  estimate: Preview;
}) {
  const { locale, tx } = useLocale();
  const quantity = formatShareQuantity(draft.qty, locale);
  const base = orderBasePrice(draft, estimate.reference_price);
  const gross = multiplyOrderValues(draft.qty, base);
  return (
    <>
      <div className={styles.quantityHighlight}>
        <span>
          {draft.side === 'buy'
            ? tx(
                'Cantidad estimada que comprarás',
                'Estimated shares you will buy',
              )
            : tx('Cantidad de acciones que venderás', 'Shares you will sell')}
        </span>
        <strong>
          {quantity}{' '}
          <small>
            {quantity === '1'
              ? tx('acción', 'share')
              : tx('acciones', 'shares')}{' '}
            · {draft.symbol}
          </small>
        </strong>
        <p>
          {Number(draft.qty) < 1
            ? tx(
                'Es una fracción de una acción, no una acción completa.',
                'This is a fraction of one share, not a whole share.',
              )
            : tx(
                'La cantidad corresponde a la orden que estás revisando.',
                'This is the quantity in the order you are reviewing.',
              )}
        </p>
      </div>
      <dl className={styles.breakdown}>
        <div>
          <dt>
            {tx('Precio usado por acción', 'Calculation price per share')}
          </dt>
          <dd>
            {formatUsd(base, { withCode: true, maximumFractionDigits: 4 })}
          </dd>
        </div>
        <div>
          <dt>
            {quantity} × {tx('precio por acción', 'price per share')}
          </dt>
          <dd>{gross == null ? '—' : formatUsd(gross, { withCode: true })}</dd>
        </div>
        <div>
          <dt>{tx('Comisión estimada', 'Estimated commission')}</dt>
          <dd>
            {formatUsd(estimate.reference_commission, { withCode: true })}
          </dd>
        </div>
        <div className={styles.total}>
          <dt>
            {draft.side === 'buy'
              ? tx('Total de compra estimado', 'Estimated buy total')
              : tx(
                  'Venta estimada antes de comisión',
                  'Estimated sale before commission',
                )}
          </dt>
          <dd>{formatUsd(estimate.estimated_amount, { withCode: true })}</dd>
        </div>
      </dl>
      <p className={styles.hint}>
        {draft.side === 'buy'
          ? tx(
              'El total ya incluye la comisión estimada.',
              'The total already includes the estimated commission.',
            )
          : tx(
              'La comisión se muestra por separado; aún no se ha descontado del importe de venta.',
              'Commission is shown separately and has not been deducted from the sale amount.',
            )}
      </p>
    </>
  );
}
