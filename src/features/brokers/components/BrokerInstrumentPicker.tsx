'use client';

import { useEffect, useId, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AssetLogo } from '@/components/market/AssetLogo';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { Icon } from '@/components/ui/Icon';
import { LoadingState } from '@/components/ui/LoadingState';
import { searchAssets } from '@/features/trading/client';
import { useLocale } from '@/lib/i18n';
import styles from './broker-instrument-picker.module.css';

interface CatalogInstrument {
  symbol: string;
  name: string;
  exchange: string;
}

export function BrokerInstrumentPicker({
  symbol,
  onSelect,
  disabled = false,
}: {
  symbol: string;
  onSelect: (symbol: string) => void;
  disabled?: boolean;
}) {
  const { locale, tx } = useLocale();
  const id = useId();
  const [input, setInput] = useState({ symbol, text: symbol });
  // External draft changes (including resets) take precedence over local text.
  const search = input.symbol === symbol ? input.text : symbol;
  const [debounced, setDebounced] = useState(search.trim());
  const [letter, setLetter] = useState('A');
  const [pagination, setPagination] = useState({ query: '', page: 1 });
  const waitingForSearch = search.trim() !== debounced;
  const querySearch = debounced || letter;
  const page = pagination.query === querySearch ? pagination.page : 1;

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const query = useQuery({
    queryKey: ['brokers', 'instrument-catalog', querySearch, page],
    queryFn: ({ signal }) => searchAssets(querySearch, page, signal),
    enabled: !disabled && !waitingForSearch,
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 60_000,
  });
  // Previous-page data remains in the cache but is never selectable as new results.
  const current =
    !query.isPlaceholderData && !waitingForSearch ? query.data : undefined;
  const loading =
    !disabled &&
    (waitingForSearch || query.isPending || query.isPlaceholderData);
  const failed = !waitingForSearch && query.isError;
  const assets: CatalogInstrument[] = current?.results ?? [];
  const total = current?.total;
  const pages =
    current && current.page_size > 0
      ? Math.max(1, Math.ceil(current.total / current.page_size))
      : 1;

  function editSearch(value: string) {
    const sameSymbol = Boolean(symbol) && value.trim().toUpperCase() === symbol;
    setInput({ symbol: sameSymbol ? symbol : '', text: value });
    setPagination({ query: '', page: 1 });
    if (symbol && !sameSymbol) onSelect('');
  }

  function choose(asset: CatalogInstrument) {
    if (disabled || loading || failed || !current) return;
    setInput({ symbol: asset.symbol, text: asset.symbol });
    setPagination({ query: '', page: 1 });
    onSelect(asset.symbol);
  }

  return (
    <fieldset className={styles.picker} disabled={disabled}>
      <legend className={styles.legend}>
        {tx('Acción de la propuesta', 'Proposal stock')}
      </legend>
      <div className={styles.controls}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`${id}-search`}>
            {tx('Buscar por empresa o símbolo', 'Search by company or symbol')}
          </label>
          <div className={styles.searchInput}>
            <Icon name="search" size={17} />
            <input
              id={`${id}-search`}
              type="search"
              value={search}
              onChange={(event) => editSearch(event.target.value)}
              placeholder={tx('Ej. Apple o AAPL', 'E.g. Apple or AAPL')}
              autoComplete="off"
              aria-controls={`${id}-results`}
            />
          </div>
        </div>
        {!search.trim() && (
          <div className={styles.letterField}>
            <label className={styles.label} htmlFor={`${id}-letter`}>
              {tx('Explorar por letra', 'Browse by letter')}
            </label>
            <CustomSelect
              id={`${id}-letter`}
              value={letter}
              onChange={(value) => {
                setLetter(value);
                setPagination({ query: '', page: 1 });
              }}
              options={'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
                .split('')
                .map((value) => ({ value, label: value }))}
              disabled={disabled}
            />
          </div>
        )}
      </div>

      <div className={styles.catalog} id={`${id}-results`} aria-busy={loading}>
        <div className={styles.catalogHeader}>
          <span className={styles.caption}>
            {tx('Catálogo negociable', 'Tradable catalog')}
          </span>
          {total !== undefined && !failed && !loading && (
            <span className={styles.count}>
              {new Intl.NumberFormat(locale).format(total)}{' '}
              {tx('resultados', 'results')}
            </span>
          )}
        </div>
        {disabled ? (
          <p className={styles.empty}>
            {tx(
              'Elige la acción al habilitar el formulario.',
              'Choose a stock when the form is enabled.',
            )}
          </p>
        ) : loading ? (
          <LoadingState
            mode="compact"
            label={tx('Buscando acciones…', 'Searching stocks…')}
          />
        ) : failed ? (
          <div className={styles.error} role="alert">
            <span>
              {tx(
                'No se pudo consultar el catálogo.',
                'Could not load the catalog.',
              )}
            </span>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => void query.refetch()}
            >
              {tx('Reintentar', 'Retry')}
            </button>
          </div>
        ) : assets.length ? (
          <ul
            className={styles.results}
            aria-label={tx('Acciones disponibles', 'Available stocks')}
          >
            {assets.map((asset) => (
              <li key={`${asset.symbol}-${asset.exchange}`}>
                <button
                  type="button"
                  className={styles.asset}
                  aria-pressed={symbol === asset.symbol}
                  onClick={() => choose(asset)}
                >
                  <AssetLogo
                    symbol={asset.symbol}
                    exchange={asset.exchange}
                    size="sm"
                  />
                  <span className={styles.identity}>
                    <span className={styles.assetHeading}>
                      <strong>{asset.symbol}</strong>
                      <span className={styles.exchange}>{asset.exchange}</span>
                    </span>
                    <span className={styles.company}>{asset.name}</span>
                  </span>
                  {symbol === asset.symbol && <Icon name="check" size={16} />}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>
            {tx(
              'No hay coincidencias. Prueba otra empresa, símbolo o letra.',
              'No matches. Try another company, symbol, or letter.',
            )}
          </p>
        )}
        <nav
          className={styles.pagination}
          aria-label={tx(
            'Páginas del catálogo de acciones',
            'Stock catalog pages',
          )}
        >
          <button
            type="button"
            className={styles.secondaryButton}
            disabled={disabled || loading || failed || page <= 1}
            onClick={() =>
              setPagination({ query: querySearch, page: page - 1 })
            }
          >
            {tx('Anterior', 'Previous')}
          </button>
          <span className={styles.page} aria-live="polite">
            {tx(`Página ${page}`, `Page ${page}`)}
            {current && !failed ? tx(` de ${pages}`, ` of ${pages}`) : ''}
          </span>
          <button
            type="button"
            className={styles.secondaryButton}
            disabled={
              disabled || loading || failed || !current || page >= pages
            }
            onClick={() =>
              setPagination({ query: querySearch, page: page + 1 })
            }
          >
            {tx('Siguiente', 'Next')}
          </button>
        </nav>
      </div>
    </fieldset>
  );
}
