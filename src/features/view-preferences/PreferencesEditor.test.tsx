// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import { browserHttp } from '@/lib/api/client';
import type { JsonRequest } from '@/lib/api/http-port';
import {
  OrdersPreferencesEditor,
  PortfolioPreferencesEditor,
} from './PreferencesEditor';
import { preferenceKey } from './preferences-api';
vi.mock('@/lib/api/client', () => ({ browserHttp: { request: vi.fn() } }));
const orders = {
  default_order_type: 'limit',
  daily_order_limit: 12,
  high_order_threshold_usd: '500.00',
  extra_confirmation: true,
};
const portfolio = {
  view_type: 'cards',
  sort_by: 'market_value',
  sort_direction: 'desc',
  hide_threshold: '10.00',
};
beforeEach(() => {
  vi.mocked(browserHttp.request).mockImplementation(async (request) => {
    const req = request as unknown as JsonRequest<unknown>;
    return req.parse(
      req.method === 'PUT'
        ? req.body
        : req.path.endsWith('orders')
          ? orders
          : portfolio,
    ) as never;
  });
});
function setup(kind: 'orders' | 'portfolio') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      {kind === 'orders' ? (
        <OrdersPreferencesEditor />
      ) : (
        <PortfolioPreferencesEditor />
      )}
    </QueryClientProvider>,
  );
  fireEvent.click(
    screen.getByText(
      kind === 'orders'
        ? 'Preferencias de órdenes'
        : 'Preferencias del portafolio',
    ),
  );
  return client;
}
it('carga y guarda los cuatro controles de órdenes con el contrato real', async () => {
  const client = setup('orders');
  expect(
    await screen.findByLabelText('Tipo de orden predeterminado'),
  ).toHaveValue('limit');
  expect(screen.getByLabelText('Confirmación adicional')).toBeChecked();
  fireEvent.change(screen.getByLabelText('Límite diario de órdenes'), {
    target: { value: '30' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar preferencias' }));
  await screen.findByText('Preferencias guardadas.');
  expect(browserHttp.request).toHaveBeenCalledWith(
    expect.objectContaining({
      method: 'PUT',
      path: '/api/v1/users/preferences/orders',
      body: { ...orders, daily_order_limit: 30 },
    }),
  );
  expect(client.getQueryData(preferenceKey('orders'))).toEqual({
    ...orders,
    daily_order_limit: 30,
  });
});
it('valida los límites antes de enviar y conserva cambios cuando falla el guardado', async () => {
  setup('orders');
  await screen.findByLabelText('Límite diario de órdenes');
  fireEvent.change(screen.getByLabelText('Límite diario de órdenes'), {
    target: { value: '1001' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar preferencias' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Revisa los valores');
  expect(browserHttp.request).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText('Límite diario de órdenes'), {
    target: { value: '14' },
  });
  vi.mocked(browserHttp.request).mockRejectedValueOnce(new Error('offline'));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar preferencias' }));
  await waitFor(() =>
    expect(screen.getByRole('alert')).toHaveTextContent(
      'No se pudieron guardar',
    ),
  );
  expect(screen.getByLabelText('Límite diario de órdenes')).toHaveValue('14');
});
it('carga la vista guardada y actualiza el portafolio después de guardar', async () => {
  const client = setup('portfolio');
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  expect(await screen.findByLabelText('Vista predeterminada')).toHaveValue(
    'cards',
  );
  fireEvent.change(screen.getByLabelText('Vista predeterminada'), {
    target: { value: 'chart' },
  });
  fireEvent.change(screen.getByLabelText('Ocultar valores menores de (USD)'), {
    target: { value: '25.50' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar preferencias' }));
  await screen.findByText('Preferencias guardadas.');
  expect(browserHttp.request).toHaveBeenCalledWith(
    expect.objectContaining({
      method: 'PUT',
      path: '/api/v1/users/preferences/portfolio',
      body: { ...portfolio, view_type: 'chart', hide_threshold: '25.50' },
    }),
  );
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: ['portfolio', 'positions'],
  });
});
