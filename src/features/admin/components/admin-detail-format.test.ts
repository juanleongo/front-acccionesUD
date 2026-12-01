import { expect, it } from 'vitest';
import { collectAdminDetails, formatAdminDetail } from './admin-detail-format';

it('preserva identificadores, fracciones y conteos grandes y muestra acciones enteras', () => {
  expect(
    formatAdminDetail('001234567890123456789', ['user_id'], 'es', 'USD'),
  ).toBe('001234567890123456789');
  expect(formatAdminDetail('3.000000000', ['quantity'], 'en', 'USD')).toBe('3');
  expect(formatAdminDetail('0.273328595', ['quantity'], 'en', 'USD')).toBe(
    '0.273328595',
  );
  expect(formatAdminDetail('12345678901234567890', ['count'], 'en')).toBe(
    '12,345,678,901,234,567,890',
  );
  expect(formatAdminDetail('12.30', ['commissions'], 'en', 'USD')).toBe(
    '$12.30 USD',
  );
  expect(
    formatAdminDetail(4, ['historical_terms_unknown_count'], 'en', 'USD'),
  ).toBe('4');
});

it('conserva arrays y metadatos de entrega sin consumir campos desconocidos', () => {
  const result = collectAdminDetails({
    channels: ['email'],
    deliveries: {
      email: { sent: 1, failed: 0, pending: 0, note: { codes: ['x', 'y'] } },
    },
    nested: [{ nullable: null, empty: [] }],
  });
  expect(result.channels[0]?.channels).toEqual(['email']);
  expect(result.deliveries[0]?.channels[0]).toEqual({
    channel: 'email',
    sent: 1,
    failed: 0,
    pending: 0,
  });
  expect(result.rows).toContainEqual({
    path: ['deliveries', 'email', 'note', 'codes', '2'],
    value: 'y',
  });
  expect(result.rows).toContainEqual({
    path: ['nested', '1', 'nullable'],
    value: null,
  });
  expect(result.rows).toContainEqual({
    path: ['nested', '1', 'empty'],
    value: [],
  });
  expect(collectAdminDetails({ channels: ['email'] }, false).rows).toEqual([
    { path: ['channels', '1'], value: 'email' },
  ]);
});

it('traduce estados de transición, orígenes y fechas sin alterar identificadores', () => {
  expect(formatAdminDetail('orders', ['source'], 'es')).toBe('Órdenes');
  expect(formatAdminDetail('FILLED', ['to_state'], 'es')).toBe('Ejecutado');
  expect(formatAdminDetail('failed', ['state'], 'en')).toBe('Failed');
  expect(formatAdminDetail('2026-11-30', ['date'], 'en')).toBe('Nov 30, 2026');
  expect(formatAdminDetail('admin_notification_sent', ['action'], 'es')).toBe(
    'Notificación enviada',
  );
  expect(formatAdminDetail('pending', ['message'], 'es')).toBe('pending');
  expect(formatAdminDetail('100', ['title'], 'es', 'USD')).toBe('100');
});
