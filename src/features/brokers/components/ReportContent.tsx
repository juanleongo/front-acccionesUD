'use client';

import { useLocale } from '@/lib/i18n';
import {
  formatMarketDateTime,
  formatPercent,
  formatUsd,
} from '@/lib/formatters';
import { formatShareQuantity } from '@/lib/share-quantity';
import { AssetLogo } from '@/components/market/AssetLogo';
import { Icon } from '@/components/ui/Icon';
import type {
  InvestorReportContent,
  ReportAmounts,
} from '../broker-reports-api';
import styles from '../brokers.module.css';
import ui from '../brokers-details.module.css';

const usd = (amount: string) => formatUsd(amount, { withCode: true });

export function ReportPeriod({ from, to }: { from: string; to: string }) {
  const { locale } = useLocale();
  const format = (date: string) =>
    formatMarketDateTime(`${date}T12:00:00Z`, locale, {
      includeTime: false,
      timeZone: 'UTC',
    });
  return (
    <>
      <time dateTime={from}>{format(from)}</time>
      <span aria-hidden="true"> – </span>
      <time dateTime={to}>{format(to)}</time>
    </>
  );
}

export function ReportMetrics({
  amounts,
  attributed,
}: {
  amounts: ReportAmounts;
  attributed?: string;
}) {
  const { tx, locale } = useLocale();
  const portfolio = [
    [tx('Valor de mercado', 'Market value'), usd(amounts.market_value)],
    [tx('Costo base', 'Cost basis'), usd(amounts.cost_basis)],
    [
      tx('Resultado no realizado', 'Unrealized P&L'),
      usd(amounts.unrealized_pnl),
    ],
  ];
  const period = [
    [tx('Volumen negociado', 'Trading volume'), usd(amounts.volume)],
    [
      tx('Resultado realizado bruto', 'Gross realized P&L'),
      usd(amounts.realized_pnl.gross),
    ],
    [
      tx('Resultado realizado neto', 'Net realized P&L'),
      usd(amounts.realized_pnl.net),
    ],
    [tx('Comisiones pagadas', 'Commissions paid'), usd(amounts.commissions)],
  ];
  if (attributed !== undefined)
    period.push([
      tx('Comisiones atribuidas', 'Attributed commissions'),
      usd(attributed),
    ]);
  const profitability =
    amounts.profitability === null
      ? '—'
      : formatPercent(Number(amounts.profitability) / 100, locale);
  return (
    <div className={styles.reportMetricGroups}>
      <div className={styles.reportReturn}>
        <span>{tx('Rentabilidad del reporte', 'Report return')}</span>
        <strong>{profitability}</strong>
      </div>
      {[
        {
          title: tx('Valoración al corte', 'Valuation snapshot'),
          metrics: portfolio,
        },
        {
          title: tx('Actividad del período', 'Activity in period'),
          metrics: period,
        },
      ].map(({ title, metrics }) => (
        <div key={title}>
          <p className={styles.reportGroupTitle}>{title}</p>
          <dl className={styles.reportMetrics}>
            {metrics.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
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
      <p className={styles.reportStamp}>
        <Icon name="calendar" size={16} />
        <span>
          {tx('Corte de las posiciones', 'Positions as of')}{' '}
          <time dateTime={content.positions_as_of}>
            {formatMarketDateTime(content.positions_as_of, locale)}
          </time>
        </span>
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
                  <td data-label={symbol}>
                    <span className={styles.reportInstrument}>
                      <AssetLogo symbol={p.symbol} size="sm" />
                      <strong>{p.symbol}</strong>
                    </span>
                  </td>
                  <td data-label={quantity}>
                    {formatShareQuantity(p.qty, locale)}
                  </td>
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
                  <td data-label={symbol}>
                    <span className={styles.reportInstrument}>
                      <AssetLogo symbol={e.symbol} size="sm" />
                      <strong>{e.symbol}</strong>
                    </span>
                  </td>
                  <td data-label={side}>
                    <span
                      className={
                        e.side === 'buy' ? styles.reportBuy : styles.reportSell
                      }
                    >
                      {e.side === 'buy'
                        ? tx('Compra', 'Buy')
                        : tx('Venta', 'Sell')}
                    </span>
                  </td>
                  <td data-label={quantity}>
                    {formatShareQuantity(e.qty, locale)}
                  </td>
                  <td data-label={price}>
                    {formatUsd(e.price, {
                      withCode: true,
                      maximumFractionDigits: 4,
                    })}
                  </td>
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
