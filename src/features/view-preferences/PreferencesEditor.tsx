'use client';

import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { useLocale } from '@/lib/i18n';
import {
  useOrderPreferences,
  usePortfolioPreferences,
  preferenceKey,
  orderPreferencesSchema,
  portfolioPreferencesSchema,
  saveOrderPreferences,
  savePortfolioPreferences,
  type OrderPreferences,
  type PortfolioPreferences,
} from './preferences-api';
import styles from './preferences.module.css';

export function OrdersPreferencesEditor() {
  const query = useOrderPreferences();
  const { tx } = useLocale();
  return (
    <details className={styles.card}>
      <summary>{tx('Preferencias de órdenes', 'Order preferences')}</summary>
      {query.data ? (
        <Editor kind="orders" initial={query.data} />
      ) : (
        <p className={styles.note}>
          {query.isPending
            ? tx('Cargando preferencias…', 'Loading preferences…')
            : tx(
                'No se pudieron cargar las preferencias.',
                'Could not load preferences.',
              )}
        </p>
      )}
      {query.isError && (
        <button type="button" onClick={() => void query.refetch()}>
          {tx('Reintentar', 'Retry')}
        </button>
      )}
    </details>
  );
}
export function PortfolioPreferencesEditor({
  onSaved,
}: {
  onSaved?: () => void;
}) {
  const query = usePortfolioPreferences();
  const { tx } = useLocale();
  return (
    <details className={styles.card}>
      <summary>
        {tx('Preferencias del portafolio', 'Portfolio preferences')}
      </summary>
      {query.data ? (
        <Editor
          kind="portfolio"
          initial={query.data}
          {...(onSaved ? { onSaved } : {})}
        />
      ) : (
        <p className={styles.note}>
          {query.isPending
            ? tx('Cargando preferencias…', 'Loading preferences…')
            : tx(
                'No se pudieron cargar las preferencias.',
                'Could not load preferences.',
              )}
        </p>
      )}
      {query.isError && (
        <button type="button" onClick={() => void query.refetch()}>
          {tx('Reintentar', 'Retry')}
        </button>
      )}
    </details>
  );
}

function Editor({
  kind,
  initial,
  onSaved,
}: {
  kind: 'orders' | 'portfolio';
  initial: OrderPreferences | PortfolioPreferences;
  onSaved?: () => void;
}) {
  const { tx } = useLocale();
  const client = useQueryClient();
  const [draft, setDraft] = useState<Record<
    string,
    string | number | boolean
  > | null>(null);
  const values: Record<string, string | number | boolean> = draft ?? initial;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const flight = useRef(false);
  function update(key: string, value: string | boolean) {
    setDraft((v) => ({ ...(v ?? initial), [key]: value }));
    setSaved(false);
  }
  function select(key: string, label: string, options: [string, string][]) {
    return (
      <div>
        <label htmlFor={`${kind}-${key}`}>{label}</label>
        <CustomSelect
          id={`${kind}-${key}`}
          value={String(values[key])}
          disabled={busy}
          onChange={(v) => update(key, v)}
          options={options.map(([value, label]) => ({ value, label }))}
        />
      </div>
    );
  }
  function input(key: string, label: string) {
    return (
      <div>
        <label htmlFor={`${kind}-${key}`}>{label}</label>
        <input
          id={`${kind}-${key}`}
          inputMode={key === 'daily_order_limit' ? 'numeric' : 'decimal'}
          value={String(values[key])}
          disabled={busy}
          onChange={(e) => update(key, e.target.value)}
        />
      </div>
    );
  }
  async function submit() {
    if (flight.current) return;
    setError('');
    setSaved(false);
    const candidate =
      kind === 'orders'
        ? { ...values, daily_order_limit: Number(values.daily_order_limit) }
        : values;
    const parsed =
      kind === 'orders'
        ? orderPreferencesSchema.safeParse(candidate)
        : portfolioPreferencesSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(
        tx(
          'Revisa los valores: límite diario entre 1 y 1000; importes de hasta 999.999.999,99 USD con máximo dos decimales. El umbral de órdenes debe ser mayor que cero.',
          'Check values: daily limit from 1 to 1000; amounts up to 999,999,999.99 USD with up to two decimals. Order threshold must be positive.',
        ),
      );
      return;
    }
    flight.current = true;
    setBusy(true);
    try {
      const result =
        kind === 'orders'
          ? await saveOrderPreferences(parsed.data as OrderPreferences)
          : await savePortfolioPreferences(parsed.data as PortfolioPreferences);
      // Update only after success; keep unsaved edits on failure.
      client.setQueryData(preferenceKey(kind), result);
      if (kind === 'portfolio')
        await client.invalidateQueries({
          queryKey: ['portfolio', 'positions'],
        });
      onSaved?.();
      setDraft(null);
      setSaved(true);
    } catch {
      setError(
        tx(
          'No se pudieron guardar las preferencias. Tus cambios aún no están guardados.',
          'Could not save preferences. Your changes have not been saved.',
        ),
      );
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <p className={styles.note}>
        {kind === 'orders'
          ? tx(
              'El tipo predeterminado se aplica al abrir una nueva orden. Las órdenes en edición no se reemplazan. Los límites se guardan en tu cuenta.',
              'The default type applies when opening a new order. Draft orders are not replaced. Limits are saved to your account.',
            )
          : tx(
              'La vista, el orden y el mínimo visible se aplican al guardar. Ocultar una posición no vende sus acciones.',
              'View, sorting and minimum visible value apply when saved. Hiding a position does not sell its shares.',
            )}
      </p>
      <fieldset disabled={busy} className={styles.grid}>
        {kind === 'orders' ? (
          <>
            {select(
              'default_order_type',
              tx('Tipo de orden predeterminado', 'Default order type'),
              [
                ['market', tx('Mercado', 'Market')],
                ['limit', tx('Límite', 'Limit')],
                ['stop', 'Stop'],
                ['stop_limit', 'Stop limit'],
                ['trailing_stop', 'Trailing stop'],
              ],
            )}
            {input(
              'daily_order_limit',
              tx('Límite diario de órdenes', 'Daily order limit'),
            )}
            {input(
              'high_order_threshold_usd',
              tx('Umbral de orden elevada (USD)', 'High order threshold (USD)'),
            )}
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={values.extra_confirmation === true}
                onChange={(e) => update('extra_confirmation', e.target.checked)}
              />
              {tx('Confirmación adicional', 'Extra confirmation')}
            </label>
          </>
        ) : (
          <>
            {select('view_type', tx('Vista predeterminada', 'Default view'), [
              ['table', tx('Tabla', 'Table')],
              ['cards', tx('Tarjetas', 'Cards')],
              ['chart', tx('Gráfico', 'Chart')],
            ])}
            {select('sort_by', tx('Ordenar por', 'Sort by'), [
              ['symbol', tx('Símbolo', 'Symbol')],
              ['market_value', tx('Valor de mercado', 'Market value')],
              ['gain_loss', tx('Ganancia / pérdida', 'Gain / loss')],
              ['allocation', tx('Participación', 'Allocation')],
            ])}
            {select('sort_direction', tx('Dirección', 'Direction'), [
              ['asc', tx('Ascendente', 'Ascending')],
              ['desc', tx('Descendente', 'Descending')],
            ])}
            {input(
              'hide_threshold',
              tx('Ocultar valores menores de (USD)', 'Hide values below (USD)'),
            )}
          </>
        )}
      </fieldset>
      <button type="submit" disabled={busy}>
        {busy
          ? tx('Guardando…', 'Saving…')
          : tx('Guardar preferencias', 'Save preferences')}
      </button>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className={styles.note} role="status">
          {tx('Preferencias guardadas.', 'Preferences saved.')}
        </p>
      )}
    </form>
  );
}
