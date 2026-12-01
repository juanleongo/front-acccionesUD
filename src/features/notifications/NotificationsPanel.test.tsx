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
  vi.mocked(saveTelegram).mockImplementation(async (chat_id) => ({ chat_id }));
  vi.mocked(fetchTelegram).mockResolvedValue({ chat_id: null });
});
function show(audience: 'account' | 'administration' = 'account') {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <NotificationsPanel userId="test-user" audience={audience} />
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
it('localiza una ejecución con los datos del servidor y conserva su severidad', async () => {
  vi.mocked(fetchNotices).mockResolvedValue([
    {
      id: 'rendered-1',
      event_type: 'order_executions',
      payload: { instrument: 'AAPL', qty: '10', price: '200.15', side: 'buy' },
      created_at: '2026-11-30T15:15:00Z',
      title: 'Orden ejecutada: compra de AAPL',
      body: 'Se ejecutaron 10 AAPL a 200.15 USD.',
      severity: 'success',
      action_url: 'https://front-acccionesud.onrender.com/dashboard',
    },
  ]);
  show();
  expect(
    await screen.findByRole('heading', { name: 'Orden ejecutada' }),
  ).toBeInTheDocument();
  expect(screen.getByText('$200.15 USD')).toBeInTheDocument();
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
it('resume lo guardado sin repetir todos los canales obligatorios y separa borradores', async () => {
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
  expect(price?.closest('details')).toBeNull();
  expect(summary.querySelector('details')).not.toHaveAttribute('open');
  expect(
    within(summary).getByText('En la aplicación · Todos los avisos'),
  ).toBeVisible();
  const order = within(summary)
    .getByText('Actualización de orden')
    .closest('li');
  expect(order).toHaveTextContent('En la aplicación');
  expect(order).not.toHaveTextContent('Correo');
  expect(order).not.toBeVisible();
  fireEvent.click(within(summary).getByText('Ver todos los avisos'));
  expect(order).toBeVisible();
  fireEvent.click(screen.getByRole('checkbox', { name: 'SMS' }));
  expect(
    within(summary).getByText('Alerta de precio').closest('li'),
  ).not.toHaveTextContent('SMS');
  expect(screen.getByText('1 cambio pendiente de guardar.')).toBeVisible();
  expect(savePreferences).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Descartar cambios' }));
  expect(screen.getByRole('checkbox', { name: 'SMS' })).not.toBeChecked();
  expect(
    screen.getByRole('button', { name: 'Guardar preferencias' }),
  ).toBeDisabled();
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
it('mantiene a la vista los canales externos guardados de otros tipos de aviso', async () => {
  vi.mocked(fetchPreferences).mockResolvedValue({
    preferences: [
      { event_type: 'order_updates', channel: 'email', enabled: true },
    ],
  });
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Preferencias' }));
  const summary = await screen.findByRole('region', {
    name: 'Preferencias activas',
  });
  const order = within(summary)
    .getByText('Actualización de orden')
    .closest('li');
  const price = within(summary).getByText('Alerta de precio').closest('li');
  expect(order).toBeVisible();
  expect(order?.closest('details')).toBeNull();
  expect(order).toHaveTextContent('Correo');
  expect(price).toBeVisible();
  expect(within(summary).getByText('Apertura del mercado')).not.toBeVisible();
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

it('mantiene el cambio pendiente tras un error de conexión sin atribuirlo a los canales', async () => {
  vi.mocked(savePreferences).mockRejectedValueOnce(new Error('offline'));
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Preferencias' }));
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Correo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar preferencias' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Comprueba tu conexión',
  );
  expect(screen.queryByText('Preferencias guardadas.')).not.toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Correo' })).toBeChecked();
  const summary = screen.getByRole('region', { name: 'Preferencias activas' });
  expect(
    within(summary).getByText('Alerta de precio').closest('li'),
  ).not.toHaveTextContent('Correo');
  expect(
    screen.getByRole('button', { name: 'Guardar preferencias' }),
  ).toBeEnabled();
});
it('solo presenta el correo como activo después de guardar y elimina borradores revertidos', async () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Preferencias' }));
  const email = await screen.findByRole('checkbox', { name: 'Correo' });
  fireEvent.click(email);
  fireEvent.click(email);
  expect(
    screen.getByRole('button', { name: 'Guardar preferencias' }),
  ).toBeDisabled();
  fireEvent.click(email);
  fireEvent.click(screen.getByRole('button', { name: 'Guardar preferencias' }));
  await screen.findByText('Preferencias guardadas.');
  const summary = screen.getByRole('region', { name: 'Preferencias activas' });
  expect(
    within(summary).getByText('Alerta de precio').closest('li'),
  ).toHaveTextContent('Correo');
});
it('permite activar Telegram únicamente cuando se conoce el chat vinculado', async () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Preferencias' }));
  expect(
    await screen.findByRole('checkbox', { name: 'Telegram' }),
  ).toBeDisabled();
  fireEvent.change(
    screen.getByLabelText('ID del chat (no es el nombre de usuario)'),
    { target: { value: '12345' } },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Vincular chat' }));
  await screen.findByText('Chat de Telegram vinculado.');
  expect(screen.getByRole('checkbox', { name: 'Telegram' })).toBeEnabled();
});

it('ofrece preferencias administrativas del contrato sin ocultar avisos recibidos ni escribir al abrir', async () => {
  vi.mocked(fetchNotices).mockResolvedValueOnce([
    {
      id: 'personal-notice',
      event_type: 'price_changes',
      payload: { title: 'Aviso recibido de tu cuenta', symbol: 'AAPL' },
      created_at: '2026-11-30T12:00:00Z',
    },
  ]);
  show('administration');
  expect(
    screen.getByRole('heading', { name: 'Notificaciones de tu cuenta' }),
  ).toBeVisible();
  expect(
    screen.getByText('Novedades de tu cuenta y de la plataforma.'),
  ).toBeVisible();
  expect(
    await screen.findByRole('heading', { name: 'Alerta de precio activada' }),
  ).toBeVisible();
  expect(fetchNotices).toHaveBeenCalledWith(expect.any(AbortSignal));
  fireEvent.click(screen.getByRole('button', { name: 'Preferencias' }));
  const select =
    await screen.findByLabelText<HTMLSelectElement>('Tipo de aviso');
  expect(
    Array.from(select.options, (option) => option.value).filter(Boolean),
  ).toEqual(['market_open', 'market_close', 'market_schedule_changes']);
  expect(select).toHaveValue('market_open');
  const summary = screen.getByRole('region', { name: 'Preferencias activas' });
  expect(
    within(summary).queryByText('Alerta de precio'),
  ).not.toBeInTheDocument();
  expect(
    within(summary).queryByText('Resumen del portafolio'),
  ).not.toBeInTheDocument();
  expect(fetchPreferences).toHaveBeenCalledWith(expect.any(AbortSignal));
  expect(savePreferences).not.toHaveBeenCalled();
  expect(saveTelegram).not.toHaveBeenCalled();
});

it('guarda solo el cambio administrativo sin borrar preferencias financieras ocultas', async () => {
  const preferences = [
    {
      event_type: 'price_changes' as const,
      channel: 'email' as const,
      enabled: true,
    },
  ];
  vi.mocked(fetchPreferences).mockResolvedValueOnce({ preferences });
  vi.mocked(savePreferences).mockResolvedValueOnce({
    preferences: [
      ...preferences,
      { event_type: 'market_open', channel: 'email', enabled: true },
    ],
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <NotificationsPanel userId="admin-own-user" audience="administration" />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Preferencias' }));
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Correo' }));
  expect(savePreferences).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Guardar preferencias' }));
  await screen.findByText('Preferencias guardadas.');
  expect(savePreferences).toHaveBeenCalledWith([
    { event_type: 'market_open', channel: 'email', enabled: true },
  ]);
  expect(
    client.getQueryData(['notification-preferences', 'admin-own-user']),
  ).toEqual({
    preferences: [
      ...preferences,
      { event_type: 'market_open', channel: 'email', enabled: true },
    ],
  });
});

it('reinicia los borradores al cambiar de audiencia y mantiene la caché de la cuenta', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = (audience: 'account' | 'administration') => (
    <QueryClientProvider client={client}>
      <NotificationsPanel userId="same-user" audience={audience} />
    </QueryClientProvider>
  );
  const result = render(view('account'));
  fireEvent.click(screen.getByRole('button', { name: 'Preferencias' }));
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Correo' }));
  expect(screen.getByText('1 cambio pendiente de guardar.')).toBeVisible();
  result.rerender(view('administration'));
  fireEvent.click(screen.getByRole('button', { name: 'Preferencias' }));
  expect(await screen.findByLabelText('Tipo de aviso')).toHaveValue(
    'market_open',
  );
  expect(
    screen.queryByText('1 cambio pendiente de guardar.'),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Correo' })).not.toBeChecked();
  expect(
    client.getQueryData(['notification-preferences', 'same-user']),
  ).toBeDefined();
  expect(savePreferences).not.toHaveBeenCalled();
});

it('enriquece el detalle de propuestas con UUID y navega en la misma app al pulsar Ir a la propuesta', async () => {
  const proposalId = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
  const onOpenNotice = vi.fn();
  const { browserHttp } = await import('@/lib/api/client');
  const spy = vi.spyOn(browserHttp, 'request').mockResolvedValueOnce({
    id: proposalId,
    status: 'accepted',
    current_version: 1,
    broker: { id: 'b1', name: 'Carlos Rodríguez' },
    investor: { id: 'i1', name: 'Laura Gómez' },
    versions: [
      {
        version: 1,
        symbol: 'NVDA',
        side: 'buy',
        qty: '5',
        type: 'market',
        estimated_cost: '710.00',
      },
    ],
  } as never);
  vi.mocked(fetchNotices).mockResolvedValueOnce([
    {
      id: 'notice-prop-1',
      event_type: 'proposal_updates',
      payload: { proposal_id: proposalId, status: 'accepted' },
      created_at: '2026-11-30T16:00:00Z',
      title: 'Propuesta aceptada',
      body: 'El inversionista aceptó la propuesta.',
      severity: 'success',
      action_url: 'https://front-acccionesud.onrender.com/dashboard',
    },
  ]);

  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <NotificationsPanel
        userId="broker-user"
        isBroker
        onOpenNotice={onOpenNotice}
      />
    </QueryClientProvider>,
  );

  const actionBtn = await screen.findByRole('button', {
    name: 'Ir a la propuesta →',
  });
  fireEvent.click(actionBtn);
  expect(onOpenNotice).toHaveBeenCalledWith(
    expect.objectContaining({ id: 'notice-prop-1' }),
  );

  fireEvent.click(screen.getByText('Ver detalle'));
  expect(await screen.findByText('Compra · 5 NVDA')).toBeVisible();
  expect(screen.getByText('$710.00 USD')).toBeVisible();
  expect(screen.getByText('Carlos Rodríguez')).toBeVisible();
  expect(screen.getByText('Laura Gómez')).toBeVisible();
  expect(screen.getByText('#3FA85F64')).toBeVisible();
  spy.mockRestore();
});
