'use client';

import { useLocale } from '@/lib/i18n';
import {
  formatMarketDateTime,
  formatShareQuantity,
  formatUsd,
} from '@/lib/formatters';
import type {
  InvestorReportContent,
  ReportAmounts,
} from '../broker-reports-api';
import styles from '../brokers.module.css';
import ui from '../brokers-details.module.css';

const usd = (amount: string) => formatUsd(amount, { withCode: true });

export function ReportMetrics({
  amounts,
  attributed,
}: {
  amounts: ReportAmounts;
  attributed?: string;
}) {
  const { tx } = useLocale();
  const metrics = [
    [tx('Valor de mercado', 'Market value'), usd(amounts.market_value)],
    [tx('Costo base', 'Cost basis'), usd(amounts.cost_basis)],
    [tx('Volumen negociado', 'Trading volume'), usd(amounts.volume)],
    [
      tx('Resultado realizado bruto', 'Gross realized P&L'),
      usd(amounts.realized_pnl.gross),
    ],
    [
      tx('Resultado realizado neto', 'Net realized P&L'),
      usd(amounts.realized_pnl.net),
    ],
    [
      tx('Resultado no realizado', 'Unrealized P&L'),
      usd(amounts.unrealized_pnl),
    ],
    [tx('Comisiones pagadas', 'Commissions paid'), usd(amounts.commissions)],
    [
      tx('Rentabilidad', 'Return'),
      amounts.profitability === null ? '—' : amounts.profitability + '%',
    ],
  ];
  if (attributed !== undefined)
    metrics.push([
      tx('Comisiones atribuidas', 'Attributed commissions'),
      usd(attributed),
    ]);
  return (
    <dl className={styles.reportMetrics}>
      {metrics.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ClientReportContent({
  content,
  attributed,
}: {
  content: InvestorReportContent;
  attributed?: string;
}) {
  const { tx, locale } = useLocale();
  const positions = tx('Posiciones', 'Positions');
  const executions = tx('Ejecuciones del período', 'Executions in period');
  const symbol = tx('Instrumento', 'Instrument');
  const quantity = tx('Cantidad', 'Quantity');
  const value = tx('Valor de mercado', 'Market value');
  const pnl = tx('Resultado no realizado', 'Unrealized P&L');
  const side = tx('Operación', 'Side');
  const price = tx('Precio', 'Price');
  const commission = tx('Comisión', 'Commission');
  const date = tx('Fecha', 'Date');
  return (
    <>
      <p className={styles.fieldHint}>
        {tx('Posiciones al momento del reporte', 'Positions as of')}{' '}
        {formatMarketDateTime(content.positions_as_of, locale)}
      </p>
      <ReportMetrics
        amounts={content}
        {...(attributed === undefined ? {} : { attributed })}
      />
      <h4 className={ui.sectionTitle}>{positions}</h4>
      {content.positions.length ? (
        <div
          className={ui.tableWrap}
          role="region"
          tabIndex={0}
          aria-label={positions}
        >
          <table className={ui.table}>
            <thead>
              <tr>
                <th>{symbol}</th>
                <th>{quantity}</th>
                <th>{value}</th>
                <th>{pnl}</th>
              </tr>
            </thead>
            <tbody>
              {content.positions.map((p) => (
                <tr key={p.symbol}>
                  <td data-label={symbol}>{p.symbol}</td>
                  <td data-label={quantity}>{formatShareQuantity(p.qty)}</td>
                  <td data-label={value}>{usd(p.market_value)}</td>
                  <td data-label={pnl}>{usd(p.unrealized_pnl)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={styles.fieldHint}>
          {tx('Sin posiciones en el reporte.', 'No positions in this report.')}
        </p>
      )}
      <h4 className={ui.sectionTitle}>{executions}</h4>
      {content.executions.length ? (
        <div
          className={ui.tableWrap}
          role="region"
          tabIndex={0}
          aria-label={executions}
        >
          <table className={ui.table}>
            <thead>
              <tr>
                <th>{date}</th>
                <th>{symbol}</th>
                <th>{side}</th>
                <th>{quantity}</th>
                <th>{price}</th>
                <th>{commission}</th>
              </tr>
            </thead>
            <tbody>
              {content.executions.map((e) => (
                <tr key={e.execution_id}>
                  <td data-label={date}>
                    {formatMarketDateTime(e.executed_at, locale)}
                  </td>
                  <td data-label={symbol}>{e.symbol}</td>
                  <td data-label={side}>
                    {e.side === 'buy'
                      ? tx('Compra', 'Buy')
                      : tx('Venta', 'Sell')}
                  </td>
                  <td data-label={quantity}>{formatShareQuantity(e.qty)}</td>
                  <td data-label={price}>{usd(e.price)}</td>
                  <td data-label={commission}>{usd(e.commission)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={styles.fieldHint}>
          {tx(
            'Sin ejecuciones en el período.',
            'No executions in this period.',
          )}
        </p>
      )}
    </>
  );
}
