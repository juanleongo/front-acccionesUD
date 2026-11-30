'use client';
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Icon } from '@/components/ui/Icon';
import { LoadingState } from '@/components/ui/LoadingState';
import { AssetLogo } from '@/components/market/AssetLogo';
import { formatMarketDateTime } from '@/lib/formatters';
import {
  PremiumBadge,
  PremiumDialog,
  PremiumEmpty,
  PremiumMoney,
} from './PremiumUi';
import { premiumErrorMessage } from './premium-errors';
import { useLocale } from '@/lib/i18n';
import { CustomSelect } from '@/components/ui/CustomSelect';
import * as api from './premium-api';
import styles from './premium.module.css';
export function PremiumTools({ userId }: { userId: string }) {
  const { tx, locale } = useLocale();
  const client = useQueryClient();
  const [name, setName] = useState('');
  const [listId, setListId] = useState('');
  const [symbol, setSymbol] = useState('');
  const [alertSymbol, setAlertSymbol] = useState('');
  const [comparator, setComparator] = useState('above');
  const [threshold, setThreshold] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [deleteId, setDeleteId] = useState('');
  const lists = useQuery({
    queryKey: ['premium', userId, 'watchlists'],
    queryFn: ({ signal }) =>
      api.premiumRequest(
        'watchlists',
        z.array(api.watchlistSchema),
        'GET',
        undefined,
        undefined,
        signal,
      ),
    retry: false,
  });
  const id = lists.data?.some((l) => l.id === listId)
    ? listId
    : (lists.data?.[0]?.id ?? '');
  const detail = useQuery({
    queryKey: ['premium', userId, 'watchlist', id],
    queryFn: ({ signal }) =>
      api.premiumRequest(
        `watchlists/${id}`,
        api.watchlistSchema,
        'GET',
        undefined,
        undefined,
        signal,
      ),
    enabled: Boolean(id),
    retry: false,
  });
  const alerts = useQuery({
    queryKey: ['premium', userId, 'alerts'],
    queryFn: ({ signal }) =>
      api.premiumRequest(
        'price-alerts',
        z.array(api.alertSchema),
        'GET',
        undefined,
        undefined,
        signal,
      ),
    retry: false,
  });
  async function run(work: () => Promise<unknown>) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await work();
      await client.invalidateQueries({ queryKey: ['premium', userId] });
      setNotice(tx('Cambio guardado.', 'Change saved.'));
      return true;
    } catch (e) {
      setError(premiumErrorMessage(e, tx));
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function checkedSymbol(raw: string) {
    const value = raw.trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9./-]{0,19}$/.test(value)) {
      setError(
        tx(
          'Introduce un símbolo válido, por ejemplo AAPL o BRK.B.',
          'Enter a valid symbol, such as AAPL or BRK.B.',
        ),
      );
      return null;
    }
    return value;
  }

  const condition = (value: string) =>
    ({
      above: tx('Alcance o supere', 'Reaches or exceeds'),
      below: tx('Alcance o baje de', 'Reaches or falls below'),
      crosses: tx('Cruce', 'Crosses'),
    })[value] ?? tx('Objetivo de precio', 'Price target');
  const deleting = alerts.data?.find((alert) => alert.id === deleteId);
  return (
    <fieldset
      className={styles.fields}
      disabled={busy || lists.isPending || alerts.isPending}
    >
      <legend className={styles.toolsLegend}>
        {tx('Herramientas Premium', 'Premium tools')}
      </legend>
      <p className={styles.note}>
        {tx(
          'Sigue tus ideas con listas y objetivos de precio. Las alertas te informan; no compran ni venden por ti.',
          'Follow your ideas with watchlists and price targets. Alerts inform you; they never buy or sell for you.',
        )}
      </p>
      {[lists, detail, alerts]
        .filter((query) => query.isError)
        .map((query, i) => (
          <div key={i} role="alert" className={styles.error}>
            <span>{premiumErrorMessage(query.error, tx)}</span>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => void query.refetch()}
            >
              {tx('Reintentar', 'Retry')}
            </button>
          </div>
        ))}
      {error && !deleting && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className={styles.success}>
          {notice}
        </p>
      )}
      <div className={styles.toolsGrid}>
        <section className={`${styles.card} ${styles.toolCard}`}>
          <header className={styles.heading}>
            <span className={styles.iconTile}>
              <Icon name="star" />
            </span>
            <div>
              <h4 className={styles.title}>
                {tx('Listas de seguimiento', 'Watchlists')}
              </h4>
              <p className={styles.note}>
                {tx(
                  'Agrupa las acciones que te interesan.',
                  'Group stocks you are interested in.',
                )}
              </p>
            </div>
            {lists.isSuccess && (
              <span className={styles.toolCount}>
                {lists.data.length}{' '}
                {lists.data.length === 1
                  ? tx('lista', 'list')
                  : tx('listas', 'lists')}
              </span>
            )}
          </header>
          <form
            className={styles.formRow}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (!name.trim()) {
                setError(
                  tx('Escribe el nombre de la lista.', 'Enter a list name.'),
                );
                return;
              }
              void run(() =>
                api.premiumRequest('watchlists', api.watchlistSchema, 'POST', {
                  name: name.trim(),
                }),
              ).then((ok) => {
                if (ok) setName('');
              });
            }}
          >
            <label className={styles.field}>
              {tx('Nombre de la lista', 'List name')}
              <input
                className={styles.input}
                maxLength={100}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <button
              className={styles.button}
              disabled={(lists.data?.length ?? 0) >= 20}
            >
              {tx('Crear lista', 'Create list')}
            </button>
          </form>
          {lists.isPending && (
            <LoadingState
              mode="compact"
              label={tx('Cargando listas…', 'Loading watchlists…')}
            />
          )}
          {lists.data?.length === 0 && (
            <PremiumEmpty
              title={tx(
                'Crea tu primera lista.',
                'Create your first watchlist.',
              )}
              detail={tx(
                'Elige un nombre y empieza a seguir tus acciones favoritas.',
                'Choose a name and start following your favorite stocks.',
              )}
            />
          )}
          {Boolean(lists.data?.length) && (
            <>
              <div className={styles.field}>
                <label htmlFor="premium-list">
                  {tx('Selecciona una lista', 'Select a watchlist')}
                </label>
                <CustomSelect
                  id="premium-list"
                  value={id}
                  onChange={setListId}
                  options={lists.data!.map((list) => ({
                    value: list.id,
                    label: list.name,
                  }))}
                />
              </div>
              <form
                className={styles.formRow}
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  const value = checkedSymbol(symbol);
                  if (value)
                    void run(() =>
                      api.premiumRequest(
                        `watchlists/${id}/items`,
                        api.watchlistSchema,
                        'POST',
                        { symbol: value },
                      ),
                    ).then((ok) => {
                      if (ok) setSymbol('');
                    });
                }}
              >
                <label className={styles.field}>
                  {tx('Símbolo para seguir', 'Symbol to watch')}
                  <input
                    className={styles.input}
                    maxLength={20}
                    value={symbol}
                    onChange={(event) => setSymbol(event.target.value)}
                    aria-describedby="premium-symbol-help"
                  />
                </label>
                <button
                  className={styles.secondaryButton}
                  disabled={(detail.data?.symbols.length ?? 0) >= 50}
                >
                  {tx('Agregar instrumento', 'Add instrument')}
                </button>
              </form>
              <p className={styles.hint} id="premium-symbol-help">
                {tx(
                  'Usa el símbolo bursátil, por ejemplo AAPL, NVDA o BRK.B.',
                  'Use a ticker symbol, for example AAPL, NVDA or BRK.B.',
                )}
              </p>
              {detail.isPending && (
                <LoadingState
                  mode="compact"
                  label={tx(
                    'Consultando acciones de la lista…',
                    'Loading watchlist stocks…',
                  )}
                />
              )}
              {detail.data?.symbols.length === 0 && (
                <PremiumEmpty
                  title={tx(
                    'Esta lista aún está vacía',
                    'This watchlist is empty',
                  )}
                  detail={tx(
                    'Añade una acción para tenerla a mano.',
                    'Add a stock to keep it close at hand.',
                  )}
                />
              )}
              <div className={styles.instrumentList}>
                {detail.data?.symbols.map((value) => (
                  <div className={styles.instrumentRow} key={value}>
                    <div className={styles.asset}>
                      <AssetLogo symbol={value} />
                      <div>
                        <strong>{value}</strong>
                        <small>
                          {tx(
                            'En tu lista de seguimiento',
                            'In your watchlist',
                          )}
                        </small>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      aria-label={tx(`Quitar ${value}`, `Remove ${value}`)}
                      onClick={() => {
                        void run(() =>
                          api.premiumRequest(
                            `watchlists/${id}/items/${value.split('/').map(encodeURIComponent).join('/')}`,
                            api.watchlistSchema,
                            'DELETE',
                          ),
                        );
                      }}
                    >
                      <Icon name="trash" size={17} />
                      <span className={styles.removeLabel}>
                        {tx('Quitar', 'Remove')}
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
        <section className={`${styles.card} ${styles.toolCard}`}>
          <header className={styles.heading}>
            <span className={styles.iconTile}>
              <Icon name="trend" />
            </span>
            <div>
              <h4 className={styles.title}>
                {tx('Alertas de precio', 'Price alerts')}
              </h4>
              <p className={styles.note}>
                {tx(
                  'Te avisamos cuando se cumple tu condición.',
                  'Get notified when your price condition is met.',
                )}
              </p>
            </div>
            {alerts.isSuccess && (
              <span className={styles.toolCount}>
                {alerts.data.length}{' '}
                {alerts.data.length === 1
                  ? tx('alerta', 'alert')
                  : tx('alertas', 'alerts')}
              </span>
            )}
          </header>
          <form
            className={styles.formGrid}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              const value = checkedSymbol(alertSymbol);
              if (!value) return;
              if (
                !/^\d+(\.\d+)?$/.test(threshold) ||
                Number(threshold) <= 0 ||
                Number(threshold) > 999999999.99 ||
                !Number.isFinite(Number(threshold))
              ) {
                setError(
                  tx(
                    'El precio debe ser un número positivo.',
                    'Price must be a positive number.',
                  ),
                );
                return;
              }
              void run(() =>
                api.premiumRequest('price-alerts', api.alertSchema, 'POST', {
                  symbol: value,
                  comparator,
                  threshold,
                }),
              ).then((ok) => {
                if (ok) setThreshold('');
              });
            }}
          >
            <label className={styles.field}>
              {tx('Símbolo de la alerta', 'Alert symbol')}
              <input
                className={styles.input}
                maxLength={20}
                value={alertSymbol}
                onChange={(event) => setAlertSymbol(event.target.value)}
              />
            </label>
            <div className={styles.field}>
              <label htmlFor="premium-comparator">
                {tx('Condición', 'Condition')}
              </label>
              <CustomSelect
                id="premium-comparator"
                value={comparator}
                onChange={setComparator}
                options={[
                  {
                    value: 'above',
                    label: tx('Alcance o supere', 'Reaches or exceeds'),
                  },
                  {
                    value: 'below',
                    label: tx('Alcance o baje de', 'Reaches or falls below'),
                  },
                  {
                    value: 'crosses',
                    label: tx('Cruza el precio', 'Crosses price'),
                  },
                ]}
              />
            </div>
            <label className={styles.field}>
              {tx('Precio objetivo (USD)', 'Target price (USD)')}
              <input
                className={styles.input}
                inputMode="decimal"
                value={threshold}
                onChange={(event) => setThreshold(event.target.value)}
                aria-describedby="premium-price-help"
              />
            </label>
            <button className={styles.button}>
              {tx('Crear alerta', 'Create alert')}
            </button>
          </form>
          <p className={styles.hint} id="premium-price-help">
            {tx(
              'Introduce el precio por acción en USD. Usa punto para los decimales.',
              'Enter the price per stock in USD. Use a decimal point.',
            )}
          </p>
          {alerts.isPending && (
            <LoadingState
              mode="compact"
              label={tx('Cargando alertas…', 'Loading alerts…')}
            />
          )}
          {alerts.data?.length === 0 && (
            <PremiumEmpty
              title={tx('No hay alertas registradas.', 'No alerts recorded.')}
              detail={tx(
                'Define tu primer objetivo de precio arriba.',
                'Set your first price target above.',
              )}
              icon="trend"
            />
          )}
          <div className={styles.stack}>
            {alerts.data?.map((alert) => (
              <article className={styles.alertCard} key={alert.id}>
                <div className={styles.heading}>
                  <div className={styles.asset}>
                    <AssetLogo symbol={alert.symbol} />
                    <strong>{alert.symbol}</strong>
                  </div>
                  <PremiumBadge status={alert.status} />
                </div>
                <p className={styles.target}>
                  {condition(alert.comparator)}{' '}
                  <PremiumMoney
                    amount={alert.threshold}
                    maximumFractionDigits={8}
                  />
                </p>
                {alert.triggered_at && (
                  <p className={styles.hint}>
                    {tx('Objetivo alcanzado el', 'Target reached on')}:{' '}
                    {formatMarketDateTime(alert.triggered_at, locale, {
                      timeZone: 'America/New_York',
                    })}{' '}
                    ET
                  </p>
                )}
                <div className={styles.row}>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => {
                      void run(() =>
                        api.premiumRequest(
                          `price-alerts/${alert.id}/${alert.status === 'active' ? 'deactivate' : 'activate'}`,
                          api.alertSchema,
                          'POST',
                        ),
                      );
                    }}
                  >
                    {alert.status === 'active'
                      ? tx('Desactivar', 'Deactivate')
                      : tx('Activar', 'Activate')}
                  </button>
                  <button
                    type="button"
                    className={styles.dangerButton}
                    onClick={() => setDeleteId(alert.id)}
                  >
                    {tx('Eliminar', 'Delete')}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
      {deleting && (
        <PremiumDialog
          title={tx('Eliminar alerta', 'Delete alert')}
          hint={tx(
            '¿Eliminar definitivamente esta alerta?',
            'Permanently delete this alert?',
          )}
          busy={busy}
          onClose={() => setDeleteId('')}
        >
          <div className={styles.confirmForm}>
            <div className={styles.selectedPlan}>
              <strong>{deleting.symbol}</strong>
              <p className={styles.note}>
                {condition(deleting.comparator)}{' '}
                <PremiumMoney
                  amount={deleting.threshold}
                  maximumFractionDigits={8}
                />
              </p>
            </div>
            {error && (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            )}
            <div className={styles.row}>
              <button
                type="button"
                className={styles.dangerButton}
                onClick={() => {
                  void run(() => api.deleteAlert(deleting.id)).then((ok) => {
                    if (ok) setDeleteId('');
                  });
                }}
              >
                {tx('Confirmar eliminación', 'Confirm deletion')}
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => setDeleteId('')}
              >
                {tx('Volver', 'Back')}
              </button>
            </div>
          </div>
        </PremiumDialog>
      )}
    </fieldset>
  );
}
