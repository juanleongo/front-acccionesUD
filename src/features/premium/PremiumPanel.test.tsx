// @vitest-environment jsdom
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import { browserHttp } from '@/lib/api/client';
import type { JsonRequest } from '@/lib/api/http-port';
import { PremiumPanel } from './PremiumPanel';
import { checkoutSchema } from './premium-api';
vi.mock('@/lib/api/client', () => ({ browserHttp: { request: vi.fn() } }));
const navigation = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => navigation }));
let premium = false;
let subscribed = false;
let canceled = false;
let roles = ['investor'];
const failedRequests = new Set<string>();
const subscription = () => ({
  id: 'sub-1',
  plan: 'monthly',
  status: 'active',
  current_period_start: '2026-11-01T00:00:00Z',
  current_period_end: '2026-12-01T00:00:00Z',
  cancel_at_period_end: canceled,
  cancel_reason: canceled ? 'Fin de prueba' : null,
  cancel_requested_at: null,
});
beforeEach(() => {
  vi.resetAllMocks();
  premium = false;
  subscribed = false;
  canceled = false;
  roles = ['investor'];
  failedRequests.clear();
  vi.mocked(browserHttp.request).mockImplementation(async (input) => {
    const options = input as unknown as JsonRequest<unknown>;
    if (failedRequests.has(options.path))
      throw new Error('Servicio no disponible');
    let data: unknown;
    switch (options.path) {
      case '/api/v1/users/me':
        data = { user_id: 'u1', is_premium: premium, roles };
        break;
      case '/api/v1/subscriptions/plans':
        data = [
          {
            code: 'monthly',
            price: '12.00',
            currency: 'USD',
            interval: 'month',
          },
          {
            code: 'annual',
            price: '120.00',
            currency: 'USD',
            interval: 'year',
          },
        ];
        break;
      case '/api/v1/subscriptions/me':
        data = {
          subscription: subscribed ? subscription() : null,
          plan: null,
          latest_payment: null,
          next_charge_at: null,
        };
        break;
      case '/api/v1/subscriptions/me/payments':
        data = {
          items: [],
          next_cursor: options.query?.cursor ? null : 'next',
        };
        break;
      case '/api/v1/subscriptions/me/cancel':
        canceled = true;
        data = subscription();
        break;
      case '/api/v1/subscriptions/checkout':
        throw new Error('Stripe no disponible');
      case '/api/v1/watchlists':
      case '/api/v1/price-alerts':
        data = [];
        break;
      default:
        throw new Error('Unexpected ' + options.path);
    }
    return options.parse(data) as never;
  });
});
function mount(returnStatus?: 'success' | 'cancel') {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <PremiumPanel {...(returnStatus ? { returnStatus } : {})} />
    </QueryClientProvider>,
  );
}
it('redirige una cuenta solo administradora sin consultar ni mostrar funciones de inversión', async () => {
  roles = ['administrator'];
  premium = true;
  subscribed = true;
  mount('success');
  await waitFor(() =>
    expect(navigation.replace).toHaveBeenCalledWith('/admin'),
  );
  expect(screen.getByText('Abriendo administración…')).toBeInTheDocument();
  expect(screen.queryByText('TU ESPACIO PREMIUM')).not.toBeInTheDocument();
  expect(screen.queryByText('Herramientas Premium')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Contratar plan' }),
  ).not.toBeInTheDocument();
  expect(
    vi.mocked(browserHttp.request).mock.calls.map(([options]) => options.path),
  ).toEqual(['/api/v1/users/me']);
});
it('mantiene el espacio de inversión cuando la cuenta también tiene el rol inversionista', async () => {
  roles = ['administrator', 'investor'];
  mount();
  await screen.findAllByRole('button', { name: 'Contratar plan' });
  expect(navigation.replace).not.toHaveBeenCalled();
});
it('volver de Stripe no concede premium ni consulta herramientas restringidas', async () => {
  mount('success');
  await screen.findByText('Comprobando tu suscripción…');
  expect(screen.queryByRole('tab', { name: 'Herramientas' })).toBeNull();
  expect(screen.queryByText('Herramientas Premium')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Contratar plan' }),
  ).not.toBeInTheDocument();
  expect(
    vi
      .mocked(browserHttp.request)
      .mock.calls.some(([o]) => o.path === '/api/v1/watchlists'),
  ).toBe(false);
});
it('muestra herramientas y acceso activo cuando Premium se concede sin contratar un plan', async () => {
  premium = true;
  mount();

  expect(await screen.findByText('Premium activo')).toBeVisible();
  expect(await screen.findByText('Herramientas Premium')).toBeVisible();
  const billingTab = screen.getByRole('tab', { name: 'Suscripción y pagos' });
  fireEvent.click(billingTab);
  expect(
    await screen.findByText(/no tiene una suscripción de pago registrada/),
  ).toBeVisible();
  expect(
    screen.queryByRole('heading', { name: 'Elige cómo quieres continuar' }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Contratar plan' }),
  ).not.toBeInTheDocument();
  expect(browserHttp.request).not.toHaveBeenCalledWith(
    expect.objectContaining({ path: '/api/v1/subscriptions/plans' }),
  );
});
it('contrata el plan elegido solo tras confirmar y muestra errores sin éxito ficticio', async () => {
  mount();
  const buttons = await screen.findAllByRole('button', {
    name: 'Contratar plan',
  });
  await waitFor(() => expect(buttons[1]).toBeEnabled());
  fireEvent.click(buttons[1]!);
  expect(screen.getByRole('button', { name: 'Confirmar' })).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
  await screen.findByText('Stripe no disponible');
  expect(browserHttp.request).toHaveBeenCalledWith(
    expect.objectContaining({
      path: '/api/v1/subscriptions/checkout',
      body: { plan: 'annual' },
    }),
  );
});
it('cancela con motivo sin quitar anticipadamente el acceso premium', async () => {
  premium = true;
  subscribed = true;
  mount();
  fireEvent.click(
    await screen.findByRole('tab', { name: 'Suscripción y pagos' }),
  );
  fireEvent.click(
    await screen.findByRole('button', { name: 'Cancelar renovación' }),
  );
  expect(await screen.findByRole('dialog')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Motivo'), {
    target: { value: 'Fin de prueba' },
  });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
  await screen.findByText(
    'Cancelación programada al finalizar el período contratado.',
  );
  fireEvent.click(screen.getByRole('tab', { name: 'Herramientas' }));
  expect(screen.getByText('Herramientas Premium')).toBeVisible();
  expect(browserHttp.request).toHaveBeenCalledWith(
    expect.objectContaining({
      path: '/api/v1/subscriptions/me/cancel',
      body: { reason: 'Fin de prueba' },
    }),
  );
});
it('confirma la consulta del estado solo después de recibir las respuestas', async () => {
  mount();
  await screen.findByText('Cuenta estándar');
  const meCalls = () =>
    vi
      .mocked(browserHttp.request)
      .mock.calls.filter(([options]) => options.path === '/api/v1/users/me')
      .length;
  const before = meCalls();
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar estado' }));
  await screen.findByText('Estado consultado correctamente.');
  expect(meCalls()).toBeGreaterThan(before);
  expect(screen.getByText('Cuenta estándar')).toBeInTheDocument();
  expect(screen.queryByText('Herramientas Premium')).not.toBeInTheDocument();
});
it.each(['/api/v1/users/me', '/api/v1/subscriptions/me'])(
  'no anuncia un refresco correcto si falla %s',
  async (path) => {
    mount();
    const plans = await screen.findAllByRole('button', {
      name: 'Contratar plan',
    });
    await waitFor(() => expect(plans[0]).toBeEnabled());
    failedRequests.add(path);
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar estado' }));
    await screen.findByText(
      'No se pudo actualizar el estado. Inténtalo de nuevo.',
    );
    expect(
      screen.queryByText('Estado consultado correctamente.'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Actualizar estado' }),
    ).toBeEnabled();
    expect(screen.queryByText('Herramientas Premium')).not.toBeInTheDocument();
  },
);
it('mantiene el bloqueo hasta terminar todas las consultas aunque una falle antes', async () => {
  mount();
  const next = await screen.findByRole('button', { name: 'Siguiente' });
  await waitFor(() => expect(next).toBeEnabled());
  const original = vi.mocked(browserHttp.request).getMockImplementation()!;
  let finishSubscription!: () => void;
  const subscriptionResponse = new Promise<void>((resolve) => {
    finishSubscription = resolve;
  });
  failedRequests.add('/api/v1/users/me');
  vi.mocked(browserHttp.request).mockImplementation(async (options) => {
    if (options.path === '/api/v1/subscriptions/me') await subscriptionResponse;
    return (await original(options)) as never;
  });
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar estado' }));
  await screen.findByText('Servicio no disponible');
  const refreshing = screen.getByRole('button', { name: 'Consultando…' });
  expect(refreshing).toBeDisabled();
  fireEvent.click(refreshing);
  expect(
    screen.queryByText('No se pudo actualizar el estado. Inténtalo de nuevo.'),
  ).not.toBeInTheDocument();
  finishSubscription();
  await screen.findByText(
    'No se pudo actualizar el estado. Inténtalo de nuevo.',
  );
  expect(
    screen.getByRole('button', { name: 'Actualizar estado' }),
  ).toBeEnabled();
  expect(
    screen.queryByText('Estado consultado correctamente.'),
  ).not.toBeInTheDocument();
});
it('pagina pagos con 10 registros usando el cursor del servidor', async () => {
  mount();
  const next = await screen.findByRole('button', { name: 'Siguiente' });
  await waitFor(() => expect(next).toBeEnabled());
  fireEvent.click(next);
  await waitFor(() =>
    expect(browserHttp.request).toHaveBeenCalledWith(
      expect.objectContaining({
        path: '/api/v1/subscriptions/me/payments',
        query: { page_size: '10', cursor: 'next' },
      }),
    ),
  );
});
it('rechaza URLs de checkout ajenas a Stripe', () => {
  for (const url of [
    'javascript:alert(1)',
    'https://checkout.stripe.com.evil.test',
    'https://evil.test',
    'http://checkout.stripe.com',
  ])
    expect(
      checkoutSchema.safeParse({ checkout_session_id: 'cs', url }).success,
    ).toBe(false);
  expect(
    checkoutSchema.safeParse({
      checkout_session_id: 'cs',
      url: 'https://checkout.stripe.com/c/pay/cs_test',
    }).success,
  ).toBe(true);
});
