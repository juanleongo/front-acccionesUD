// @vitest-environment jsdom
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from 'vitest';
import { setAppLocale } from '@/lib/i18n';
import { mockServer } from '../../../../tests/fixtures/http';
import { AdminNotificationsSection } from './AdminNotificationsSection';

beforeAll(() => mockServer.listen({ onUnhandledFrame: 'bypass' }));
afterEach(() => mockServer.resetHandlers());
afterAll(() => mockServer.close());

beforeEach(() => {
  window.localStorage.clear();
  setAppLocale('es');
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});

const users = [
  {
    userId: 'a39fb72f-ed97-4b59-91e0-b13363800b29',
    fullName: 'JUAN LEON',
    email: 'inversor@accionesud.edu.co',
    role: 'investor',
    isPremium: false,
    accountStatus: 'active',
    registeredAt: '2026-11-11T12:00:00Z',
  },
];

it('revisa y envía una notificación con los canales seleccionados', async () => {
  let body: unknown;
  mockServer.use(
    http.post('*/api/v1/admin/notifications', async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({
        target_user_id: null,
        recipients: 2,
        channels: ['email', 'in_app'],
        deliveries: {
          email: { sent: 1, failed: 1, pending: 0 },
          in_app: { sent: 2, failed: 0, pending: 0 },
        },
      });
    }),
  );
  const onSent = vi.fn();
  render(<AdminNotificationsSection users={users} onSent={onSent} />);

  fireEvent.change(document.getElementById('notification-target')!, {
    target: { value: 'all-users' },
  });

  fireEvent.change(screen.getByLabelText('Título'), {
    target: { value: 'Mantenimiento programado' },
  });
  fireEvent.change(screen.getByLabelText('Mensaje'), {
    target: { value: 'La plataforma estará fuera de servicio.' },
  });
  fireEvent.click(screen.getByLabelText('Correo electrónico'));
  fireEvent.change(
    screen.getByLabelText('Código de autenticación (6 dígitos)'),
    { target: { value: '123456' } },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Revisar envío' }));

  expect(screen.getByText('Confirma el envío')).toBeTruthy();
  expect(screen.getAllByText('Todos los usuarios').length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar envío' }));

  await screen.findByText(/Resultado del envío/);
  await waitFor(() =>
    expect(body).toEqual({
      title: 'Mantenimiento programado',
      message: 'La plataforma estará fuera de servicio.',
      channels: ['in_app', 'email'],
      user_id: null,
      totp_code: '123456',
    }),
  );
  expect(onSent).toHaveBeenCalledWith(
    'Comunicado procesado con entregas fallidas. Revisa el detalle por canal.',
  );
  expect(screen.getByText(/1 enviados · 1 fallidos/)).toBeTruthy();
});

it('exige al menos un canal antes de revisar', () => {
  render(<AdminNotificationsSection users={users} onSent={vi.fn()} />);
  fireEvent.change(document.getElementById('notification-target')!, {
    target: { value: 'all-users' },
  });
  fireEvent.change(screen.getByLabelText('Título'), {
    target: { value: 'Aviso' },
  });
  fireEvent.change(screen.getByLabelText('Mensaje'), {
    target: { value: 'Mensaje' },
  });
  fireEvent.change(
    screen.getByLabelText('Código de autenticación (6 dígitos)'),
    { target: { value: '123456' } },
  );
  fireEvent.click(screen.getByLabelText('Aplicación'));
  fireEvent.click(screen.getByRole('button', { name: 'Revisar envío' }));

  expect(
    screen.getByText('Selecciona al menos un canal de envío.'),
  ).toBeTruthy();
  expect(screen.queryByText('Confirma el envío')).toBeNull();
});

function prepareNotification(target = users[0]!.userId) {
  fireEvent.change(document.getElementById('notification-target')!, {
    target: { value: target },
  });
  fireEvent.change(screen.getByLabelText('Título'), {
    target: { value: 'Aviso revisado' },
  });
  fireEvent.change(screen.getByLabelText('Mensaje'), {
    target: { value: 'Contenido revisado' },
  });
  fireEvent.change(
    screen.getByLabelText('Código de autenticación (6 dígitos)'),
    { target: { value: '123456' } },
  );
}

it('requiere elegir el destinatario explícitamente y no inicia un envío masivo por defecto', () => {
  render(<AdminNotificationsSection users={users} onSent={vi.fn()} />);
  prepareNotification('');
  fireEvent.click(screen.getByRole('button', { name: 'Revisar envío' }));
  expect(screen.getByRole('alert').textContent).toContain('Selecciona a quién');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('congela el contenido revisado y bloquea edición, cierre y duplicados durante el envío', async () => {
  let release: (() => void) | undefined;
  let body: unknown;
  let requests = 0;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  mockServer.use(
    http.post('*/api/v1/admin/notifications', async ({ request }) => {
      requests += 1;
      body = await request.json();
      await delayed;
      return HttpResponse.json({
        target_user_id: users[0]!.userId,
        recipients: 1,
        channels: ['in_app'],
        deliveries: { in_app: { sent: 1, failed: 0, pending: 0 } },
      });
    }),
  );
  render(<AdminNotificationsSection users={users} onSent={vi.fn()} />);
  prepareNotification();
  fireEvent.click(screen.getByRole('button', { name: 'Revisar envío' }));
  const dialog = screen.getByRole('dialog');
  expect(screen.getByRole('button', { name: 'Limpiar' })).toBeDisabled();
  expect(screen.getByLabelText('Título')).toBeDisabled();
  // A state change dispatched programmatically cannot alter the reviewed request.
  fireEvent.change(screen.getByLabelText('Título'), {
    target: { value: 'Cambio posterior' },
  });
  const confirm = within(dialog).getByRole('button', {
    name: 'Confirmar envío',
  });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  fireEvent(dialog, new Event('cancel', { cancelable: true }));
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect(
    within(dialog).getByRole('button', { name: 'Cerrar confirmación' }),
  ).toBeDisabled();
  await waitFor(() => expect(requests).toBe(1));
  expect(body).toMatchObject({
    title: 'Aviso revisado',
    message: 'Contenido revisado',
    user_id: users[0]!.userId,
  });
  release?.();
  await screen.findByText(/Resultado del envío/);
});

it('presenta entregas pendientes sin anunciar éxito completo', async () => {
  mockServer.use(
    http.post('*/api/v1/admin/notifications', () =>
      HttpResponse.json({
        target_user_id: users[0]!.userId,
        recipients: 1,
        channels: ['in_app'],
        deliveries: { in_app: { sent: 0, failed: 0, pending: 1 } },
      }),
    ),
  );
  const onSent = vi.fn();
  render(<AdminNotificationsSection users={users} onSent={onSent} />);
  prepareNotification();
  fireEvent.click(screen.getByRole('button', { name: 'Revisar envío' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar envío' }));
  await screen.findByText(/Resultado del envío/);
  expect(onSent).toHaveBeenCalledWith(
    'Comunicado procesado. Hay entregas pendientes de confirmación.',
  );
});

it('permite volver a editar sin enviar y explica los errores de permisos', async () => {
  mockServer.use(
    http.post('*/api/v1/admin/notifications', () =>
      HttpResponse.json({}, { status: 403 }),
    ),
  );
  render(<AdminNotificationsSection users={users} onSent={vi.fn()} />);
  prepareNotification();
  fireEvent.click(screen.getByRole('button', { name: 'Revisar envío' }));
  fireEvent.click(screen.getByRole('button', { name: 'Volver a editar' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByLabelText('Título')).not.toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Revisar envío' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar envío' }));
  await screen.findByText(
    'Tu cuenta no tiene permiso para enviar este comunicado.',
  );
});

it.each([
  {
    delivery: { sent: 0, failed: 1, pending: 0 },
    expected:
      'No se confirmó ninguna entrega. Revisa los canales antes de preparar otro envío.',
  },
  {
    delivery: { sent: 0, failed: 0, pending: 0 },
    expected:
      'Comunicado procesado. El servidor no confirmó todas las entregas.',
  },
])(
  'no comunica entrega confirmada con resultado $delivery',
  async ({ delivery, expected }) => {
    mockServer.use(
      http.post('*/api/v1/admin/notifications', () =>
        HttpResponse.json({
          target_user_id: users[0]!.userId,
          recipients: 1,
          channels: ['in_app'],
          deliveries: { in_app: delivery },
        }),
      ),
    );
    const onSent = vi.fn();
    render(<AdminNotificationsSection users={users} onSent={onSent} />);
    prepareNotification();
    fireEvent.click(screen.getByRole('button', { name: 'Revisar envío' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar envío' }));
    await screen.findByText(/Resultado del envío/);
    expect(onSent).toHaveBeenCalledWith(expected);
  },
);
