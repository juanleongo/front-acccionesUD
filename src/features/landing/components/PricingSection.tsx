'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { getCurrentUser } from '@/features/dashboard/client';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useLocale } from '@/lib/i18n';
import { publicSubscriptionPricing as pricing } from '../data/subscription-pricing';
import styles from '../pricing.module.css';

export function PricingSection() {
  const { tx, intl } = useLocale();
  // Same key and reader as Header: this observer shares its existing request.
  const { data: user } = useQuery({
    queryKey: ['users', 'me'],
    queryFn: ({ signal }) => getCurrentUser(signal),
    retry: false,
  });
  const number = new Intl.NumberFormat(intl, { maximumFractionDigits: 2 });
  const money = (cents: number) => `${number.format(cents / 100)} USD`;
  const annualSaving = pricing.monthlyCents * 12 - pricing.annualCents;
  const premiumHref = user ? '/dashboard/premium' : '/login';
  const premiumLabel = user?.is_premium
    ? tx('Gestionar Premium', 'Manage Premium')
    : user
      ? tx('Ver Premium en mi cuenta', 'View Premium in my account')
      : tx('Empezar con Premium', 'Get started with Premium');
  const basicFeatures = [
    tx('Exploración de acciones de Estados Unidos.', 'Explore U.S. stocks.'),
    tx('Gráficos y herramientas de análisis.', 'Charts and analysis tools.'),
    tx(
      'Órdenes de compra y venta en simulación.',
      'Simulated buy and sell orders.',
    ),
    tx(
      'Portafolio, movimientos y reportes.',
      'Portfolio, account activity and reports.',
    ),
  ];
  const premiumFeatures = [
    tx(
      'Todo lo incluido en la cuenta estándar.',
      'Everything in the standard account.',
    ),
    tx(
      `Hasta ${pricing.watchlistLimit} listas de seguimiento personalizadas.`,
      `Up to ${pricing.watchlistLimit} personalized watchlists.`,
    ),
    tx(
      `Hasta ${pricing.symbolsPerList} acciones organizadas en cada lista.`,
      `Up to ${pricing.symbolsPerList} stocks organized in each watchlist.`,
    ),
    tx(
      'Alertas al alcanzar, superar o cruzar tu precio objetivo.',
      'Alerts when a stock reaches, exceeds or crosses your target price.',
    ),
    tx(
      'Control para pausar y reactivar tus alertas.',
      'Controls to pause and reactivate your alerts.',
    ),
  ];
  const cards: {
    id: string;
    title: string;
    eyebrow: string;
    icon: IconName;
    cents: number;
    period: string;
    description: string;
    features: string[];
    footnote: string;
    href: string;
    action: string;
    featured?: boolean;
  }[] = [
    {
      id: 'standard',
      title: tx('Cuenta estándar', 'Standard account'),
      eyebrow: tx('PARA EMPEZAR', 'GET STARTED'),
      icon: 'grid',
      cents: 0,
      period: tx('de suscripción', 'subscription fee'),
      description: tx(
        'Conoce la plataforma y practica a tu ritmo.',
        'Get to know the platform and practise at your own pace.',
      ),
      features: basicFeatures,
      footnote: tx(
        'Las listas de seguimiento y alertas se habilitan con Premium.',
        'Watchlists and price alerts are available with Premium.',
      ),
      href: user ? '/dashboard' : '/registro',
      action: user
        ? tx('Ir a mi cuenta', 'Go to my account')
        : tx('Crear cuenta estándar', 'Create a standard account'),
    },
    {
      id: 'monthly',
      title: tx('Premium mensual', 'Monthly Premium'),
      eyebrow: tx('MES A MES', 'MONTH BY MONTH'),
      icon: 'star',
      cents: pricing.monthlyCents,
      period: tx('por mes', 'per month'),
      description: tx(
        'Añade seguimiento personalizado con renovación mensual.',
        'Add personalized tracking with monthly renewal.',
      ),
      features: premiumFeatures,
      footnote: tx(
        'Cobro mensual. Puedes cancelar la próxima renovación.',
        'Billed monthly. You can cancel the next renewal.',
      ),
      href: premiumHref,
      action: premiumLabel,
    },
    {
      id: 'annual',
      title: tx('Premium anual', 'Annual Premium'),
      eyebrow: tx(
        'UN AÑO PARA SEGUIR TUS IDEAS',
        'A YEAR TO FOLLOW YOUR IDEAS',
      ),
      icon: 'calendar',
      cents: pricing.annualCents,
      period: tx('por año · un solo cobro', 'per year · one charge'),
      description: tx(
        'Las mismas herramientas de Premium, con ahorro anual.',
        'The same Premium tools, with annual savings.',
      ),
      features: premiumFeatures,
      footnote: tx(
        `Ahorras ${money(annualSaving)} frente a 12 pagos mensuales.`,
        `Save ${money(annualSaving)} compared with 12 monthly payments.`,
      ),
      href: premiumHref,
      action: premiumLabel,
      featured: true,
    },
  ];
  return (
    <section
      id="planes"
      className={styles.section}
      aria-labelledby="pricing-title"
    >
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <span className={styles.eyebrow}>
              {tx('UN PLAN PARA CADA RITMO', 'A PLAN FOR EVERY PACE')}
            </span>
            <h2 id="pricing-title">
              {tx('Empieza a tu ritmo.', 'Start at your own pace.')}
              <br />
              <span>
                {tx('Amplía tus posibilidades.', 'Expand your possibilities.')}
              </span>
            </h2>
            <p>
              {tx(
                'Comienza con una cuenta estándar o añade herramientas para seguir las acciones que te interesan. Tú eliges cómo continuar.',
                'Start with a standard account or add tools to follow the stocks you care about. You choose how to continue.',
              )}
            </p>
          </div>
        </header>
        <div className={styles.grid}>
          {cards.map((card) => (
            <article
              key={card.id}
              className={styles.card}
              data-plan={card.id}
              data-featured={!!card.featured}
              aria-labelledby={`plan-${card.id}-title`}
            >
              <div className={styles.cardTop}>
                <span className={styles.icon}>
                  <Icon name={card.icon} size={22} />
                </span>
                <span className={styles.tag}>
                  {card.featured
                    ? tx('Más ahorro', 'Save more')
                    : card.id === 'standard'
                      ? tx('Sin suscripción', 'No subscription')
                      : tx('Flexible', 'Flexible')}
                </span>
              </div>
              <div className={styles.cardIntro}>
                <span className={styles.eyebrow}>{card.eyebrow}</span>
                <h3 id={`plan-${card.id}-title`}>{card.title}</h3>
                <p>{card.description}</p>
              </div>
              <div className={styles.priceBlock} data-price-block>
                <div className={styles.price}>
                  <strong>{number.format(card.cents / 100)}</strong>
                  <span>{pricing.currency}</span>
                </div>
                <span className={styles.period}>{card.period}</span>
                <p className={styles.priceHint}>
                  {card.id === 'annual'
                    ? tx(
                        `Equivale a ${money(pricing.annualCents / 12)} al mes.`,
                        `Equivalent to ${money(pricing.annualCents / 12)} per month.`,
                      )
                    : card.id === 'monthly'
                      ? tx(
                          'Elige continuar mes a mes.',
                          'Choose to continue month by month.',
                        )
                      : tx(
                          'Sin cuota mensual de suscripción.',
                          'No monthly subscription fee.',
                        )}
                </p>
              </div>
              <ul className={styles.features}>
                {card.features.map((feature) => (
                  <li key={feature}>
                    <Icon name="check" size={18} />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <div className={styles.cardFooter}>
                <p>{card.footnote}</p>
                <Link
                  className={
                    card.id === 'standard'
                      ? styles.secondaryButton
                      : styles.primaryButton
                  }
                  href={card.href}
                >
                  {card.action}
                  <Icon name="arrow" size={17} />
                </Link>
              </div>
            </article>
          ))}
        </div>
        <div className={styles.conditions}>
          <div>
            <span className={styles.smallIcon}>
              <Icon name="coin" size={20} />
            </span>
            <div>
              <h3>
                {tx(
                  'Suscripción y operaciones, por separado',
                  'Subscription and trading, separately',
                )}
              </h3>
              <p>
                {tx(
                  'El precio del plan corresponde a la suscripción. Revisa los costos de cada orden en su vista previa antes de confirmar.',
                  'Plan prices cover the subscription. Review each order’s costs in its preview before confirming.',
                )}
              </p>
            </div>
          </div>
          <div>
            <span className={styles.smallIcon}>
              <Icon name="calendar" size={20} />
            </span>
            <div>
              <h3>{tx('Tú decides la renovación', 'You control renewal')}</h3>
              <p>
                {tx(
                  'Premium se renueva automáticamente. Si cancelas, conservas el acceso hasta el final del período contratado.',
                  'Premium renews automatically. If you cancel, access continues until the end of the billing period.',
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
