'use client';

import { useId, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { LoadingState } from '@/components/ui/LoadingState';
import { isApiHttpStatus } from '@/lib/api/errors';
import { useLocale } from '@/lib/i18n';
import { getClientReport } from '../broker-reports-api';
import { ClientReportContent } from './ReportContent';
import ui from '../brokers-details.module.css';
import styles from '../brokers.module.css';

const reportIdSchema = z.uuid();

export function ClientReportLookup({
  userId,
  investorId,
}: {
  userId: string;
  investorId: string;
}) {
  const { tx } = useLocale();
  const fieldId = useId();
  const [input, setInput] = useState('');
  const [reportId, setReportId] = useState('');
  const [invalid, setInvalid] = useState(false);
  const report = useQuery({
    queryKey: ['brokers', userId, 'client-report', investorId, reportId],
    queryFn: ({ signal }) => getClientReport(investorId, reportId, signal),
    enabled: Boolean(reportId),
    retry: false,
    gcTime: 0,
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = input.trim();
    const valid = reportIdSchema.safeParse(id).success;
    setInvalid(!valid);
    if (!valid) {
      setReportId('');
      return;
    }
    if (id === reportId) void report.refetch();
    else setReportId(id);
  }

  return (
    <section className={styles.reportDetail}>
      <h4 className={ui.sectionTitle}>
        {tx('Reporte del cliente', 'Client report')}
      </h4>
      <form className={styles.reportForm} onSubmit={submit} noValidate>
        <div className={styles.fieldGroup}>
          <label htmlFor={fieldId} className={styles.fieldLabel}>
            {tx('ID del reporte', 'Report ID')}
          </label>
          <input
            id={fieldId}
            className={styles.inputField}
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              setInvalid(false);
            }}
            aria-invalid={invalid}
            aria-describedby={fieldId + '-help'}
          />
          <p id={fieldId + '-help'} className={styles.fieldHint}>
            {tx(
              'Pide al cliente el ID que aparece en el detalle de su reporte.',
              'Ask the client for the ID in their report details.',
            )}
          </p>
        </div>
        <button
          type="submit"
          className={styles.secondaryBtn}
          disabled={report.isFetching}
        >
          {tx('Consultar reporte', 'Look up report')}
        </button>
      </form>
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
      {report.isSuccess && (
        <>
          <h5 className={ui.sectionTitle}>
            {tx('Período', 'Period')} · {report.data.period.from} →{' '}
            {report.data.period.to}
          </h5>
          <ClientReportContent content={report.data.content} />
        </>
      )}
    </section>
  );
}
