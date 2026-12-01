'use client';

import { useId, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { LoadingState } from '@/components/ui/LoadingState';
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
  useSavePortfolioPreferences,
  type OrderPreferences,
  type PortfolioPreferences,
} from './preferences-api';
import styles from './preferences.module.css';

export function OrdersPreferencesEditor() {
  return <PreferencesCard kind="orders" query={useOrderPreferences()} />;
}

export function PortfolioPreferencesEditor() {
  return <PreferencesCard kind="portfolio" query={usePortfolioPreferences()} />;
}

function PreferencesCard({
  kind,
  query,
}: {
  kind: 'orders' | 'portfolio';
  query:
    | ReturnType<typeof useOrderPreferences>
    | ReturnType<typeof usePortfolioPreferences>;
}) {
  const { tx } = useLocale();
  const orders = kind === 'orders';
  return (
    <details className={styles.card}>
      <summary className={styles.summary}>
        <span className={styles.icon}>
          <Icon name={orders ? 'level' : 'pie'} size={19} />
        </span>
        <span className={styles.summaryCopy}>
          <strong>
            {orders
              ? tx('Preferencias de órdenes', 'Order preferences')
              : tx('Preferencias del portafolio', 'Portfolio preferences')}
          </strong>
          <small>
            {orders
              ? tx(
                  'Tipo de orden, límites y confirmación',
                  'Order type, limits, and confirmation',
                )
              : tx(
                  'Vista, orden y valor mínimo de las posiciones',
                  'Position view, sorting, and minimum value',
                )}
          </small>
        </span>
        <span aria-hidden="true" className={styles.chevron}>
          ⌄
        </span>
      </summary>
      <div className={styles.body}>
        {query.data ? (
          <Editor kind={kind} initial={query.data} />
        ) : query.isPending ? (
          <LoadingState
            mode="compact"
            label={tx('Cargando preferencias…', 'Loading preferences…')}
          />
        ) : (
          <div className={styles.error} role="alert">
            <span>
              {tx(
                'No se pudieron cargar las preferencias.',
                'Could not load preferences.',
              )}
            </span>
            <button
              className={styles.secondary}
              type="button"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              {tx('Reintentar', 'Retry')}
            </button>
          </div>
        )}
      </div>
    </details>
  );
}

function Editor({
  kind,
  initial,
}: {
  kind: 'orders' | 'portfolio';
  initial: OrderPreferences | PortfolioPreferences;
}) {
  const { tx } = useLocale();
  const client = useQueryClient();
  const fieldId = useId();
  const { save: savePortfolio, saving: savingPortfolio } =
    useSavePortfolioPreferences();
  const [draft, setDraft] = useState<Record<
    string,
    string | number | boolean
  > | null>(null);
  const values: Record<string, string | number | boolean> = {
    ...initial,
    ...draft,
  };
  const [submitting, setBusy] = useState(false);
  const busy = submitting || (kind === 'portfolio' && savingPortfolio);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const flight = useRef(false);
  function update(key: string, value: string | boolean) {
    setDraft((v) => ({ ...v, [key]: value }));
    setError('');
    setSaved(false);
  }
  function select(key: string, label: string, options: [string, string][]) {
    return (
      <div>
        <label htmlFor={`${fieldId}-${key}`}>{label}</label>
        <CustomSelect
          id={`${fieldId}-${key}`}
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
        <label htmlFor={`${fieldId}-${key}`}>{label}</label>
        <input
          id={`${fieldId}-${key}`}
          inputMode={key === 'daily_order_limit' ? 'numeric' : 'decimal'}
          value={String(values[key])}
          disabled={busy}
          onChange={(e) => update(key, e.target.value)}
        />
      </div>
    );
  }
  async function submit() {
    if (flight.current || busy || !draft) return;
    setError('');
    setSaved(false);
    const candidate = {
      ...values,
      ...(kind === 'orders'
        ? {
            daily_order_limit: /^\d+$/.test(
              String(values.daily_order_limit).trim(),
            )
              ? Number(values.daily_order_limit)
              : NaN,
            high_order_threshold_usd: String(values.high_order_threshold_usd)
              .trim()
              .replace(',', '.'),
          }
        : {
            hide_threshold: String(values.hide_threshold)
              .trim()
              .replace(',', '.'),
          }),
    };
    const parsed =
      kind === 'orders'
        ? orderPreferencesSchema.safeParse(candidate)
        : portfolioPreferencesSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(
        kind === 'orders'
          ? tx(
              'Revisa los valores: el límite diario debe ser entero, entre 1 y 1000. El umbral debe ser mayor que cero y tener hasta dos decimales.',
              'Check the values: the daily limit must be a whole number from 1 to 1000. The threshold must be positive with up to two decimal places.',
            )
          : tx(
              'Revisa el valor mínimo: ingresa entre 0 y 999.999.999,99 USD, con hasta dos decimales.',
              'Enter a minimum value from USD 0 to 999,999,999.99, with up to two decimal places.',
            ),
      );
      return;
    }
    flight.current = true;
    setBusy(true);
    try {
      if (kind === 'orders') {
        await client.cancelQueries({ queryKey: preferenceKey('orders') });
        const savedPreferences = await saveOrderPreferences(
          parsed.data as OrderPreferences,
        );
        client.setQueryData(preferenceKey('orders'), savedPreferences);
      } else {
        await savePortfolio(
          Object.fromEntries(
            Object.entries(parsed.data).filter(([key]) => key in draft),
          ) as Partial<PortfolioPreferences>,
        );
      }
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
              'El tipo predeterminado se aplica al abrir una nueva orden por cantidad. El límite y la confirmación se aplican a tu cuenta.',
              'The default type applies when opening a new order by share quantity. Limits and confirmation apply to your account.',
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
      <button
        className={styles.primary}
        type="submit"
        disabled={busy || !draft}
      >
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
        <p className={styles.success} role="status">
          {tx('Preferencias guardadas.', 'Preferences saved.')}
        </p>
      )}
    </form>
  );
}
