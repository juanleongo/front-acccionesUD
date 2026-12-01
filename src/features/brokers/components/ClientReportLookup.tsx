'use client';

import { useId, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { DatePicker } from '@/components/ui/DatePicker';
import { Icon } from '@/components/ui/Icon';
import { LoadingState } from '@/components/ui/LoadingState';
import { isApiHttpStatus } from '@/lib/api/errors';
import { useLocale } from '@/lib/i18n';
import { createBrokerReport, getClientReport } from '../broker-reports-api';
import { ClientReportContent, ReportPeriod } from './ReportContent';
import ui from '../brokers-details.module.css';
import styles from '../brokers.module.css';

const reportIdSchema = z.uuid();
const dayMs = 86400000;

function colombiaIsoDate(offsetDays = 0) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(Date.now() + offsetDays * dayMs));
}

export function ClientReportLookup({
  userId,
  investorId,
}: {
  userId: string;
  investorId: string;
}) {
  const { tx } = useLocale();
  const queryClient = useQueryClient();
  const fieldId = useId();
  const [from, setFrom] = useState(() => colombiaIsoDate(-30));
  const [to, setTo] = useState(() => colombiaIsoDate(0));
  const [periodError, setPeriodError] = useState('');
  const [input, setInput] = useState('');
  const [reportId, setReportId] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [activeSource, setActiveSource] = useState<'generated' | 'lookup'>(
    'generated',
  );

  const generatedReport = useMutation({
    mutationFn: (period: { from: string; to: string }) =>
      createBrokerReport(period.from, period.to),
    retry: false,
    onSuccess: (created) => {
      queryClient.setQueryData(
        ['brokers', userId, 'report-detail', created.id],
        created,
      );
      void queryClient.invalidateQueries({
        queryKey: ['brokers', userId, 'report-history'],
      });
    },
  });

  const report = useQuery({
    queryKey: ['brokers', userId, 'client-report', investorId, reportId],
    queryFn: ({ signal }) => getClientReport(investorId, reportId, signal),
    enabled: Boolean(reportId),
    retry: false,
    gcTime: 0,
  });

  function submitGenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (generatedReport.isPending) return;
    generatedReport.reset();
    if (
      !from ||
      !to ||
      from > to ||
      Date.parse(to) - Date.parse(from) >= 366 * dayMs
    ) {
      setPeriodError(
        tx(
          'Selecciona un período válido de hasta 366 días.',
          'Select a valid period of up to 366 days.',
        ),
      );
      return;
    }
    setPeriodError('');
    setActiveSource('generated');
    generatedReport.mutate({ from, to });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = input.trim();
    const valid = reportIdSchema.safeParse(id).success;
    setInvalid(!valid);
    if (!valid) {
      setReportId('');
      return;
    }
    setActiveSource('lookup');
    if (id === reportId) void report.refetch();
    else setReportId(id);
  }

  const generatedClientContent = generatedReport.data?.content.clients.find(
    (item) => item.investor_id === investorId,
  );

  return (
    <section
      className={styles.reportBlock}
      aria-labelledby={fieldId + '-title'}
    >
      <header className={styles.reportHeader}>
        <span className={styles.reportIcon}>
          <Icon name="file" size={18} />
        </span>
        <div>
          <h4 id={fieldId + '-title'} className={ui.sectionTitle}>
            {tx('Reporte del cliente', 'Client report')}
          </h4>
          <p className={styles.reportHelp}>
            {tx(
              'Genera al instante el balance de posiciones, ejecuciones y rentabilidad de este cliente sin pedirle ningún ID.',
              'Instantly generate this client’s positions, executions, and performance report without asking for any ID.',
            )}
          </p>
        </div>
      </header>

      <form className={styles.reportForm} onSubmit={submitGenerate} noValidate>
        <div className={styles.fieldGroup}>
          <label htmlFor={fieldId + '-from'} className={styles.fieldLabel}>
            {tx('Desde', 'From')}
          </label>
          <DatePicker
            id={fieldId + '-from'}
            label={tx('Desde', 'From')}
            value={from}
            onChange={(value) => {
              setFrom(value);
              setPeriodError('');
            }}
          />
        </div>
        <div className={styles.fieldGroup}>
          <label htmlFor={fieldId + '-to'} className={styles.fieldLabel}>
            {tx('Hasta', 'To')}
          </label>
          <DatePicker
            id={fieldId + '-to'}
            label={tx('Hasta', 'To')}
            value={to}
            onChange={(value) => {
              setTo(value);
              setPeriodError('');
            }}
          />
        </div>
        <button
          type="submit"
          className={styles.primaryBtn}
          disabled={generatedReport.isPending}
        >
          {generatedReport.isPending
            ? tx('Generando reporte…', 'Generating report…')
            : tx('Generar reporte del cliente', 'Generate client report')}
        </button>
      </form>

      {periodError && (
        <p className={styles.formError} role="alert">
          {periodError}
        </p>
      )}
      {generatedReport.isPending && (
        <LoadingState
          mode="compact"
          label={tx(
            'Calculando reporte del cliente…',
            'Building client report…',
          )}
        />
      )}
      {generatedReport.isError && (
        <p className={styles.formError} role="alert">
          {tx(
            'No se pudo generar el reporte para este cliente. Inténtalo de nuevo.',
            'Could not generate the report for this client. Try again.',
          )}
        </p>
      )}

      {activeSource === 'generated' &&
        generatedReport.isSuccess &&
        (generatedClientContent ? (
          <>
            <h5 className={ui.sectionTitle}>
              {tx('Período de ejecuciones', 'Execution period')} ·{' '}
              <ReportPeriod {...generatedReport.data.period} />
            </h5>
            <ClientReportContent
              content={generatedClientContent}
              attributed={generatedClientContent.commissions_attributed}
            />
          </>
        ) : (
          <p className={styles.fieldHint}>
            {tx(
              'El cliente no registra actividad o cartera incluida en este período.',
              'The client has no portfolio activity included in this period.',
            )}
          </p>
        ))}

      <form
        className={`${styles.reportForm} ${styles.reportLookupForm}`}
        onSubmit={submit}
        noValidate
      >
        <div className={styles.fieldGroup}>
          <label htmlFor={fieldId} className={styles.fieldLabel}>
            {tx('ID del reporte', 'Report ID')}
          </label>
          <input
            id={fieldId}
            className={styles.inputField}
            value={input}
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            maxLength={48}
            onChange={(event) => {
              setInput(event.target.value);
              if (event.target.value.trim() !== reportId) setReportId('');
              setInvalid(false);
            }}
            aria-invalid={invalid}
            aria-describedby={fieldId + '-help'}
          />
        </div>
        <button
          type="submit"
          className={styles.secondaryBtn}
          disabled={report.isFetching}
        >
          {tx('Consultar reporte', 'Look up report')}
        </button>
      </form>
      <p id={fieldId + '-help'} className={styles.fieldHint}>
        {tx(
          'Opcional: si el cliente te compartió el ID de un reporte personal desde Portafolio («Copiar ID»), también puedes abrirlo aquí.',
          'Optional: if the client shared a personal report ID from Portfolio (“Copy ID”), you can also open it here.',
        )}
      </p>
      {invalid && (
        <p className={styles.formError} role="alert">
          {tx('Ingresa un ID de reporte válido.', 'Enter a valid report ID.')}
        </p>
      )}
      {report.isFetching && (
        <LoadingState
          mode="compact"
          label={tx('Consultando reporte…', 'Loading report…')}
        />
      )}
      {report.isError && (
        <p className={styles.formError} role="alert">
          {isApiHttpStatus(report.error, 404)
            ? tx(
                'No encontramos un reporte accesible para este cliente con ese ID.',
                'No accessible report was found for this client with that ID.',
              )
            : tx(
                'No se pudo consultar el reporte. Inténtalo de nuevo.',
                'Could not load the report. Try again.',
              )}
        </p>
      )}
      {activeSource === 'lookup' && report.isSuccess && (
        <>
          <h5 className={ui.sectionTitle}>
            {tx('Período de ejecuciones', 'Execution period')} ·{' '}
            <ReportPeriod {...report.data.period} />
          </h5>
          <ClientReportContent content={report.data.content} />
        </>
      )}
    </section>
  );
}
