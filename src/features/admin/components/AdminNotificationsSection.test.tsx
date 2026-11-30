// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
});

const users = [
  {
    userId: 'usr-inv-1',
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
  expect(onSent).toHaveBeenCalledWith('Notificación enviada a 2 usuario(s).');
  expect(screen.getByText(/1 enviados · 1 fallidos/)).toBeTruthy();
});

it('exige al menos un canal antes de revisar', () => {
  render(<AdminNotificationsSection users={users} onSent={vi.fn()} />);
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
