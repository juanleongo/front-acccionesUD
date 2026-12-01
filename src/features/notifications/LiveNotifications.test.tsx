// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { LiveNotifications } from './LiveNotifications';
import { fetchNotices, type Notice } from './notifications-api';
vi.mock('./notifications-api', () => ({ fetchNotices: vi.fn() }));
afterEach(() => vi.useRealTimers());
const notice = (id: string, event_type = 'broker_link_updates'): Notice => ({
  id,
  event_type,
  created_at: '2026-11-30T15:00:00Z',
  payload: { status: 'active' },
});
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const open = vi.fn();
  const view = render(
    <QueryClientProvider client={client}>
      <LiveNotifications userId="investor" onOpen={open} />
    </QueryClientProvider>,
  );
  return { client, open, ...view };
}
it('ignora el historial inicial y detecta la aceptación al consultar cinco segundos después', async () => {
  vi.useFakeTimers();
  vi.mocked(fetchNotices)
    .mockResolvedValueOnce([notice('old')])
    .mockResolvedValue([notice('new'), notice('old')]);
  const { unmount } = setup();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1);
  });
  expect(
    screen.queryByText('Tu comisionista te aceptó'),
  ).not.toBeInTheDocument();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000);
  });
  expect(screen.getByText('Tu comisionista te aceptó')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar este aviso' }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000);
  });
  expect(
    screen.queryByText('Tu comisionista te aceptó'),
  ).not.toBeInTheDocument();
  unmount();
  const calls = vi.mocked(fetchNotices).mock.calls.length;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10000);
  });
  expect(fetchNotices).toHaveBeenCalledTimes(calls);
});
it('encola apertura y cierre sin duplicados y abre la bandeja', async () => {
  vi.mocked(fetchNotices).mockResolvedValue([]);
  const { client, open } = setup();
  await waitFor(() =>
    expect(client.getQueryData(['notifications', 'investor'])).toEqual([]),
  );
  act(() => {
    client.setQueryData(
      ['notifications', 'investor'],
      [notice('open', 'market_open'), notice('close', 'market_close')],
    );
  });
  expect(screen.getByText('Apertura del mercado')).toBeInTheDocument();
  expect(screen.getByText('1 aviso más')).toBeInTheDocument();
  act(() => {
    client.setQueryData(
      ['notifications', 'investor'],
      [notice('open', 'market_open'), notice('close', 'market_close')],
    );
  });
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar este aviso' }));
  expect(screen.getByText('Cierre del mercado')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ver notificaciones' }));
  expect(open).toHaveBeenCalledOnce();
  expect(screen.queryByText('Cierre del mercado')).not.toBeInTheDocument();
});
it('no genera avisos falsos cuando falla una consulta y se recupera', async () => {
  vi.mocked(fetchNotices).mockResolvedValue([]);
  const { client } = setup();
  await waitFor(() =>
    expect(client.getQueryData(['notifications', 'investor'])).toEqual([]),
  );
  vi.mocked(fetchNotices).mockRejectedValueOnce(new Error('offline'));
  await act(async () => {
    await client.refetchQueries({ queryKey: ['notifications', 'investor'] });
  });
  expect(
    await screen.findByText('No se pudieron actualizar las notificaciones.'),
  ).toBeInTheDocument();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  vi.mocked(fetchNotices).mockResolvedValue([notice('new', 'market_open')]);
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByText('Apertura del mercado')).toBeInTheDocument();
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['brokers'] });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['orders'] });
});
