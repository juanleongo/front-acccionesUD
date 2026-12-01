'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchPortfolioPositions } from '@/features/portfolio';
import { AdvisorSummaryCard } from '@/features/brokers';
import { formatPersonName } from '@/lib/format-person-name';
import { formatPercent, formatUsd } from '@/lib/formatters';
import { formatShareQuantity } from '@/lib/share-quantity';
import { useLocale } from '@/lib/i18n';
import { Icon } from '@/components/ui/Icon';
import { LoadingState } from '@/components/ui/LoadingState';
import { MarketSessionSummary } from '@/features/markets/client';
import type { WalletBalance } from '@/features/wallet';
import {
  setGuideDismissedPreference,
  type DashboardSection,
} from '../dashboard-constants';
import type { UserProfile } from '../user-api';
import { fetchCommissionTotals } from '../commission-api';
import styles from '../dashboard.module.css';

export interface DashboardOverviewSectionProps {
  user: UserProfile | undefined;
  realWallet: WalletBalance | null | undefined;
  hasRealAccount: boolean;
  isLoadingData?: boolean;
  guideDismissed: boolean;
  onNavigate: (section: DashboardSection) => void;
  onStartOrderForSymbol: (symbol: string) => void;
  onOpenKycModal: () => void;
  onExploreAdvisors?: () => void;
}

export function DashboardOverviewSection({
  user,
  realWallet,
  hasRealAccount,
  isLoadingData = false,
  guideDismissed,
  onNavigate,
  onStartOrderForSymbol,
  onOpenKycModal,
  onExploreAdvisors,
}: DashboardOverviewSectionProps) {
  const { locale, tx } = useLocale();
  const through = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const from = `${through.slice(0, 7)}-01`;
  const commissions = useQuery({
    queryKey: ['commissions', user?.user_id, from, through],
    queryFn: ({ signal }) => fetchCommissionTotals(from, through, signal),
    enabled: Boolean(user) && hasRealAccount,
    retry: false,
  });
  const nonWithdrawableCash = realWallet?.reserved_balance_usd ?? 0;
  const metrics = [
    {
      title: tx('Dinero total de tu cuenta', 'Total account value'),
      description: tx(
        'Efectivo y valor neto de tus posiciones',
        'Cash and the net value of your positions',
      ),
      value: realWallet?.equity_usd,
      note: tx('Sincronizado con tu billetera', 'Synced with your wallet'),
      icon: 'wallet',
      tone: 'blue',
    },
    {
      title: tx('Disponible para invertir', 'Available to invest'),
      description: tx(
        'Poder de compra en bolsas de EE. UU.',
        'Buying power on U.S. exchanges',
      ),
      value: realWallet?.buying_power_usd,
      note:
        (realWallet?.buying_power_usd ?? 0) > 0
          ? tx(
              'Listo para comprar acciones en EE. UU.',
              'Ready to buy U.S. stocks',
            )
          : tx('Sin saldo para nuevas compras', 'No balance for new purchases'),
      icon: 'coin',
      tone: 'accent',
    },
    {
      title: tx('Efectivo retirable a banco', 'Withdrawable cash'),
      description: tx(
        'Saldo habilitado para transferir a tu banco',
        'Balance cleared for transfer to your bank',
      ),
      value: realWallet?.available_balance_usd,
      note:
        nonWithdrawableCash > 0
          ? tx(
              `Efectivo aún no retirable: ${formatUsd(nonWithdrawableCash, { withCode: true })}`,
              `Cash not yet withdrawable: ${formatUsd(nonWithdrawableCash, { withCode: true })}`,
            )
          : (realWallet?.available_balance_usd ?? 0) > 0
            ? tx(
                'Disponible para retiro bancario',
                'Available for bank withdrawal',
              )
            : tx('Sin efectivo para retirar', 'No cash available to withdraw'),
      icon: 'lock',
      tone: 'warning',
    },
    {
      title: tx('Valor invertido en acciones', 'Value invested in stocks'),
      description: tx(
        'Posiciones de compra abiertas en bolsas de EE. UU.',
        'Open long positions on U.S. exchanges',
      ),
      value: realWallet?.invested_equity_usd,
      note: tx(
        'Valorización actual de tu portafolio',
        'Current market value of these positions',
      ),
      icon: 'shield',
      tone: 'green',
    },
  ] as const;
  const positions = useQuery({
    queryKey: ['portfolio', 'positions'],
    queryFn: ({ signal }) => fetchPortfolioPositions(signal),
    enabled: hasRealAccount,
    retry: false,
    refetchInterval: 30000,
  });
  const stocks = [...(hasRealAccount ? (positions.data?.positions ?? []) : [])]
    .sort((a, b) => Number(b.market_value) - Number(a.market_value))
    .slice(0, 5)
    .map((position) => {
      const pnl = Number(position.unrealized_pnl);
      const cost = Number(position.cost_basis);
      const pct = cost > 0 ? formatPercent(pnl / cost, locale) : '—';
      return {
        symbol: position.symbol,
        name: position.symbol,
        sector: `${formatShareQuantity(position.qty, locale)} ${tx('acciones', 'shares')} · ${position.sector ?? tx('Sector no informado', 'Sector unavailable')}`,
        exchange: position.exchange,
        price: formatUsd(Number(position.price), { withCode: true }),
        negative: pnl < 0,
        change: `${pct} (${pnl > 0 ? '+' : ''}${formatUsd(pnl)})`,
      };
    });
  if (isLoadingData) {
    return (
      <LoadingState
        label={tx(
          'Sincronizando tu resumen financiero…',
          'Syncing your financial summary…',
        )}
        detail={tx(
          'Consultando perfil de usuario, verificación KYC y saldos reales de tu billetera.',
          'Fetching your profile, KYC status, and live wallet balances.',
        )}
      />
    );
  }

  return (
    <>
      <div className={styles.welcome}>
        <div>
          <h2>
            {tx('¡Hola,', 'Hello,')}{' '}
            {user
              ? formatPersonName(user.first_names)
              : tx('Inversionista', 'Investor')}
            !
          </h2>
          {user?.is_premium && user.roles.includes('investor') && (
            <button
              type="button"
              className={styles.premiumAccess}
              onClick={() => onNavigate('premium')}
            >
              <Icon name="star" size={15} />
              {tx('Premium activo', 'Premium active')}
              <Icon name="arrow" size={14} />
            </button>
          )}
        </div>
        <MarketSessionSummary />
      </div>

      {user?.investor_level !== 'experienced' &&
        (guideDismissed ? (
          <div className={styles.didacticCollapsedBar}>
            <span>
              {tx(
                '🎓 Modo Principiante activo · Guía didáctica oculta',
                '🎓 Beginner Mode active · Learning guide hidden',
              )}
            </span>
            <button
              type="button"
              className={styles.didacticToggleBtn}
              onClick={() => setGuideDismissedPreference(false)}
            >
              {tx('Mostrar Guía', 'Show Guide')}
            </button>
          </div>
        ) : (
          <section
            className={styles.didacticGuide}
            aria-label={tx(
              'Guía pedagógica para principiantes',
              'Beginner learning guide',
            )}
          >
            <div className={styles.didacticHeader}>
              <div className={styles.didacticBadge}>
                {tx(
                  '🎓 Guía Didáctica Activa · Modo Principiante',
                  '🎓 Learning Guide Active · Beginner Mode',
                )}
              </div>
              <span className={styles.didacticNote}>
                {tx(
                  'Protección activa: Activos de alta volatilidad y derivados complejos están filtrados para proteger tu curva de aprendizaje.',
                  'Active protection: High-volatility assets and complex derivatives are filtered to support your learning curve.',
                )}
              </span>
              <button
                type="button"
                className={styles.didacticDismissBtn}
                onClick={() => setGuideDismissedPreference(true)}
                title={tx('Ocultar guía didáctica', 'Hide learning guide')}
                aria-label={tx('Ocultar guía didáctica', 'Hide learning guide')}
              >
                {tx('✕ Ocultar', '✕ Hide')}
              </button>
            </div>
            <div className={styles.didacticGrid}>
              <div className={styles.didacticCard}>
                <strong>
                  {tx('1. Órdenes de Mercado (Market)', '1. Market Orders')}
                </strong>
                <p>
                  {tx(
                    'Se ejecutan al instante al mejor precio de oferta en Wall Street. Ideales para tomar posiciones de forma inmediata en USD.',
                    'Execute immediately at the best available price on Wall Street. Ideal for instant entries in USD.',
                  )}
                </p>
              </div>
              <div className={styles.didacticCard}>
                <strong>
                  {tx('2. Órdenes Límite (Limit)', '2. Limit Orders')}
                </strong>
                <p>
                  {tx(
                    'Tú estableces el precio máximo a pagar o el mínimo a recibir. La orden solo se ejecuta si el mercado toca tu cotización objetivo.',
                    'You set the maximum buy price or minimum sell price. The order executes only if the market reaches your target price.',
                  )}
                </p>
              </div>
              <div className={styles.didacticCard}>
                <strong>
                  {tx(
                    '3. Comisión y acompañamiento',
                    '3. Commission & advisory support',
                  )}
                </strong>
                <p>
                  {tx(
                    'Consulta el costo estimado en la vista previa de la orden.',
                    'Review the estimated cost in the order preview.',
                  )}
                </p>
              </div>
            </div>
          </section>
        ))}

      {user && !hasRealAccount && (
        <div className={styles.kycActionBanner}>
          <div>
            <strong>
              {tx(
                '🛡️ Completa tu verificación de identidad (KYC) en EE. UU.',
                '🛡️ Complete your U.S. KYC identity verification',
              )}
            </strong>
            <p>
              {tx(
                'Tu usuario ya está activo, pero aún falta radicar el formulario KYC ante el custodio para habilitar saldo real, depósitos y envío de órdenes.',
                'Your login is active, but the custodian KYC application must still be submitted to unlock wallet balances, deposits, and live trading.',
              )}
            </p>
          </div>
          <button
            type="button"
            className={styles.primary}
            onClick={onOpenKycModal}
          >
            {tx('Completar Trámite KYC →', 'Complete KYC Form →')}
          </button>
        </div>
      )}

      <section
        className={styles.metrics}
        aria-label={tx('Resumen financiero', 'Financial summary')}
      >
        {metrics.map((metric) => (
          <article
            key={metric.icon}
            className={`${styles.metric} ${styles[metric.tone]}`}
          >
            <div className={styles.metricHeading}>
              <div>
                <h3>{metric.title}</h3>
                <p>{metric.description}</p>
              </div>
              <div className={styles.metricIcon}>
                <Icon name={metric.icon} size={18} />
              </div>
            </div>
            <div className={styles.amount}>
              {metric.value == null ? (
                tx('No disponible', 'Unavailable')
              ) : (
                <>
                  {formatUsd(metric.value)} <small>USD</small>
                </>
              )}
            </div>
            {metric.value != null && metric.note && (
              <div className={styles.metricNote}>{metric.note}</div>
            )}
          </article>
        ))}
      </section>

      <div className={styles.columns}>
        <div className={styles.leftColumn}>
          <section className={styles.panel}>
            <div className={styles.panelHeading}>
              <h2>
                <Icon name="trend" size={18} />{' '}
                {tx(
                  'Tus inversiones activas · Principales posiciones',
                  'Your active investments · Top holdings',
                )}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('markets')}
                className={styles.liveMarketsLink}
              >
                {tx('Ver cotizaciones en vivo →', 'View live quotes →')}
              </button>
            </div>
            <div className={styles.tableScroll}>
              <table>
                <thead>
                  <tr>
                    <th>{tx('Activo', 'Asset')}</th>
                    <th>{tx('Bolsa', 'Exchange')}</th>
                    <th>{tx('Precio (USD)', 'Price (USD)')}</th>
                    <th>{tx('Ganancia / pérdida', 'Profit / loss')}</th>
                    <th>{tx('Operación', 'Action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {!hasRealAccount ? (
                    <tr>
                      <td colSpan={5}>
                        {tx(
                          'Vincula tu cuenta KYC para consultar tus inversiones.',
                          'Complete your account verification to see your investments.',
                        )}
                      </td>
                    </tr>
                  ) : positions.isPending ? (
                    <tr>
                      <td colSpan={5} role="status">
                        {tx(
                          'Consultando tus inversiones…',
                          'Loading your investments…',
                        )}
                      </td>
                    </tr>
                  ) : positions.isError && !positions.data ? (
                    <tr>
                      <td colSpan={5} role="alert">
                        No se pudieron cargar tus inversiones.{' '}
                        <button
                          type="button"
                          onClick={() => {
                            void positions.refetch();
                          }}
                        >
                          {tx('Reintentar', 'Retry')}
                        </button>
                      </td>
                    </tr>
                  ) : stocks.length === 0 ? (
                    <tr>
                      <td colSpan={5}>
                        {tx(
                          'Todavía no tienes posiciones abiertas. Tus compras aparecerán cuando se ejecuten.',
                          'You have no open positions yet. Purchases appear once executed.',
                        )}
                      </td>
                    </tr>
                  ) : null}
                  {stocks.map((stock) => (
                    <tr key={stock.symbol}>
                      <td>
                        <div className={styles.company}>
                          <span className={styles.symbol}>{stock.symbol}</span>
                          <div>
                            <strong>{stock.name}</strong>
                            <small>{stock.sector}</small>
                          </div>
                        </div>
                      </td>
                      <td data-label={tx('Bolsa', 'Exchange')}>
                        <span className={styles.exchange}>
                          {stock.exchange}
                        </span>
                      </td>
                      <td
                        className={styles.price}
                        data-label={tx('Precio (USD)', 'Price (USD)')}
                      >
                        {stock.price}
                      </td>
                      <td
                        className={
                          stock.negative ? styles.negative : styles.positive
                        }
                        data-label={tx('Ganancia / pérdida', 'Profit / loss')}
                      >
                        {stock.change}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => onStartOrderForSymbol(stock.symbol)}
                          className={styles.invest}
                        >
                          {tx('Operar', 'Trade')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {positions.data && (
              <p className={styles.investmentSummaryNote}>
                Hasta 5 posiciones, ordenadas por valor de mercado.
                Ganancia/pérdida no realizada frente al costo invertido.
                Actualizado:{' '}
                {new Date(positions.data.positions_as_of).toLocaleString(
                  'es-CO',
                  { timeZone: 'America/Bogota' },
                )}{' '}
                (Colombia).
              </p>
            )}
            {positions.isError && positions.data && (
              <p role="alert">
                {tx(
                  'No se pudo actualizar. Se conserva la última información recibida.',
                  'Could not refresh. Showing the last received information.',
                )}
              </p>
            )}
          </section>

          <section className={styles.portfolio}>
            <div>
              <h2>
                {tx(
                  '¿Quieres ver el detalle completo de tus inversiones?',
                  'Want to inspect the full breakdown of your investments?',
                )}
              </h2>
              <p>
                {tx(
                  'Consulta tus gráficos de rendimiento, la distribución de tus activos, tu perfil de riesgo y tus órdenes ejecutadas.',
                  'View your return charts, asset allocation, risk profile, and executed orders.',
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('portfolio')}
              className={styles.primary}
            >
              {tx('Ver Mi Portafolio Completo', 'Open Full Portfolio')}{' '}
              <Icon name="arrow" size={18} />
            </button>
          </section>
        </div>

        <div className={styles.rightColumn}>
          <section className={styles.panel}>
            <h2>{tx('Comisiones de este mes', 'Commissions this month')}</h2>
            {commissions.data ? (
              <>
                <div className={styles.split}>
                  <span>
                    {commissions.data.totals.complete
                      ? tx('Total confirmado', 'Confirmed total')
                      : tx(
                          'Total parcial confirmado',
                          'Partial confirmed total',
                        )}
                  </span>
                  <strong>
                    {formatUsd(commissions.data.totals.commission, {
                      withCode: true,
                    })}
                  </strong>
                </div>
                <div className={styles.split}>
                  <span>{tx('Plataforma', 'Platform')}</span>
                  <strong>
                    {formatUsd(commissions.data.totals.platform_share, {
                      withCode: true,
                    })}
                  </strong>
                </div>
                <div className={styles.split}>
                  <span>{tx('Comisionista', 'Broker')}</span>
                  <strong>
                    {formatUsd(commissions.data.totals.broker_share, {
                      withCode: true,
                    })}
                  </strong>
                </div>
              </>
            ) : (
              <p className={styles.finePrint}>
                {hasRealAccount && commissions.isPending
                  ? tx('Consultando comisiones…', 'Loading commissions…')
                  : tx(
                      'Comisiones no disponibles.',
                      'Commissions unavailable.',
                    )}
              </p>
            )}
            <p className={styles.commissionDescription}>
              {tx(
                'Consulta el importe de la comisión en la vista previa de cada orden.',
                'Check the commission amount in each order preview.',
              )}
            </p>
            <button
              type="button"
              className={styles.liveMarketsLink}
              onClick={() => onNavigate('orders')}
            >
              {tx('Ir a órdenes', 'Go to orders')}
            </button>
          </section>

          <AdvisorSummaryCard
            userId={user?.user_id}
            onExplore={onExploreAdvisors ?? (() => onNavigate('advisors'))}
            onOpenAdvisor={() => onNavigate('advisors')}
          />
        </div>
      </div>
    </>
  );
}
