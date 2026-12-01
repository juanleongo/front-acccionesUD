import type { Locale } from '@/lib/i18n/locale';
import { tx } from '@/lib/i18n/locale';
import type { IconName } from '@/components/ui/Icon';
import { eventLabels } from './notification-labels';
import type { Notice } from './notifications-api';

type Copy = readonly [string, string, string, string];

const orderUpdates: Record<string, Copy> = {
  scheduled: [
    'Orden programada',
    'Scheduled order',
    'Tu orden quedó programada.',
    'Your order has been scheduled.',
  ],
  price_changed: [
    'Reautoriza tu orden',
    'Reauthorize your order',
    'El precio cambió. Revisa la cotización y vuelve a autorizar la orden.',
    'The price changed. Review the quote and authorize the order again.',
  ],
  broker_review: [
    'Orden en revisión',
    'Order under review',
    'Tu comisionista tiene la orden para revisión.',
    'Your broker has the order for review.',
  ],
  trading_halted: [
    'Negociación pausada',
    'Trading paused',
    'La negociación se pausó. Consulta el estado de tu orden.',
    'Trading was paused. Check your order status.',
  ],
  account_trading_restricted: [
    'Cuenta restringida',
    'Account restricted',
    'Tu cuenta tiene una restricción para operar.',
    'Trading on your account is restricted.',
  ],
  provider_order_not_found: [
    'Orden en revisión',
    'Order under review',
    'El proveedor no encontró la orden. Consulta su estado.',
    'The provider could not find the order. Check its status.',
  ],
  reauthorization_timeout: [
    'Reautorización expirada',
    'Reauthorization expired',
    'Terminó el plazo para volver a autorizar la orden.',
    'The deadline to reauthorize the order has passed.',
  ],
  reauthorization_rejected: [
    'Reautorización rechazada',
    'Reauthorization declined',
    'La orden no recibió la autorización requerida.',
    'The order did not receive the required authorization.',
  ],
  expired: [
    'Orden expirada',
    'Order expired',
    'La vigencia de tu orden terminó.',
    'Your order is no longer valid.',
  ],
  returned_for_changes: [
    'Orden devuelta',
    'Order returned',
    'Tu comisionista devolvió la orden para que revises sus datos.',
    'Your broker returned the order for you to review its details.',
  ],
  schedule_change: [
    'Orden reprogramada',
    'Order rescheduled',
    'El cambio de horario de la bolsa modificó la programación de la orden.',
    'The exchange schedule change affected the order’s timing.',
  ],
  submission_started: [
    'Orden en proceso',
    'Order being submitted',
    'Tu orden se está enviando al mercado.',
    'Your order is being sent to the market.',
  ],
  insufficient_buying_power: [
    'Poder de compra insuficiente',
    'Insufficient buying power',
    'Tu poder de compra no cubre el importe de esta orden.',
    'Your buying power does not cover this order.',
  ],
  insufficient_position: [
    'Acciones insuficientes',
    'Insufficient shares',
    'Las acciones disponibles no alcanzan para esta venta.',
    'The available shares do not cover this sale.',
  ],
  order_rejected: [
    'Orden rechazada',
    'Order rejected',
    'Revisa el estado y los datos de la orden.',
    'Review the order status and details.',
  ],
  alpaca_unavailable: [
    'Proveedor no disponible',
    'Provider unavailable',
    'El proveedor no pudo recibir la orden en ese momento.',
    'The provider could not receive the order at that time.',
  ],
  alpaca_rate_limited: [
    'Proveedor ocupado',
    'Provider busy',
    'El proveedor limitó las solicitudes temporalmente.',
    'The provider temporarily limited requests.',
  ],
  asset_not_tradable: [
    'Instrumento no negociable',
    'Instrument unavailable for trading',
    'El instrumento ya no está disponible para operar.',
    'The instrument is no longer available for trading.',
  ],
  validation_error: [
    'Orden inválida',
    'Invalid order',
    'Revisa los datos de la orden antes de continuar.',
    'Check the order details before continuing.',
  ],
};

const links: Record<string, Copy> = {
  requested: [
    'Solicitud de vínculo',
    'Link request',
    'Hay una solicitud de vínculo pendiente de respuesta.',
    'A link request is awaiting a response.',
  ],
  active: [
    'Vínculo activo',
    'Link active',
    'El vínculo con el comisionista está activo.',
    'The broker relationship is active.',
  ],
  declined: [
    'Solicitud rechazada',
    'Request declined',
    'La solicitud de vínculo fue rechazada.',
    'The link request was declined.',
  ],
  canceled: [
    'Solicitud cancelada',
    'Request canceled',
    'La solicitud de vínculo fue cancelada.',
    'The link request was canceled.',
  ],
  expired: [
    'Solicitud expirada',
    'Request expired',
    'Terminó el plazo para responder a la solicitud.',
    'The deadline to respond to the request has passed.',
  ],
  ended: [
    'Vínculo finalizado',
    'Link ended',
    'El vínculo con el comisionista terminó.',
    'The broker relationship ended.',
  ],
};

const proposals: Record<string, Copy> = {
  sent: [
    'Propuesta pendiente de revisión',
    'Proposal awaiting review',
    'La propuesta está disponible para que el inversionista la revise.',
    'The proposal is ready for the investor to review.',
  ],
  accepted: [
    'Propuesta aceptada',
    'Proposal accepted',
    'El inversionista aceptó la propuesta.',
    'The investor accepted the proposal.',
  ],
  rejected: [
    'Propuesta rechazada',
    'Proposal rejected',
    'El inversionista rechazó la propuesta.',
    'The investor rejected the proposal.',
  ],
  withdrawn: [
    'Propuesta retirada',
    'Proposal withdrawn',
    'El comisionista retiró la propuesta.',
    'The broker withdrew the proposal.',
  ],
  approved: [
    'Propuesta aprobada',
    'Proposal approved',
    'El comisionista aprobó la propuesta.',
    'The broker approved the proposal.',
  ],
  declined_by_broker: [
    'Propuesta rechazada por el comisionista',
    'Proposal declined by broker',
    'El comisionista decidió no aprobar la propuesta.',
    'The broker declined to approve the proposal.',
  ],
  conversion_failed: [
    'No se creó la orden',
    'Order could not be created',
    'La propuesta no pudo convertirse en una orden.',
    'The proposal could not be converted into an order.',
  ],
  expired: [
    'Propuesta expirada',
    'Proposal expired',
    'Terminó la vigencia de la propuesta.',
    'The proposal is no longer valid.',
  ],
};

const marketOpen: Copy = [
  'Mercado abierto',
  'Market open',
  'La sesión bursátil comenzó.',
  'The trading session has started.',
];
const marketClose: Copy = [
  'Mercado cerrado',
  'Market closed',
  'La sesión bursátil terminó.',
  'The trading session has ended.',
];
const execution: Copy = [
  'Orden ejecutada',
  'Order executed',
  'Se registró una ejecución de tu orden.',
  'An execution was recorded for your order.',
];
const orderFallback: Copy = [
  'Actualización de orden',
  'Order update',
  'Consulta el estado de la orden para conocer el cambio.',
  'Check the order status for the latest change.',
];
const proposalFallback: Copy = [
  'Actualización de la propuesta',
  'Proposal update',
  'Consulta la propuesta para conocer su estado.',
  'Open the proposal to check its current status.',
];

export function describeNotice(item: Notice, locale: Locale) {
  const p = item.payload;
  const event = item.event_type;
  const local = (es: string, en: string) => tx(locale, es, en);
  const category = Object.hasOwn(eventLabels, event)
    ? local(...eventLabels[event]!)
    : local('Aviso de Acciones UD', 'Acciones UD notice');
  const text = (value: unknown) =>
    typeof value === 'string' ? value.trim() : '';
  const key = (value: unknown) => text(value).toLowerCase();
  const safeCode = (value: unknown) =>
    /^[A-Z0-9.^/-]{1,24}$/.test(text(value)) ? text(value) : '';
  const symbol = safeCode(p.symbol) || safeCode(p.instrument);
  const exchange =
    safeCode(p.market) || safeCode(p.market_code) || safeCode(p.scope);
  const status = key(p.status);
  const custom = event === 'admin_announcement';
  if (custom)
    return {
      category,
      heading: text(item.title) || text(p.title) || category,
      body: text(item.body) || text(p.body) || text(p.message),
      icon: 'bell' as const,
      subject: '',
    };

  let copy: Copy | undefined;
  let icon: IconName = 'bell';
  let subject = symbol;
  switch (event) {
    case 'market_open':
      copy = marketOpen;
      icon = 'trend';
      break;
    case 'market_close':
      copy = marketClose;
      icon = 'trend';
      break;
    case 'market_schedule_changes':
      copy = [
        'Cambio de horario bursátil',
        'Exchange schedule change',
        'Se actualizó el horario de negociación. Consulta la fecha y el horario vigente.',
        'Trading hours have changed. Check the effective date and updated schedule.',
      ];
      icon = 'calendar';
      subject = exchange;
      break;
    case 'price_changes':
      copy = [
        'Alerta de precio activada',
        'Price alert triggered',
        'La cotización cumplió la condición de tu alerta.',
        'The quote met your alert condition.',
      ];
      icon = 'trend';
      break;
    case 'execution_confirmations':
    case 'order_executions':
      copy = execution;
      icon = 'check';
      break;
    case 'order_updates':
      copy = Object.hasOwn(orderUpdates, key(p.cause))
        ? orderUpdates[key(p.cause)]
        : orderFallback;
      icon = 'file';
      break;
    case 'approval_requests':
      copy = [
        'Solicitud de aprobación',
        'Approval requested',
        'Hay una orden pendiente de aprobación.',
        'An order is awaiting approval.',
      ];
      icon = 'file';
      break;
    case 'daily_summary':
      copy =
        key(p.report_type) === 'monthly'
          ? [
              'Resumen mensual de tu portafolio',
              'Monthly portfolio summary',
              'Tu reporte mensual está disponible.',
              'Your monthly report is ready.',
            ]
          : [
              'Resumen de tu portafolio',
              'Portfolio summary ready',
              'Tu reporte está disponible.',
              'Your report is ready.',
            ];
      icon = 'pie';
      break;
    case 'balance_changes': {
      const direction = key(p.direction);
      copy = ['incoming', 'deposit'].includes(direction)
        ? [
            'Depósito procesado',
            'Deposit processed',
            'Se registró un depósito en tu cuenta de práctica.',
            'A deposit was recorded in your practice account.',
          ]
        : ['outgoing', 'withdrawal'].includes(direction)
          ? [
              'Retiro procesado',
              'Withdrawal processed',
              'Se registró un retiro en tu cuenta de práctica.',
              'A withdrawal was recorded in your practice account.',
            ]
          : [
              'Movimiento de fondos',
              'Funds movement',
              'Se registró un movimiento en tu cuenta.',
              'A transaction was recorded in your account.',
            ];
      icon = 'wallet';
      break;
    }
    case 'broker_link_updates':
      copy = Object.hasOwn(links, status)
        ? links[status]
        : [
            'Actualización del vínculo',
            'Broker link updated',
            'Consulta el estado del vínculo con el comisionista.',
            'Check the status of your broker relationship.',
          ];
      icon = 'users';
      break;
    case 'proposals':
    case 'proposal_updates':
      copy = p.message_id
        ? [
            'Nuevo mensaje en una propuesta',
            'New proposal message',
            'Tienes un mensaje nuevo en la conversación de la propuesta.',
            'You have a new message in the proposal conversation.',
          ]
        : Object.hasOwn(proposals, status)
          ? proposals[status]
          : proposalFallback;
      icon = 'file';
      break;
  }
  return {
    category,
    heading: copy ? local(copy[0], copy[1]) : category,
    body: copy
      ? local(copy[2], copy[3])
      : local(
          'Hay una actualización en tu cuenta.',
          'Your account has an update.',
        ),
    icon,
    subject,
  };
}
