'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { Icon } from '@/components/ui/Icon';
import { AssetLogo } from '@/components/market/AssetLogo';
import { queryKeys, QUERY_STALE_TIMES } from '@/lib/api';
import { formatMarketDateTime, formatUsd } from '@/lib/formatters';
import { formatShareQuantity } from '@/lib/share-quantity';
import { useLocale } from '@/lib/i18n';
import {
  getInstrumentDetails,
  getInstrumentQuote,
  InstrumentQuoteCard,
  multiplyOrderValues,
} from '@/features/trading/client';
import type { BrokerClientItem } from '../brokers-types';
import { proposalDecimal, sizeProposalAmount } from '../proposal-sizing';
import { BrokerInstrumentPicker } from './BrokerInstrumentPicker';
import styles from './broker-proposal-form.module.css';

export interface BrokerProposalDraft {
  clientId: string;
  symbol: string;
  side: 'buy' | 'sell';
  qty: string;
  type: 'market' | 'limit';
  limitPrice: string;
}
type Review = {
  key: string;
  draft: BrokerProposalDraft;
  price: string;
  notional: string;
  asOf: string | null;
};

export function BrokerPortalNewProposalTab({
  brokerClients,
  onCreateProposal,
  initialDraft,
  mode = 'create',
}: {
  brokerClients: BrokerClientItem[];
  initialDraft?: BrokerProposalDraft;
  mode?: 'create' | 'edit';
  onCreateProposal: (
    draft: BrokerProposalDraft,
  ) => void | Promise<boolean | void>;
}) {
  const { tx, locale } = useLocale();
  const [clientId, setClientId] = useState(
    initialDraft?.clientId ?? brokerClients[0]?.investor_id ?? '',
  );
  const [symbol, setSymbol] = useState(initialDraft?.symbol ?? '');
  const [side, setSide] = useState<'buy' | 'sell'>(initialDraft?.side ?? 'buy');
  const [sizing, setSizing] = useState<'amount' | 'shares'>(
    initialDraft?.symbol ? 'shares' : 'amount',
  );
  const [amount, setAmount] = useState('100');
  const [qty, setQty] = useState(initialDraft?.qty ?? '1');
  const [type, setType] = useState<'market' | 'limit'>(
    initialDraft?.type ?? 'market',
  );
  const [limitPrice, setLimitPrice] = useState(initialDraft?.limitPrice ?? '');
  const [error, setError] = useState('');
  const [review, setReview] = useState<Review | null>(null);
  const [sending, setSending] = useState(false);
  const lock = useRef(false);
  const details = useQuery({
    queryKey: ['trading', 'instrument-details', symbol],
    queryFn: ({ signal }) => getInstrumentDetails(symbol, signal),
    enabled: Boolean(symbol),
    staleTime: 300_000,
    retry: false,
  });
  const quote = useQuery({
    queryKey: queryKeys.instruments.quote(symbol),
    queryFn: ({ signal }) => getInstrumentQuote(symbol, signal),
    enabled: Boolean(symbol),
    staleTime: QUERY_STALE_TIMES.realtime,
    retry: false,
  });
  const client = brokerClients.find((item) => item.investor_id === clientId);
  const eligible =
    details.isSuccess &&
    details.data.symbol === symbol &&
    details.data.tradable;
  const reference =
    !quote.isError && quote.data?.currency === 'USD'
      ? proposalDecimal(quote.data.last_trade_price ?? '', 9)
      : null;
  const key = JSON.stringify([
    clientId,
    symbol,
    side,
    sizing,
    amount,
    qty,
    type,
    limitPrice,
    details.data?.fractionable,
  ]);
  const reviewed = review?.key === key && eligible && client ? review : null;
  function invalidate() {
    setError('');
    setReview(null);
  }

  function prepare(event: FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    invalidate();
    if (!client) {
      setError(
        tx(
          'Selecciona un cliente vinculado disponible.',
          'Select an available linked client.',
        ),
      );
      return;
    }
    if (!symbol || !eligible) {
      setError(
        tx(
          'Elige una acción del catálogo y espera a que se confirmen sus características.',
          'Choose a stock from the catalog and wait for its details to be confirmed.',
        ),
      );
      return;
    }
    let quantity: string | null;
    let price: string | null;
    let orderType = type;
    if (sizing === 'amount') {
      if (!proposalDecimal(amount, 2)) {
        setError(
          tx(
            'Ingresa un monto positivo en USD, con hasta dos decimales.',
            'Enter a positive USD amount with up to two decimal places.',
          ),
        );
        return;
      }
      if (!reference) {
        setError(
          tx(
            'Necesitamos una cotización en USD para calcular la propuesta. Actualiza el precio y vuelve a revisar.',
            'A USD quote is required to size this proposal. Refresh the price and review again.',
          ),
        );
        return;
      }
      const calculation = sizeProposalAmount(
        amount,
        reference,
        details.data!.fractionable,
      );
      if (!calculation) {
        setError(
          details.data!.fractionable
            ? tx(
                'El monto es demasiado pequeño para la precisión de esta acción.',
                'This amount is too small for the supported share precision.',
              )
            : tx(
                'Esta acción solo admite unidades completas. Aumenta el monto para proponer al menos una acción.',
                'This stock only supports whole shares. Increase the amount to propose at least one share.',
              ),
        );
        return;
      }
      quantity = calculation.qty;
      price = calculation.price;
      orderType = 'limit';
    } else {
      quantity = proposalDecimal(qty, 9);
      if (!quantity || quantity.replace('.', '').length > 20) {
        setError(
          tx(
            'Ingresa una cantidad positiva, con un máximo de nueve decimales.',
            'Enter a positive quantity with up to nine decimal places.',
          ),
        );
        return;
      }
      if (!details.data!.fractionable && quantity.includes('.')) {
        setError(
          tx(
            'Esta acción solo admite cantidades enteras.',
            'This stock only supports whole-share quantities.',
          ),
        );
        return;
      }
      price = type === 'limit' ? proposalDecimal(limitPrice, 4) : reference;
      if (
        !price ||
        price.replace('.', '').length > 18 ||
        (type === 'limit' &&
          Number(price) >= 1 &&
          (price.split('.')[1]?.length ?? 0) > 2)
      ) {
        setError(
          type === 'limit'
            ? tx(
                'Indica un precio límite positivo: hasta dos decimales, o cuatro si es menor de 1 USD.',
                'Enter a positive limit price: up to two decimals, or four below USD 1.',
              )
            : tx(
                'Actualiza la cotización en USD antes de revisar la propuesta.',
                'Refresh the USD quote before reviewing this proposal.',
              ),
        );
        return;
      }
    }
    if (quantity.replace('.', '').length > 20) {
      setError(
        tx(
          'La cantidad calculada supera el rango permitido. Reduce el monto.',
          'The calculated quantity exceeds the allowed range. Reduce the amount.',
        ),
      );
      return;
    }
    const notional = multiplyOrderValues(quantity, price);
    if (!notional || Number(notional) >= 1e18) {
      setError(
        tx(
          'El importe calculado supera el rango permitido. Revisa los valores.',
          'The calculated amount exceeds the allowed range. Check the values.',
        ),
      );
      return;
    }
    setReview({
      key,
      draft: {
        clientId,
        symbol,
        side,
        qty: quantity,
        type: orderType,
        limitPrice: orderType === 'limit' ? price : '',
      },
      price,
      notional,
      asOf: quote.data?.updated_at ?? quote.data?.as_of ?? null,
    });
  }
  async function confirm() {
    if (!reviewed || lock.current) return;
    lock.current = true;
    setSending(true);
    setError('');
    try {
      const ok = await onCreateProposal(reviewed.draft);
      if (ok !== false) setReview(null);
    } catch {
      setError(
        tx(
          'No se pudo enviar la propuesta. Conservamos tus datos para que puedas reintentar.',
          'Could not send the proposal. Your entries have been kept so you can retry.',
        ),
      );
    } finally {
      lock.current = false;
      setSending(false);
    }
  }
  return (
    <form
      className={styles.panel}
      onSubmit={prepare}
      role="tabpanel"
      noValidate
      aria-label={tx(
        'Formulario de propuesta al cliente',
        'Client proposal form',
      )}
    >
      <header className={styles.header}>
        <span className={styles.icon}>
          <Icon name="file" size={23} />
        </span>
        <div>
          <h3>
            {mode === 'edit'
              ? tx(
                  'Actualizar propuesta de inversión',
                  'Update investment proposal',
                )
              : tx(
                  'Preparar propuesta para un cliente',
                  'Prepare a client proposal',
                )}
          </h3>
          <p>
            {mode === 'edit'
              ? tx(
                  'Los cambios crearán una nueva versión que el cliente deberá volver a aceptar.',
                  'Changes create a new version for the client to accept again.',
                )
              : tx(
                  'Selecciona la empresa, define el importe y revisa la propuesta antes de enviarla.',
                  'Choose the company, set the amount and review the proposal before sending.',
                )}
          </p>
        </div>
      </header>
      <fieldset
        className={styles.fields}
        disabled={sending || brokerClients.length === 0}
      >
        <legend className={styles.srOnly}>
          {tx('Datos de la propuesta', 'Proposal details')}
        </legend>
        {brokerClients.length === 0 && (
          <p className={styles.notice}>
            {tx(
              'Necesitas un cliente vinculado para preparar una propuesta.',
              'You need a linked client to prepare a proposal.',
            )}
          </p>
        )}
        <div className={styles.grid}>
          <div className={styles.field}>
            <label htmlFor="broker-prop-client">
              {tx('Cliente inversionista', 'Investor client')}
            </label>
            <CustomSelect
              id="broker-prop-client"
              disabled={
                sending || mode === 'edit' || brokerClients.length === 0
              }
              value={clientId}
              onChange={(value) => {
                setClientId(value);
                invalidate();
              }}
              placeholder={tx('Selecciona un cliente', 'Select a client')}
              options={brokerClients.map((item) => ({
                value: item.investor_id,
                label: item.name,
              }))}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="broker-prop-side">
              {tx('Operación propuesta', 'Proposed side')}
            </label>
            <CustomSelect
              id="broker-prop-side"
              value={side}
              onChange={(value) => {
                setSide(value as 'buy' | 'sell');
                invalidate();
              }}
              options={[
                { value: 'buy', label: tx('Comprar acciones', 'Buy shares') },
                { value: 'sell', label: tx('Vender acciones', 'Sell shares') },
              ]}
            />
          </div>
        </div>
        <section className={styles.section}>
          <h4>{tx('1. Elige la acción', '1. Choose the stock')}</h4>
          <BrokerInstrumentPicker
            symbol={symbol}
            disabled={sending || brokerClients.length === 0}
            onSelect={(value) => {
              setSymbol(value);
              invalidate();
            }}
          />
        </section>
        {symbol && (
          <section className={styles.section}>
            <InstrumentQuoteCard key={symbol} symbol={symbol} />
            {details.isPending ? (
              <p className={styles.hint} role="status">
                {tx(
                  'Consultando si admite fracciones…',
                  'Checking fractional-share support…',
                )}
              </p>
            ) : details.isError ? (
              <div className={styles.notice} role="alert">
                {tx(
                  'No se pudieron consultar las características de la acción.',
                  'Could not load stock details.',
                )}{' '}
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={() => void details.refetch()}
                >
                  {tx('Reintentar', 'Retry')}
                </button>
              </div>
            ) : (
              <p className={styles.hint}>
                {!eligible
                  ? tx(
                      'Esta acción no está disponible para operar.',
                      'This stock is not tradable.',
                    )
                  : details.data?.fractionable
                    ? tx(
                        'Esta acción admite fracciones.',
                        'This stock supports fractional shares.',
                      )
                    : tx(
                        'Esta acción solo admite unidades completas.',
                        'This stock only supports whole shares.',
                      )}
              </p>
            )}
          </section>
        )}
        <section className={styles.section}>
          <h4>{tx('2. Define la propuesta', '2. Set the proposal')}</h4>
          <div
            className={styles.modes}
            role="group"
            aria-label={tx(
              'Forma de indicar la inversión',
              'Investment sizing',
            )}
          >
            {(['amount', 'shares'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={sizing === value}
                className={sizing === value ? styles.active : styles.secondary}
                onClick={() => {
                  setSizing(value);
                  invalidate();
                }}
              >
                {value === 'amount'
                  ? tx('Por monto en USD', 'By USD amount')
                  : tx('Por cantidad de acciones', 'By share quantity')}
              </button>
            ))}
          </div>
          {sizing === 'amount' ? (
            <div className={styles.grid}>
              <div className={styles.field}>
                <label htmlFor="broker-prop-amount">
                  {side === 'buy'
                    ? tx('Monto en acciones (USD)', 'Stock investment (USD)')
                    : tx(
                        'Valor de acciones a vender (USD)',
                        'Stock value to sell (USD)',
                      )}
                </label>
                <input
                  id="broker-prop-amount"
                  type="text"
                  inputMode="decimal"
                  maxLength={20}
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    invalidate();
                  }}
                  onBlur={() => {
                    const value = proposalDecimal(amount, 2);
                    if (value) setAmount(value);
                  }}
                />
                <small>
                  {tx(
                    'Sin comisiones. Se calculan aparte al registrar la propuesta.',
                    'Excludes fees, calculated separately when the proposal is registered.',
                  )}
                </small>
              </div>
              <p className={styles.notice}>
                {tx(
                  'Calcularemos las acciones con el precio consultado y una orden límite de referencia. El valor puede quedar por debajo del monto elegido, especialmente si solo admite acciones completas.',
                  'Shares are calculated using the quoted price and a reference limit order. Their value may be below the chosen amount, especially with whole shares only.',
                )}
              </p>
            </div>
          ) : (
            <div className={styles.grid}>
              <div className={styles.field}>
                <label htmlFor="broker-prop-qty">
                  {tx('Cantidad de acciones', 'Share quantity')}
                </label>
                <input
                  id="broker-prop-qty"
                  type="text"
                  inputMode="decimal"
                  maxLength={30}
                  value={qty}
                  onChange={(e) => {
                    setQty(e.target.value);
                    invalidate();
                  }}
                  onBlur={() => {
                    const value = proposalDecimal(qty, 9);
                    if (value) setQty(value);
                  }}
                />
                <small>
                  {tx(
                    '1 equivale a una acción. Puedes usar decimales si admite fracciones.',
                    '1 means one share. Use decimals if fractional shares are supported.',
                  )}
                </small>
              </div>
              <div className={styles.field}>
                <label htmlFor="broker-prop-type">
                  {tx('Tipo de orden', 'Order type')}
                </label>
                <CustomSelect
                  id="broker-prop-type"
                  value={type}
                  onChange={(value) => {
                    setType(value as 'market' | 'limit');
                    invalidate();
                  }}
                  options={[
                    {
                      value: 'market',
                      label: tx(
                        'Mercado · Precio disponible al ejecutar',
                        'Market · Available execution price',
                      ),
                    },
                    {
                      value: 'limit',
                      label: tx(
                        'Límite · Precio que tú defines',
                        'Limit · Price you set',
                      ),
                    },
                  ]}
                />
              </div>
              {type === 'limit' && (
                <div className={styles.field}>
                  <label htmlFor="broker-prop-limit">
                    {tx(
                      'Precio límite por acción (USD)',
                      'Limit price per share (USD)',
                    )}
                  </label>
                  <input
                    id="broker-prop-limit"
                    type="text"
                    inputMode="decimal"
                    maxLength={22}
                    value={limitPrice}
                    onChange={(e) => {
                      setLimitPrice(e.target.value);
                      invalidate();
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </section>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {!reviewed && (
          <button
            type="submit"
            className={styles.primary}
            disabled={
              !eligible ||
              !client ||
              ((sizing === 'amount' || type === 'market') && !reference)
            }
          >
            <Icon name="check" size={16} />
            {tx('Revisar propuesta', 'Review proposal')}
          </button>
        )}
        {reviewed && (
          <section
            className={styles.review}
            aria-label={tx('Resumen de la propuesta', 'Proposal summary')}
          >
            <div className={styles.identity}>
              <AssetLogo symbol={symbol} />
              <div>
                <h4>
                  {tx('3. Revisa antes de enviar', '3. Review before sending')}
                </h4>
                <p>
                  {client?.name} · {symbol}{' '}
                  {details.data?.name ? `· ${details.data.name}` : ''}
                </p>
              </div>
            </div>
            <dl>
              <div>
                <dt>{tx('Operación', 'Side')}</dt>
                <dd>
                  {side === 'buy' ? tx('Compra', 'Buy') : tx('Venta', 'Sell')}
                </dd>
              </div>
              <div>
                <dt>{tx('Acciones propuestas', 'Proposed shares')}</dt>
                <dd>{formatShareQuantity(reviewed.draft.qty, locale)}</dd>
              </div>
              <div>
                <dt>{tx('Precio usado por acción', 'Price used per share')}</dt>
                <dd>
                  {formatUsd(reviewed.price, {
                    withCode: true,
                    maximumFractionDigits: 4,
                  })}
                </dd>
              </div>
              <div>
                <dt>{tx('Tipo de orden', 'Order type')}</dt>
                <dd>
                  {reviewed.draft.type === 'limit'
                    ? tx('Límite', 'Limit')
                    : tx('Mercado', 'Market')}
                </dd>
              </div>
              <div className={styles.total}>
                <dt>
                  {side === 'buy'
                    ? tx(
                        'Valor propuesto en acciones',
                        'Proposed stock investment',
                      )
                    : tx('Valor estimado de venta', 'Estimated sale value')}
                </dt>
                <dd>{formatUsd(reviewed.notional, { withCode: true })}</dd>
              </div>
              <div>
                <dt>{tx('Comisiones y total', 'Fees and total')}</dt>
                <dd>
                  {tx('Se confirman al registrar', 'Confirmed on registration')}
                </dd>
              </div>
            </dl>
            {reviewed.asOf && (
              <p className={styles.hint}>
                {tx('Fecha de la cotización:', 'Quote timestamp:')}{' '}
                {formatMarketDateTime(reviewed.asOf, locale, {
                  timeZone: 'America/New_York',
                })}{' '}
                ET
              </p>
            )}
            <p className={styles.hint}>
              {tx(
                'Enviar la propuesta no ejecuta una compra o venta. El cliente revisará las condiciones y la versión vigente antes de aceptarla.',
                'Sending a proposal does not execute a trade. The client reviews the terms and current version before accepting.',
              )}
            </p>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.primary}
                onClick={() => void confirm()}
                disabled={sending}
              >
                {sending
                  ? tx('Enviando…', 'Sending…')
                  : mode === 'edit'
                    ? tx('Guardar nueva versión', 'Save new version')
                    : tx(
                        'Enviar propuesta al cliente',
                        'Send proposal to client',
                      )}
              </button>
              <button
                type="button"
                className={styles.secondary}
                disabled={sending}
                onClick={() => setReview(null)}
              >
                {tx('Volver a editar', 'Back to editing')}
              </button>
            </div>
          </section>
        )}
      </fieldset>
    </form>
  );
}
