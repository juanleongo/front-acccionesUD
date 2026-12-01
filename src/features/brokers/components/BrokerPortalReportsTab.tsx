'use client';

import { useState, type FormEvent } from 'react';
import type { BrokerDirectoryItem } from '../brokers-types';
import type { ProfileInput } from '../brokers-schemas';
import { Icon } from '@/components/ui/Icon';
import { formatUsd } from '@/lib/formatters';
import { formatShareQuantity } from '@/lib/share-quantity';
import { formatBrokerOrderType } from '../broker-labels';
import { useLocale } from '@/lib/i18n';
import styles from '../brokers.module.css';

export interface PendingOrderReviewItem {
  id: string;
  investor_name: string;
  symbol: string;
  side: string;
  qty: string;
  type: string;
  order_class?: string | undefined;
  time_in_force?: string | undefined;
  stop_price?: string | null | undefined;
  trail_price?: string | null | undefined;
  trail_percent?: string | null | undefined;
  limit_price: string;
  notional_usd: string;
  status: string;
}

export function BrokerPortalReviewsTab({
  pendingOrderReviews,
  onApproveOrder,
  onRejectOrder,
}: {
  pendingOrderReviews: PendingOrderReviewItem[];
  onApproveOrder: (order: PendingOrderReviewItem) => void;
  onRejectOrder: (order: PendingOrderReviewItem) => void;
}) {
  const { tx, locale } = useLocale();
  return (
    <div className={styles.card} role="tabpanel">
      <div className={styles.cardHeader}>
        <div className={styles.cardHeaderInfo}>
          <h3 className={styles.cardTitle}>
            {tx('Bandeja de órdenes en revisión', 'Order Review Inbox')}
          </h3>
          <p className={styles.cardDesc}>
            {tx(
              'Supervisa las órdenes enviadas por tus clientes.',
              'Review orders submitted by your clients.',
            )}
          </p>
        </div>
      </div>

      <div className={styles.controlsGrid}>
        {pendingOrderReviews.length === 0 ? (
          <div className={styles.emptyNoticeCompact}>
            {tx(
              'No hay órdenes pendientes de revisión en esta bandeja.',
              'There are no orders awaiting review in this inbox.',
            )}
          </div>
        ) : (
          pendingOrderReviews.map((ord) => (
            <div key={ord.id} className={styles.controlBox}>
              <div className={styles.controlTop}>
                <div className={styles.proposalTitleGroup}>
                  <span
                    className={
                      ord.side === 'buy' ? styles.sideBuy : styles.sideSell
                    }
                  >
                    {ord.side === 'buy'
                      ? tx('Compra', 'Buy')
                      : tx('Venta', 'Sell')}
                  </span>
                  <strong className={styles.proposalSymbol}>
                    {formatShareQuantity(ord.qty, locale)} {ord.symbol}
                  </strong>
                </div>
                <span className={styles.badgeWarning}>
                  {tx('En revisión', 'In review')}
                </span>
              </div>

              <div>
                <div className={styles.controlTitle}>
                  {ord.investor_name ||
                    tx(
                      'Cliente no informado en este resumen',
                      'Client not provided in this summary',
                    )}
                </div>
                <p className={styles.controlHint}>
                  {tx('Orden:', 'Order:')} {ord.id}
                </p>
                <p className={styles.controlHint}>
                  {tx('Modalidad:', 'Type:')}{' '}
                  {formatBrokerOrderType(ord.type, locale)} ·{' '}
                  {tx('Monto estimado:', 'Est. total:')}{' '}
                  <strong>
                    {formatUsd(ord.notional_usd, { withCode: true })}
                  </strong>
                </p>
                {ord.limit_price && (
                  <p className={styles.controlHint}>
                    {tx('Precio límite:', 'Limit price:')}{' '}
                    {formatUsd(ord.limit_price, { withCode: true })}
                  </p>
                )}
                {ord.stop_price != null && (
                  <p className={styles.controlHint}>
                    {tx('Precio de activación:', 'Stop price:')}{' '}
                    {formatUsd(ord.stop_price, { withCode: true })}
                  </p>
                )}
                {ord.trail_price != null && (
                  <p className={styles.controlHint}>
                    {tx(
                      'Distancia del stop (USD):',
                      'Trailing distance (USD):',
                    )}{' '}
                    {formatUsd(ord.trail_price, { withCode: true })}
                  </p>
                )}
                {ord.trail_percent != null && (
                  <p className={styles.controlHint}>
                    {tx('Distancia del stop (%):', 'Trailing distance (%):')}{' '}
                    {formatShareQuantity(ord.trail_percent, locale)}%
                  </p>
                )}
                {ord.time_in_force && (
                  <p className={styles.controlHint}>
                    {tx('Vigencia:', 'Time in force:')}{' '}
                    {ord.time_in_force === 'day'
                      ? tx('Durante la sesión', 'Day')
                      : ord.time_in_force === 'gtc'
                        ? tx('Hasta cancelar', 'Good till canceled')
                        : ord.time_in_force}
                  </p>
                )}
                {ord.order_class === 'bracket' && (
                  <p className={styles.controlHint}>
                    {tx(
                      'Orden bracket: incluye toma de ganancias y stop loss. Este resumen no detalla sus órdenes de protección.',
                      'Bracket order: includes take profit and stop loss. This summary does not detail its protective legs.',
                    )}
                  </p>
                )}
              </div>

              <div className={styles.btnRow}>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => onApproveOrder(ord)}
                >
                  {tx('✓ Aprobar Orden del Cliente', '✓ Approve Client Order')}
                </button>
                <button
                  type="button"
                  className={styles.dangerBtn}
                  onClick={() => onRejectOrder(ord)}
                >
                  {tx('Devolver para corrección', 'Return for changes')}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function BrokerPortalProfileTab({
  onSaveProfile,
  profile,
}: {
  profile: BrokerDirectoryItem;
  onSaveProfile: (body: ProfileInput) => void;
}) {
  const { tx } = useLocale();
  const [specialty, setSpecialty] = useState(profile.specialty);
  const [years, setYears] = useState(String(profile.years_experience));
  const [certs, setCerts] = useState(profile.certifications.join(', '));
  const [desc, setDesc] = useState(profile.description ?? '');
  const [error, setError] = useState('');

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const numericYears = Number(years);
    if (!specialty.trim()) {
      setError(
        tx(
          'Indica tu especialidad bursátil principal.',
          'Enter your primary equity advisory specialty.',
        ),
      );
      return;
    }
    if (
      !Number.isInteger(numericYears) ||
      numericYears < 0 ||
      numericYears > 60
    ) {
      setError(
        tx(
          'Ingresa los años de experiencia entre 0 y 60.',
          'Enter years of experience between 0 and 60.',
        ),
      );
      return;
    }
    setError('');
    onSaveProfile({
      specialty: specialty.trim(),
      years_experience: numericYears,
      certifications: certs
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      description: desc,
    });
  }

  return (
    <form
      className={styles.card}
      onSubmit={handleSubmit}
      role="tabpanel"
      noValidate
    >
      <div className={styles.cardHeader}>
        <div className={styles.cardHeaderInfo}>
          <h3 className={styles.cardTitle}>
            {tx(
              'Actualizar Mi Perfil Profesional en el Directorio',
              'Update My Directory Professional Profile',
            )}
          </h3>
          <p className={styles.cardDesc}>
            {tx(
              'Estos datos son públicos en el directorio de asesores e impulsan las recomendaciones para nuevos inversionistas.',
              'This profile is public in the advisor directory and helps investors discover your practice.',
            )}
          </p>
        </div>
      </div>

      <div className={styles.formGrid}>
        <div className={styles.fieldGroup}>
          <label htmlFor="broker-prof-specialty" className={styles.fieldLabel}>
            {tx('Especialidad Bursátil', 'Market Specialty')}
          </label>
          <input
            id="broker-prof-specialty"
            type="text"
            className={styles.inputField}
            value={specialty}
            onChange={(e) => {
              setSpecialty(e.target.value);
              setError('');
            }}
            required
          />
        </div>
        <div className={styles.fieldGroup}>
          <label htmlFor="broker-prof-years" className={styles.fieldLabel}>
            {tx('Años de Experiencia (0–60)', 'Years of Experience (0–60)')}
          </label>
          <input
            id="broker-prof-years"
            type="number"
            min={0}
            max={60}
            className={styles.inputField}
            value={years}
            onChange={(e) => {
              setYears(e.target.value);
              setError('');
            }}
            required
          />
        </div>
        <div className={styles.fieldGroup}>
          <label htmlFor="broker-prof-certs" className={styles.fieldLabel}>
            {tx(
              'Certificaciones (separadas por coma)',
              'Certifications (comma-separated)',
            )}
          </label>
          <input
            id="broker-prof-certs"
            type="text"
            className={styles.inputField}
            value={certs}
            onChange={(e) => {
              setCerts(e.target.value);
              setError('');
            }}
            required
          />
        </div>
        <div className={styles.fieldGroup}>
          <label htmlFor="broker-prof-desc" className={styles.fieldLabel}>
            {tx(
              'Descripción / Biografía Profesional',
              'Professional Summary / Bio',
            )}
          </label>
          <input
            id="broker-prof-desc"
            type="text"
            className={styles.inputField}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <p role="alert" className={styles.formError}>
          {error}
        </p>
      )}

      <div className={styles.btnRow}>
        <button type="submit" className={styles.primaryBtn}>
          <Icon name="check" size={15} />
          {tx('Guardar Perfil de Comisionista', 'Save Broker Profile')}
        </button>
      </div>
    </form>
  );
}
