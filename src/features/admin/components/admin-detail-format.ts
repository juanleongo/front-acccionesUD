import { formatMarketDateTime, formatUsd } from '@/lib/formatters';
import { formatShareQuantity } from '@/lib/share-quantity';
import { tx, type Locale } from '@/lib/i18n/locale';

const labels: Record<string, readonly [string, string]> = {
  by_level: ['Por nivel de experiencia', 'By experience level'],
  by_interest: ['Por interés', 'By interest'],
  by_market: ['Por bolsa', 'By exchange'],
  by_side: ['Por operación', 'By order side'],
  by_broker: ['Por vínculo con comisionista', 'By broker relationship'],
  beginner: ['Principiante', 'Beginner'],
  experienced: ['Con experiencia', 'Experienced'],
  unspecified: ['Sin especificar', 'Unspecified'],
  with_broker: ['Con comisionista', 'With a broker'],
  without_broker: ['Sin comisionista', 'Without a broker'],
  buy: ['Compras', 'Buys'],
  sell: ['Ventas', 'Sells'],
  commissions: ['Comisiones', 'Commissions'],
  subscriptions: ['Suscripciones', 'Subscriptions'],
  complete: ['Cifra completa', 'Complete figure'],
  historical_terms_unknown_count: [
    'Operaciones sin tarifa histórica',
    'Orders without historical fees',
  ],
  excluded_non_usd_payments: [
    'Pagos excluidos por otra moneda',
    'Payments excluded for another currency',
  ],
  schedule: ['Horario habitual', 'Default schedule'],
  default_schedule: ['Horario habitual', 'Default schedule'],
  overrides: ['Excepciones de horario', 'Schedule exceptions'],
  timezone: ['Zona horaria', 'Timezone'],
  time_zone: ['Zona horaria', 'Timezone'],
  market: ['Bolsa', 'Exchange'],
  market_code: ['Bolsa', 'Exchange'],
  weekday: ['Día de la semana', 'Weekday'],
  weekdays: ['Días de la semana', 'Weekdays'],
  open_time: ['Hora de apertura', 'Opening time'],
  close_time: ['Hora de cierre', 'Closing time'],
  open: ['Apertura', 'Open'],
  close: ['Cierre', 'Close'],
  opens_at: ['Apertura', 'Opens at'],
  closes_at: ['Cierre', 'Closes at'],
  date: ['Fecha', 'Date'],
  from: ['Desde', 'From'],
  to: ['Hasta', 'To'],
  value: ['Valor', 'Value'],
  as_of: ['Corte de datos', 'Data as of'],
  is_closed: ['Jornada cerrada', 'Closed session'],
  reason: ['Motivo', 'Reason'],
  status: ['Estado', 'Status'],
  state: ['Estado', 'State'],
  effective_from: ['Vigente desde', 'Effective from'],
  pending: ['Pendiente', 'Pending'],
  active: ['Activo', 'Active'],
  pending_broker_activation: ['Pendiente de activación', 'Pending activation'],
  inactive: ['Inactivo', 'Inactive'],
  disabled: ['Suspendido', 'Disabled'],
  failed: ['Fallidos', 'Failed'],
  sent: ['Enviados', 'Sent'],
  delivered: ['Entregado', 'Delivered'],
  queued: ['En cola', 'Queued'],
  processed: ['Procesado', 'Processed'],
  completed: ['Completado', 'Completed'],
  rejected: ['Rechazado', 'Rejected'],
  approved: ['Aprobado', 'Approved'],
  canceled: ['Cancelado', 'Canceled'],
  cancelled: ['Cancelado', 'Cancelled'],
  paid: ['Pagado', 'Paid'],
  draft: ['Borrador', 'Draft'],
  pending_checkout: ['Pago por completar', 'Checkout pending'],
  title: ['Título', 'Title'],
  message: ['Mensaje', 'Message'],
  channels: ['Canales', 'Channels'],
  deliveries: ['Entregas por canal', 'Delivery by channel'],
  recipients: ['Destinatarios', 'Recipients'],
  target_user_id: ['Identificador del destinatario', 'Recipient ID'],
  user_id: ['Identificador del usuario', 'User ID'],
  actor_user_id: ['Identificador del responsable', 'Actor ID'],
  actor_id: ['Identificador del responsable', 'Actor ID'],
  actor_name: ['Responsable', 'Actor'],
  actor_type: ['Tipo de responsable', 'Actor type'],
  entity_type: ['Tipo de entidad', 'Entity type'],
  entity_id: ['Identificador de la entidad', 'Entity ID'],
  from_state: ['Estado anterior', 'Previous state'],
  to_state: ['Estado posterior', 'Next state'],
  target_id: ['Identificador del objetivo', 'Target ID'],
  target_type: ['Tipo de objetivo', 'Target type'],
  id: ['Identificador', 'ID'],
  email: ['Correo electrónico', 'Email address'],
  in_app: ['Aplicación', 'In-app'],
  sms: ['SMS', 'SMS'],
  telegram: ['Telegram', 'Telegram'],
  source: ['Origen', 'Source'],
  action: ['Acción', 'Action'],
  event: ['Evento', 'Event'],
  event_type: ['Tipo de evento', 'Event type'],
  payload: ['Datos del evento', 'Event data'],
  created_at: ['Fecha de creación', 'Created at'],
  occurred_at: ['Fecha del evento', 'Occurred at'],
  updated_at: ['Última actualización', 'Updated at'],
  signed_at: ['Fecha de autorización', 'Signed at'],
  first_submitted_at: ['Primer envío', 'First submission'],
  created_by: ['Creado por', 'Created by'],
  signed_by: ['Autorizado por', 'Signed by'],
  authorization_method: ['Método de autorización', 'Authorization method'],
  administrator_created: ['Administrador creado', 'Administrator created'],
  staff_account_created: ['Cuenta de personal creada', 'Staff account created'],
  broker_activated: ['Comisionista activado', 'Broker activated'],
  premium_changed: ['Plan prémium actualizado', 'Premium plan updated'],
  role_assignment_created: ['Rol asignado', 'Role assigned'],
  role_assignment_revoked: ['Rol revocado', 'Role revoked'],
  kyc_reconciled: [
    'Verificación de identidad actualizada',
    'Identity verification reconciled',
  ],
  admin_notification_sent: ['Notificación enviada', 'Notification sent'],
  admin: ['Administración', 'Administration'],
  administrator: ['Administrador', 'Administrator'],
  auditor_analyst: ['Analista de auditoría', 'Audit analyst'],
  director: ['Director', 'Director'],
  system: ['Sistema', 'System'],
  api: ['API', 'API'],
  manual: ['Manual', 'Manual'],
  alpaca: ['Alpaca', 'Alpaca'],
  stripe: ['Stripe', 'Stripe'],
  user: ['Usuario', 'User'],
  broker: ['Comisionista', 'Broker'],
  investor: ['Inversionista', 'Investor'],
  all_users: ['Todos los usuarios', 'All users'],
  platform: ['Plataforma', 'Platform'],
  order: ['Orden', 'Order'],
  amount: ['Monto', 'Amount'],
  total: ['Total', 'Total'],
  count: ['Cantidad', 'Count'],
  quantity: ['Cantidad de acciones', 'Share quantity'],
  qty: ['Cantidad de acciones', 'Share quantity'],
  symbol: ['Símbolo', 'Symbol'],
  currency: ['Moneda', 'Currency'],
  metadata: ['Información adicional', 'Additional information'],
  attempts: ['Intentos', 'Attempts'],
  account: ['Cuenta', 'Account'],
  trading: ['Órdenes', 'Trading'],
  wallet: ['Billetera', 'Wallet'],
  compliance: ['Cumplimiento', 'Compliance'],
  fees: ['Tarifas', 'Fees'],
  markets: ['Mercados', 'Markets'],
  notifications: ['Notificaciones', 'Notifications'],
  orders: ['Órdenes', 'Orders'],
  brokers: ['Comisionistas', 'Brokers'],
  auth: ['Acceso', 'Access'],
  notification: ['Notificación', 'Notification'],
  submitted: ['Enviado', 'Submitted'],
  filled: ['Ejecutado', 'Filled'],
  partially_filled: ['Ejecutado parcialmente', 'Partially filled'],
  accepted: ['Aceptado', 'Accepted'],
  expired: ['Expirado', 'Expired'],
  scheduled: ['Programado', 'Scheduled'],
  authorized: ['Autorizado', 'Authorized'],
  revoked: ['Revocado', 'Revoked'],
  ended: ['Finalizado', 'Ended'],
};

export function adminDetailLabel(key: string, locale: Locale) {
  return labels[key] ? tx(locale, ...labels[key]) : key.replaceAll('_', ' ');
}

export type DetailRow = { path: string[]; value: unknown };
export type DeliveryGroup = {
  path: string[];
  channels: {
    channel: string;
    sent: unknown;
    failed: unknown;
    pending: unknown;
  }[];
};
export type ChannelGroup = { path: string[]; channels: string[] };

/** Preserve every leaf and its path, including empty containers and extra delivery metadata. */
export function collectAdminDetails(
  value: Record<string, unknown>,
  structuredGroups = true,
) {
  const rows: DetailRow[] = [];
  const deliveries: DeliveryGroup[] = [];
  const channels: ChannelGroup[] = [];
  function walk(content: unknown, path: string[]) {
    const key = path.at(-1);
    if (Array.isArray(content)) {
      if (
        structuredGroups &&
        key === 'channels' &&
        content.length &&
        content.every((item) => typeof item === 'string')
      ) {
        channels.push({ path, channels: content });
      } else if (content.length) {
        content.forEach((item, index) =>
          walk(item, [...path, String(index + 1)]),
        );
      } else rows.push({ path, value: content });
      return;
    }
    if (content && typeof content === 'object') {
      const entries = Object.entries(content);
      if (
        structuredGroups &&
        key === 'deliveries' &&
        entries.length &&
        entries.every(
          ([, item]) =>
            item && typeof item === 'object' && !Array.isArray(item),
        )
      ) {
        deliveries.push({
          path,
          channels: entries.map(([channel, item]) => {
            const record = item as Record<string, unknown>;
            Object.entries(record).forEach(([field, fieldValue]) => {
              if (!['sent', 'failed', 'pending'].includes(field))
                walk(fieldValue, [...path, channel, field]);
            });
            return {
              channel,
              sent: record.sent,
              failed: record.failed,
              pending: record.pending,
            };
          }),
        });
      } else if (entries.length) {
        entries.forEach(([name, item]) => walk(item, [...path, name]));
      } else rows.push({ path, value: content });
      return;
    }
    rows.push({ path, value: content });
  }
  Object.entries(value).forEach(([name, content]) => walk(content, [name]));
  return { rows, deliveries, channels };
}

function identifierPath(path: string[]) {
  return path.some(
    (key) =>
      /(^|_)(id|ids|uuid|code|phone|number|reference|ref)$/.test(key) ||
      ['symbol', 'account_number', 'routing_number'].includes(key),
  );
}

export function formatAdminDetail(
  value: unknown,
  path: string[],
  locale: Locale,
  unit?: string,
): string {
  if (value == null) return tx(locale, 'No informado', 'Not provided');
  if (Array.isArray(value)) return tx(locale, 'Sin registros', 'No records');
  if (typeof value === 'object')
    return tx(locale, 'Sin desglose adicional', 'No additional breakdown');
  if (typeof value === 'boolean')
    return value ? tx(locale, 'Sí', 'Yes') : tx(locale, 'No', 'No');
  const field = [...path].reverse().find((key) => !/^\d+$/.test(key)) ?? '';
  if (
    [
      'title',
      'message',
      'description',
      'reason',
      'note',
      'notes',
      'name',
      'label',
    ].includes(field)
  )
    return String(value);
  if (identifierPath(path)) return String(value);
  if (
    /(^|_)(qty|quantity)$/.test(field) &&
    (typeof value === 'string' || typeof value === 'number')
  )
    return formatShareQuantity(value, locale);
  if (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T/.test(value) &&
    !Number.isNaN(Date.parse(value))
  )
    return `${formatMarketDateTime(value, locale, { timeZone: 'America/New_York' })} ET`;
  if (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value))
  )
    return new Intl.DateTimeFormat(locale, {
      timeZone: 'UTC',
      dateStyle: 'medium',
    }).format(new Date(`${value}T00:00:00Z`));
  if (
    (typeof value === 'number' ||
      (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value))) &&
    Number.isFinite(Number(value))
  ) {
    const count = path.some(
      (key) =>
        /(^|_)(count|counts|qty|quantity|recipients|sent|failed|pending|weekday|weekdays|attempts)$/.test(
          key,
        ) || key.startsWith('excluded_'),
    );
    // Numeric identifiers and leading-zero reference strings must remain intact.
    if (typeof value === 'string' && /^0\d/.test(value)) return value;
    if (
      typeof value === 'string' &&
      /^-?\d+$/.test(value) &&
      !Number.isSafeInteger(Number(value))
    )
      return new Intl.NumberFormat(locale).format(BigInt(value));
    return unit === 'USD' && !count
      ? formatUsd(value, { withCode: true })
      : new Intl.NumberFormat(locale, { maximumFractionDigits: 20 }).format(
          Number(value),
        );
  }
  if (
    typeof value === 'string' &&
    ['status', 'state', 'from_state', 'to_state'].includes(path.at(-1) ?? '')
  ) {
    const state = value.toLowerCase();
    if (state === 'sent') return tx(locale, 'Enviado', 'Sent');
    if (state === 'failed') return tx(locale, 'Fallido', 'Failed');
    if (labels[state]) return adminDetailLabel(state, locale);
  }
  const enumField = [
    'status',
    'state',
    'from_state',
    'to_state',
    'action',
    'event',
    'event_type',
    'source',
    'channel',
    'channels',
    'role',
    'roles',
    'actor_type',
    'target_type',
    'entity_type',
    'authorization_method',
  ].includes(field);
  return typeof value === 'string' && enumField && labels[value]
    ? adminDetailLabel(value, locale)
    : String(value);
}
