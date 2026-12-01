'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { Icon } from '@/components/ui/Icon';
import { DatePicker } from '@/components/ui/DatePicker';
import { LoadingState } from '@/components/ui/LoadingState';
import { formatMarketDateTime } from '@/lib/formatters';
import { useLocale } from '@/lib/i18n';
import {
  createBrokerReport,
  getBrokerReport,
  listBrokerReports,
} from '../broker-reports-api';
import type { BrokerClientItem } from '../brokers-types';
import { Pager } from './HistoryFilters';
import {
  ClientReportContent,
  ReportMetrics,
  ReportPeriod,
} from './ReportContent';
import ui from '../brokers-details.module.css';
import styles from '../brokers.module.css';

const dayMs = 86400000;

export function BrokerReports({
  userId,
  clients,
}: {
  userId: string;
  clients: BrokerClientItem[];
}) {
  const { tx, locale } = useLocale();
  const client = useQueryClient();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [formError, setFormError] = useState('');
  const [cursors, setCursors] = useState(['']);
  const [selected, setSelected] = useState('');
  const submission = useRef(false);
  const detailPanel = useRef<HTMLElement>(null);
  const reportTrigger = useRef<HTMLElement | null>(null);
  const listKey = ['brokers', userId, 'report-history'];
  const detailKey = ['brokers', userId, 'report-detail'];
  const mutationKey = ['brokers', userId, 'generate-report'];
  const generating = useIsMutating({ mutationKey }) > 0;
  const page = useQuery({
    queryKey: [...listKey, cursors.at(-1)],
    queryFn: ({ signal }) => listBrokerReports(cursors.at(-1) ?? '', signal),
  });
  const detail = useQuery({
    queryKey: [...detailKey, selected],
    queryFn: ({ signal }) => getBrokerReport(selected, signal),
    enabled: Boolean(selected),
    staleTime: Infinity,
  });
  const generate = useMutation({
    mutationKey,
    mutationFn: (period: { from: string; to: string }) =>
      createBrokerReport(period.from, period.to),
    retry: false,
    onSuccess: (report) => {
      client.setQueryData([...detailKey, report.id], report);
      setSelected(report.id);
      setCursors(['']);
      return client.invalidateQueries({ queryKey: listKey });
    },
    onSettled: () => {
      submission.current = false;
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submission.current || client.isMutating({ mutationKey })) return;
    generate.reset();
    if (
      !from ||
      !to ||
      from > to ||
      Date.parse(to) - Date.parse(from) >= 366 * dayMs
    ) {
      setFormError(
        tx(
          'Selecciona un período válido de hasta 366 días.',
          'Select a valid period of up to 366 days.',
        ),
      );
      return;
    }
    setFormError('');
    submission.current = true;
    reportTrigger.current = document.activeElement as HTMLElement | null;
    generate.mutate({ from, to });
  }

  const next = page.data?.next_cursor;
  const report = detail.data;
  const openedId = report?.id;
  useEffect(() => {
    if (!openedId) return;
    detailPanel.current?.focus({ preventScroll: true });
    detailPanel.current?.scrollIntoView?.({ block: 'start' });
  }, [openedId]);
  return (
    <section
      className={styles.card}
      aria-label={tx('Reportes del comisionista', 'Broker reports')}
    >
      <header className={styles.reportHeader}>
        <span className={styles.reportIcon}>
          <Icon name="file" size={23} />
        </span>
        <div>
          <h3 className={styles.cardTitle}>
            {tx('Reportes del comisionista', 'Broker reports')}
          </h3>
          <p className={styles.cardDesc}>
            {tx(
              'Genera un reporte consolidado para los clientes vinculados a tu cartera.',
              'Generate a consolidated report for the clients linked to your portfolio.',
            )}
          </p>
        </div>
      </header>
      <section
        className={styles.reportBlock}
        aria-labelledby="broker-report-create"
      >
        <h4 className={ui.sectionTitle} id="broker-report-create">
          {tx('Generar por período', 'Generate by period')}
        </h4>
        <p className={styles.reportHelp}>
          {tx(
            'El rango filtra las ejecuciones y admite hasta 366 días. Las posiciones se valoran con el corte disponible al generar el reporte.',
            'The range filters executions and can span up to 366 days. Positions use the latest snapshot available when the report is generated.',
          )}
        </p>
        <form className={styles.reportForm} noValidate onSubmit={submit}>
          <div className={styles.fieldGroup}>
            <label htmlFor="broker-report-from" className={styles.fieldLabel}>
              {tx('Desde', 'From')}
            </label>
            <DatePicker
              id="broker-report-from"
              label={tx('Desde', 'From')}
              value={from}
              onChange={(value) => {
                setFrom(value);
                setFormError('');
              }}
            />
          </div>
          <div className={styles.fieldGroup}>
            <label htmlFor="broker-report-to" className={styles.fieldLabel}>
              {tx('Hasta', 'To')}
            </label>
            <DatePicker
              id="broker-report-to"
              label={tx('Hasta', 'To')}
              value={to}
              onChange={(value) => {
                setTo(value);
                setFormError('');
              }}
            />
          </div>
          <button
            type="submit"
            className={styles.primaryBtn}
            disabled={generating}
          >
            <Icon name="file" size={17} />
            {generating
              ? tx('Generando…', 'Generating…')
              : tx('Generar reporte', 'Generate report')}
          </button>
        </form>
        {formError && (
          <p className={styles.formError} role="alert">
            {formError}
          </p>
        )}
        {generate.isError && (
          <p className={styles.formError} role="alert">
            {tx(
              'No se pudo confirmar la generación del reporte. Actualiza el historial antes de reintentar.',
              'Report generation could not be confirmed. Refresh the history before trying again.',
            )}{' '}
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => {
                setCursors(['']);
                void client.invalidateQueries({ queryKey: listKey });
              }}
            >
              {tx('Actualizar historial', 'Refresh history')}
            </button>
          </p>
        )}
        {generate.isSuccess && (
          <p className={styles.fieldHint} role="status">
            {tx('Reporte guardado.', 'Report saved.')}
          </p>
        )}
      </section>
      <section
        className={styles.reportBlock}
        aria-labelledby="broker-report-history"
      >
        <h4 className={ui.sectionTitle} id="broker-report-history">
          {tx('Historial de reportes', 'Report history')}
        </h4>
        {page.isPending && (
          <LoadingState
            mode="compact"
            label={tx('Consultando reportes…', 'Loading reports…')}
          />
        )}
        {page.isError && (
          <p className={styles.formError} role="alert">
            {tx(
              'No se pudo cargar el historial.',
              'Could not load the history.',
            )}{' '}
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => void page.refetch()}
            >
              {tx('Reintentar', 'Retry')}
            </button>
          </p>
        )}
        {page.data?.items.length === 0 && (
          <p className={styles.fieldHint}>
            {tx(
              'Aún no hay reportes en esta página.',
              'There are no reports on this page.',
            )}
          </p>
        )}
        {page.data?.items.map((item) => (
          <div
            className={styles.reportHistoryRow}
            data-selected={selected === item.id}
            key={item.id}
          >
            <span className={styles.reportIcon}>
              <Icon name="calendar" size={17} />
            </span>
            <div className={styles.reportHistoryPeriod}>
              <strong>
                <ReportPeriod {...item.period} />
              </strong>
              <time dateTime={item.generated_at}>
                {tx('Generado', 'Generated')}{' '}
                {formatMarketDateTime(item.generated_at, locale)}
              </time>
            </div>
            <button
              type="button"
              className={styles.secondaryBtn}
              aria-pressed={selected === item.id}
              onClick={(event) => {
                reportTrigger.current = event.currentTarget;
                if (selected === item.id && detailPanel.current) {
                  detailPanel.current.focus();
                } else setSelected(item.id);
              }}
            >
              {tx('Ver detalle', 'View details')}
            </button>
          </div>
        ))}
        {(next || cursors.length > 1) && (
          <Pager
            index={cursors.length - 1}
            hasNext={Boolean(next)}
            onPrevious={() => setCursors(cursors.slice(0, -1))}
            onNext={() => {
              if (next) setCursors([...cursors, next]);
            }}
          />
        )}
      </section>
      {selected && detail.isPending && (
        <LoadingState
          mode="compact"
          label={tx('Abriendo reporte…', 'Opening report…')}
        />
      )}
      {detail.isError && (
        <p className={styles.formError} role="alert">
          {tx('No se pudo abrir el reporte.', 'Could not open the report.')}{' '}
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => void detail.refetch()}
          >
            {tx('Reintentar', 'Retry')}
          </button>
        </p>
      )}
      {report && (
        <section
          className={styles.reportDetail}
          aria-labelledby="broker-report-detail"
          ref={detailPanel}
          tabIndex={-1}
        >
          <div className={styles.reportDetailHeader}>
            <div>
              <h4 className={ui.sectionTitle} id="broker-report-detail">
                {tx('Resumen del período', 'Period summary')}
              </h4>
              <p className={styles.reportHelp}>
                {tx('Ejecuciones', 'Executions')}{' '}
                <strong>
                  <ReportPeriod {...report.period} />
                </strong>
              </p>
              <p className={styles.reportStamp}>
                {tx('Generado', 'Generated')}{' '}
                <time dateTime={report.generated_at}>
                  {formatMarketDateTime(report.generated_at, locale)}
                </time>
              </p>
            </div>
            <div className={styles.reportDetailActions}>
              <span className={ui.badge}>
                {report.content.totals.client_count === 1
                  ? tx('1 cliente incluido', '1 client included')
                  : tx(
                      `${report.content.totals.client_count} clientes incluidos`,
                      `${report.content.totals.client_count} clients included`,
                    )}
              </span>
              <button
                className={styles.secondaryBtn}
                type="button"
                onClick={() => {
                  setSelected('');
                  reportTrigger.current?.focus();
                }}
              >
                {tx('Cerrar detalle', 'Close details')}
              </button>
            </div>
          </div>
          <ReportMetrics
            amounts={report.content.totals}
            attributed={report.content.totals.commissions_attributed}
          />
          <h5 className={ui.sectionTitle}>
            {tx('Detalle por cliente', 'Client breakdown')}
          </h5>
          {!report.content.clients.length && (
            <p className={styles.fieldHint}>
              {tx(
                'Este reporte no incluye clientes.',
                'This report includes no clients.',
              )}
            </p>
          )}
          {report.content.clients.map((row) => (
            <details className={styles.reportClient} key={row.investor_id}>
              <summary>
                {clients.find((item) => item.investor_id === row.investor_id)
                  ?.name ??
                  `${tx('Cliente', 'Client')} · ${row.investor_id.slice(0, 8)}`}
              </summary>
              <ClientReportContent
                content={row}
                attributed={row.commissions_attributed}
              />
            </details>
          ))}
        </section>
      )}
    </section>
  );
}
