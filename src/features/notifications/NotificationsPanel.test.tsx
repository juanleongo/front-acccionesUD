// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { NotificationsPanel, noticeDate } from './NotificationsPanel';
import type * as NotificationApi from './notifications-api';
import {
  channelNames,
  eventNames,
  fetchNotices,
  fetchPreferences,
  fetchTelegram,
  savePreferences,
  saveTelegram,
} from './notifications-api';
vi.mock('./notifications-api', async (importOriginal) => ({
  ...(await importOriginal<typeof NotificationApi>()),
  fetchNotices: vi.fn(),
  fetchPreferences: vi.fn(),
  fetchTelegram: vi.fn(),
  savePreferences: vi.fn(),
  saveTelegram: vi.fn(),
}));
beforeEach(() => {
  vi.mocked(fetchNotices).mockResolvedValue(
    Array.from({ length: 12 }, (_, i) => ({
      id: String(i),
      event_type: i === 0 ? 'price_changes' : 'order_updates',
      payload: { symbol: `TEST${i}`, cause: 'scheduled' },
      created_at: `2026-11-29T${String(10 + i).padStart(2, '0')}:00:00Z`,
    })),
  );
  vi.mocked(fetchPreferences).mockResolvedValue({
    preferences: [
      { event_type: 'price_changes', channel: 'in_app', enabled: true },
    ],
  });
  vi.mocked(savePreferences).mockResolvedValue({
    preferences: [
      { event_type: 'price_changes', channel: 'email', enabled: true },
    ],
  });
  vi.mocked(saveTelegram).mockResolvedValue({ chat_id: '12345' });
  vi.mocked(fetchTelegram).mockResolvedValue({ chat_id: null });
});
function show() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <NotificationsPanel userId="test-user" />
    </QueryClientProvider>,
  );
}
it('pagina diez avisos, filtra y muestra el detalle sin estados de lectura inventados', async () => {
  show();
  await screen.findByText('TEST11', { selector: 'p' });
  expect(screen.getAllByRole('article')).toHaveLength(10);
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  expect(screen.getAllByRole('article')).toHaveLength(2);
  fireEvent.change(screen.getByLabelText('Tipo'), {
    target: { value: 'price_changes' },
  });
  expect(screen.getAllByRole('article')).toHaveLength(1);
  expect(screen.getByText('TEST0', { selector: 'p' })).toBeInTheDocument();
  fireEvent.click(screen.getByText('Ver detalle'));
  expect(screen.getByText('Motivo')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Desde'), {
    target: { value: '2026-11-30' },
  });
  expect(screen.queryByRole('article')).not.toBeInTheDocument();
  expect(
    screen.getByText('No hay avisos con estos filtros.'),
  ).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Hasta'), {
    target: { value: '2026-11-28' },
  });
  expect(screen.getByRole('alert')).toHaveTextContent('La fecha inicial');
});

it('usa el título, cuerpo y severidad renderizados por el backend', async () => {
  vi.mocked(fetchNotices).mockResolvedValue([
    {
      id: 'rendered-1',
      event_type: 'order_executions',
      payload: { instrument: 'AAPL' },
      created_at: '2026-11-30T15:15:00Z',
      title: 'Orden ejecutada: compra de AAPL',
      body: 'Se ejecutaron 10 AAPL a 200.15 USD.',
      severity: 'success',
      action_url: 'https://front-acccionesud.onrender.com/dashboard',
    },
  ]);
  show();
  expect(
    await screen.findByText('Orden ejecutada: compra de AAPL'),
  ).toBeInTheDocument();
  expect(
    screen.getByText('Se ejecutaron 10 AAPL a 200.15 USD.'),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Abrir Acciones UD' }),
  ).toHaveAttribute('href', 'https://front-acccionesud.onrender.com/dashboard');
  expect(screen.getByRole('article')).toHaveAttribute(
    'data-severity',
    'success',
  );
});
it('permite reintentar errores y distingue el estado vacío', async () => {
  vi.mocked(fetchNotices)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce([]);
  show();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'No se pudieron actualizar',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
  expect(
    await screen.findByText('Todavía no tienes notificaciones.'),
  ).toBeInTheDocument();
});
it('guarda únicamente las preferencias cambiadas y vincula Telegram con el contrato real', async () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Preferencias' }));
  const email = await screen.findByRole('checkbox', { name: 'Correo' });
  expect(
    screen.getByRole('checkbox', { name: 'En la aplicación' }),
  ).toBeDisabled();
  fireEvent.click(email);
  fireEvent.click(screen.getByRole('button', { name: 'Guardar preferencias' }));
  await waitFor(() =>
    expect(savePreferences).toHaveBeenCalledWith([
      { event_type: 'price_changes', channel: 'email', enabled: true },
    ]),
  );
  await screen.findByText('Preferencias guardadas.');
  fireEvent.change(
    screen.getByLabelText('ID del chat (no es el nombre de usuario)'),
    { target: { value: '12345' } },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Vincular chat' }));
  await waitFor(() => expect(saveTelegram).toHaveBeenCalledWith('12345'));
  await screen.findByText('Chat de Telegram vinculado.');
  expect(await screen.findByText('Chat ID vinculado: 12345')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Desvincular chat' }));
  await waitFor(() => expect(saveTelegram).toHaveBeenCalledWith(null));
});
it('lista las preferencias activas debajo del botón de guardar', async () => {
  vi.mocked(fetchPreferences).mockResolvedValue({
    preferences: eventNames.flatMap((event_type) =>
      channelNames.map((channel) => ({
        event_type,
        channel,
        enabled:
          channel === 'in_app' ||
          (event_type === 'price_changes' && channel === 'email'),
      })),
    ),
  });
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Preferencias' }));
  const summary = await screen.findByRole('region', {
    name: 'Preferencias activas',
  });
  const price = within(summary).getByText('Alerta de precio').closest('li');
  expect(price).toHaveTextContent('En la aplicación');
  expect(price).toHaveTextContent('Correo');
  expect(price).not.toHaveTextContent('SMS');
  const order = within(summary)
    .getByText('Actualización de orden')
    .closest('li');
  expect(order).toHaveTextContent('En la aplicación');
  expect(order).not.toHaveTextContent('Correo');
  fireEvent.click(screen.getByRole('checkbox', { name: 'SMS' }));
  expect(
    within(summary).getByText('Alerta de precio').closest('li'),
  ).toHaveTextContent('SMS');
  expect(savePreferences).not.toHaveBeenCalled();
});
it('explica cómo obtener el Chat ID con @getidsbot', async () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Preferencias' }));
  expect(
    await screen.findByText(/Abre Telegram, escribe al bot/),
  ).toBeVisible();
  expect(screen.getByRole('link', { name: '@getidsbot' })).toHaveAttribute(
    'href',
    'https://t.me/getidsbot',
  );
  expect(screen.getByText(/pulsa «Iniciar»/)).toBeVisible();
});
it('avisa cuando no hay Chat ID de Telegram vinculado', async () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Preferencias' }));
  expect(await screen.findByText('Sin Chat ID vinculado')).toBeVisible();
});
it('muestra el Chat ID de Telegram vinculado y el aviso cuando no hay ninguno', async () => {
  vi.mocked(fetchTelegram).mockResolvedValue({ chat_id: '99887766' });
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Preferencias' }));
  expect(await screen.findByText('Chat ID vinculado: 99887766')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Desvincular chat' }));
  expect(await screen.findByText('Sin Chat ID vinculado')).toBeVisible();
  expect(saveTelegram).toHaveBeenCalledWith(null);
});
it('filtra fechas en Colombia incluso cuando UTC corresponde al día siguiente', () => {
  expect(noticeDate('2026-11-30T02:00:00Z')).toBe('2026-11-29');
});
