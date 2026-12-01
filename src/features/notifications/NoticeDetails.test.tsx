// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { NoticeDetails } from './NoticeDetails';

it('conserva etiquetas de los detalles anidados, unidades y estados legibles', () => {
  render(
    <NoticeDetails
      payload={{
        currency: 'USD',
        details: {
          amount: '1234.50',
          quantity: '0.125',
          status: 'filled',
          order_id: '000123',
        },
        observed_at: '2026-11-30T02:00:00Z',
      }}
    />,
  );
  expect(screen.getByText('Monto')).toBeVisible();
  expect(screen.getByText('$1,234.50 USD')).toBeVisible();
  expect(screen.getByText('Cantidad de acciones')).toBeVisible();
  expect(screen.getByText('Ejecutada')).toBeVisible();
  expect(screen.getByText('000123')).toBeVisible();
  expect(screen.getByText(/29\/11\/2026/)).toBeVisible();
});

it('respeta la moneda informada por la fuente y no repite el cuerpo del aviso', () => {
  const { container } = render(
    <NoticeDetails
      payload={{ currency: 'EUR', amount: 25, message: 'Texto principal' }}
    />,
  );
  const amount = screen.getByText('Monto').closest('div')!;
  expect(within(amount).getByText(/25/)).toHaveTextContent(/EUR|€/);
  expect(container).not.toHaveTextContent('USD');
  expect(container).not.toHaveTextContent('Texto principal');
});

it('presenta el horario y los cierres sin exponer campos internos', () => {
  const { container } = render(
    <NoticeDetails
      payload={{
        event: 'market_close',
        next_close: '2026-12-01T21:00:00Z',
        before: { open_time: '09:30:00', close_time: '16:00:00' },
        after: {
          closed: true,
          open_time: null,
          close_time: null,
          market_code: 'OTC',
          id: 'internal-id',
        },
        change_id: 'hidden-id',
      }}
    />,
  );
  expect(screen.getByText('Cierre del mercado')).toBeVisible();
  expect(screen.getByText('Próximo cierre')).toBeVisible();
  expect(screen.getByText('Hora de apertura')).toBeVisible();
  expect(screen.getByText('Cerrada')).toBeVisible();
  expect(container).not.toHaveTextContent(
    /market_close|next_close|open_time|internal-id|hidden-id/,
  );
});
