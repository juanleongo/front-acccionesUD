// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  act,
  cleanup,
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
import { RecoveryCodesProvider } from '@/features/login';
import { mockServer } from '../../../tests/fixtures/http';
import { Dashboard } from './Dashboard';
import { accountFixture } from '../../../tests/fixtures/account';
import { queryKeys } from '@/lib/api';

const replace = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
}));

beforeAll(() => mockServer.listen({ onUnhandledFrame: 'bypass' }));
const clients = new Set<QueryClient>();
afterEach(async () => {
  cleanup();
  await Promise.all([...clients].map((client) => client.cancelQueries()));
  for (const client of clients) client.clear();
  clients.clear();
  mockServer.resetHandlers();
});
afterAll(() => mockServer.close());

beforeEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
  window.scrollTo = vi.fn();
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  mockServer.use(
    http.post('*/api/v1/auth/refresh', () =>
      HttpResponse.json({ code: 'REFRESH_INVALID' }, { status: 401 }),
    ),
    http.get('*/api/v1/portfolio/positions', () =>
      HttpResponse.json({
        positions: [],
        positions_as_of: '2026-11-26T15:00:00Z',
      }),
    ),
    http.get('*/api/v1/markets/clock', () =>
      HttpResponse.json({ code: 'TEST_UNAVAILABLE' }, { status: 503 }),
    ),
    http.get('*/api/v1/broker-links', () =>
      HttpResponse.json({ items: [], next_cursor: null }),
    ),
    http.get('*/api/v1/broker-links/current', () =>
      HttpResponse.json({
        link: null,
        trading_authorization: null,
        pending_broker_selection: false,
        suggestions: [],
      }),
    ),
    http.get('*/api/v1/brokers', () =>
      HttpResponse.json({ items: [], next_cursor: null }),
    ),
    http.get('*/api/v1/brokers/suggestions', () => HttpResponse.json([])),
    // Deferred tabs can finish mounting after the next test starts. Keep
    // unconfigured API reads local instead of letting a real 401 close a dialog.
    http.all('*/api/v1/*', () =>
      HttpResponse.json({ code: 'TEST_UNAVAILABLE' }, { status: 503 }),
    ),
  );
});

function renderDashboard(initialSection?: 'dashboard' | 'markets') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  clients.add(client);
  const rendered = render(
    <QueryClientProvider client={client}>
      <RecoveryCodesProvider>
        <Dashboard {...(initialSection ? { initialSection } : {})} />
      </RecoveryCodesProvider>
    </QueryClientProvider>,
  );
  return { ...rendered, client };
}

const sampleProfile = {
  user_id: 'user-1',
  first_names: 'DANTE',
  last_names: 'santos',
  email: 'dante@example.com',
  phone: '+573001234567',
  country: 'CO',
  account_status: 'active',
  registered_at: '2026-10-01T12:00:00Z',
  contracted_plan: null,
  is_premium: false,
  broker_requested: false,
  associated_broker: null,
  roles: ['investor'],
  kyc_status: 'ACTIVE',
  kyc_status_unavailable: false,
  interests: ['NASDAQ'],
  investor_level: 'beginner',
  mfa_enrolled: true,
};

const sampleWalletBalance = {
  status: 'ACTIVE',
  currency: 'USD',
  cash: '1000.00',
  cash_withdrawable: '1000.00',
  buying_power: '1000.00',
  equity: '1000.00',
  portfolio_value: '1000.00',
  long_market_value: '0.00',
  retrieved_at: '2026-11-19T12:00:00Z',
  unavailable: false,
};

it('redirige al administrador antes de mostrar vistas o consultar datos financieros', async () => {
  let financialReads = 0;
  mockServer.use(
    http.get('*/api/v1/users/me', () =>
      HttpResponse.json(accountFixture(['administrator'])),
    ),
    http.get(/\/api\/v1\/(wallet|kyc|instruments|portfolio|orders)/, () => {
      financialReads++;
      return HttpResponse.json({}, { status: 403 });
    }),
  );
  renderDashboard('markets');
  await waitFor(() => expect(replace).toHaveBeenCalledWith('/admin'));
  expect(financialReads).toBe(0);
  expect(screen.queryByText('Nueva Orden')).not.toBeInTheDocument();
  expect(screen.queryByText('Nivel de Inversor')).not.toBeInTheDocument();
});

it('muestra la pantalla oscura de sesión cerrada al expirar la sesión durante una recarga en Billetera', async () => {
  let expired = false;
  mockServer.use(
    http.get('*/api/v1/users/me', () =>
      expired
        ? HttpResponse.json({ code: 'NOT_AUTHENTICATED' }, { status: 401 })
        : HttpResponse.json(sampleProfile),
    ),
    http.get('*/api/v1/kyc/status', () =>
      HttpResponse.json({ has_account: true, status: 'ACTIVE' }),
    ),
    http.get('*/api/v1/wallet/balances', () =>
      expired
        ? HttpResponse.json({ code: 'NOT_AUTHENTICATED' }, { status: 401 })
        : HttpResponse.json(sampleWalletBalance),
    ),
    http.get('*/api/v1/wallet/transfers', () =>
      expired
        ? HttpResponse.json({ code: 'NOT_AUTHENTICATED' }, { status: 401 })
        : HttpResponse.json({ items: [], next_cursor: null }),
    ),
    http.get('*/api/v1/wallet/bank-relationships', () => HttpResponse.json([])),
  );

  renderDashboard('dashboard');

  expect(await screen.findByText(/¡Hola, Dante!/)).toBeVisible();
  expect(screen.getByTitle('Ver perfil de Dante Santos')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Depósitos & Retiros' }));
  const refreshButton = await screen.findByRole('button', {
    name: 'Actualizar saldos y transferencias',
  });
  await waitFor(() => expect(refreshButton).toBeEnabled());

  expired = true;
  fireEvent.click(refreshButton);

  expect(await screen.findByRole('alertdialog')).toHaveTextContent(
    'Vuelve a iniciar sesión',
  );
  expect(
    screen.getByRole('link', { name: /Iniciar sesión de nuevo/ }),
  ).toHaveAttribute('href', '/login');
  expect(
    screen.queryByText(/No se pudo consultar la billetera/),
  ).not.toBeInTheDocument();
});

it('bloquea /dashboard con el aviso oscuro si se abre sin sesión activa (401)', async () => {
  mockServer.use(
    http.get('*/api/v1/users/me', () =>
      HttpResponse.json({ code: 'NOT_AUTHENTICATED' }, { status: 401 }),
    ),
    http.get('*/api/v1/kyc/status', () =>
      HttpResponse.json({ code: 'NOT_AUTHENTICATED' }, { status: 401 }),
    ),
    http.get('*/api/v1/wallet/balances', () =>
      HttpResponse.json({ code: 'NOT_AUTHENTICATED' }, { status: 401 }),
    ),
  );

  renderDashboard('dashboard');

  expect(await screen.findByRole('alertdialog')).toHaveTextContent(
    'Vuelve a iniciar sesión',
  );
  expect(
    screen.getByRole('link', { name: /Iniciar sesión de nuevo/ }),
  ).toHaveAttribute('href', '/login');
});

it('mantiene el acceso público en /markets sin sesión iniciada', async () => {
  mockServer.use(
    http.get('*/api/v1/users/me', () =>
      HttpResponse.json({ code: 'NOT_AUTHENTICATED' }, { status: 401 }),
    ),
    http.get('*/api/v1/kyc/status', () =>
      HttpResponse.json({ code: 'NOT_AUTHENTICATED' }, { status: 401 }),
    ),
    http.get('*/api/v1/wallet/balances', () =>
      HttpResponse.json({ code: 'NOT_AUTHENTICATED' }, { status: 401 }),
    ),
    http.get('*/api/v1/markets', () =>
      HttpResponse.json({ code: 'UNAUTHORIZED' }, { status: 401 }),
    ),
  );

  renderDashboard('markets');

  const loginLink = await screen.findByRole(
    'link',
    { name: 'Inicia sesión' },
    { timeout: 5000 },
  );
  expect(loginLink).toHaveAttribute('href', '/login');
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
});

it('muestra saldos reales y permite explorar cuando no hay asesor asociado', async () => {
  mockServer.use(
    http.get('*/api/v1/users/me', () => HttpResponse.json(sampleProfile)),
    http.get('*/api/v1/kyc/status', () =>
      HttpResponse.json({ has_account: true, status: 'ACTIVE' }),
    ),
    http.get('*/api/v1/wallet/balances', () =>
      HttpResponse.json({
        ...sampleWalletBalance,
        cash: '10000.00',
        cash_withdrawable: '0.00',
        buying_power: '10000.00',
        equity: '10037.00',
        portfolio_value: '10000.00',
        long_market_value: '0.00',
      }),
    ),
    http.get('*/api/v1/commissions', () =>
      HttpResponse.json({
        totals: {
          commission: '73.10',
          platform_share: '50.00',
          broker_share: '23.10',
          complete: false,
        },
      }),
    ),
    http.get('*/api/v1/markets', () => HttpResponse.json([])),
  );

  renderDashboard('dashboard');

  expect(await screen.findByText('Disponible para invertir')).toBeVisible();
  const summary = within(
    screen.getByRole('region', { name: 'Resumen financiero' }),
  );
  const [equity, buyingPower, withdrawable] = summary.getAllByRole('article');
  expect(equity).toHaveTextContent('$10,037.00 USD');
  expect(equity).toHaveTextContent('Sincronizado con tu billetera');
  expect(buyingPower).toHaveTextContent('$10,000.00 USD');
  expect(withdrawable).toHaveTextContent('Efectivo retirable a banco');
  expect(withdrawable).toHaveTextContent('$0.00 USD');
  expect(withdrawable).toHaveTextContent(
    'Efectivo aún no retirable: $10,000.00 USD',
  );
  expect(
    screen.queryByText('Dinero en órdenes pendientes'),
  ).not.toBeInTheDocument();
  expect(await screen.findByText('$73.10 USD')).toBeVisible();
  expect(screen.getByText('Total parcial confirmado')).toBeVisible();
  await waitFor(() =>
    expect(
      screen.getByText(/Aún no tienes un comisionista asociado/),
    ).toBeVisible(),
  );
  expect(
    screen.queryByAltText('Foto Carlos Rodríguez, CFA'),
  ).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: 'Explorar comisionistas' }),
  );
  expect(
    await screen.findByRole('tab', { name: 'Directorio de Comisionistas' }),
  ).toHaveAttribute('aria-selected', 'true');
});

async function openProfileEditor(profile: object = sampleProfile) {
  mockServer.use(
    http.get('*/api/v1/users/me', () => HttpResponse.json(profile)),
    http.get('*/api/v1/kyc/status', () =>
      HttpResponse.json({ has_account: true, status: 'ACTIVE' }),
    ),
    http.get('*/api/v1/wallet/balances', () =>
      HttpResponse.json(sampleWalletBalance),
    ),
    http.get('*/api/v1/auth/interest-options', () =>
      HttpResponse.json({
        markets: ['NYSE', 'NASDAQ'],
        sectors: ['Technology'],
      }),
    ),
  );
  renderDashboard('dashboard');
  fireEvent.click(await screen.findByTitle('Ver perfil de Dante Santos'));
  fireEvent.click(
    screen.getByRole('button', { name: 'Editar Intereses & Nivel' }),
  );
  return screen.getByRole('dialog');
}

it('guarda solo los intereses visibles cuando el perfil no tiene intereses previos', async () => {
  let savedBody: { interests: string[]; level: string } | undefined;
  mockServer.use(
    http.put('*/api/v1/users/me/interests', async ({ request }) => {
      savedBody = (await request.json()) as typeof savedBody;
      return HttpResponse.json(savedBody);
    }),
  );
  const dialog = await openProfileEditor({
    ...sampleProfile,
    interests: [],
    investor_level: null,
  });

  fireEvent.click(await screen.findByRole('button', { name: /NYSE/ }));
  fireEvent.click(
    within(dialog).getByRole('button', {
      name: 'Guardar Preferencias en Cuenta',
    }),
  );

  await waitFor(() =>
    expect(savedBody).toEqual({ interests: ['NYSE'], level: 'beginner' }),
  );
});

it('muestra y permite quitar los intereses guardados fuera del catálogo activo', async () => {
  let savedBody: { interests: string[]; level: string } | undefined;
  mockServer.use(
    http.put('*/api/v1/users/me/interests', async ({ request }) => {
      savedBody = (await request.json()) as typeof savedBody;
      return HttpResponse.json(savedBody);
    }),
  );
  const dialog = await openProfileEditor({
    ...sampleProfile,
    interests: ['Tecnología & Semiconductores'],
  });

  const legacy = await within(dialog).findByRole('button', {
    name: /Tecnología & Semiconductores/,
  });
  expect(legacy).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(legacy);
  fireEvent.click(await within(dialog).findByRole('button', { name: /NYSE/ }));
  fireEvent.click(
    within(dialog).getByRole('button', {
      name: 'Guardar Preferencias en Cuenta',
    }),
  );

  await waitFor(() =>
    expect(savedBody).toEqual({ interests: ['NYSE'], level: 'beginner' }),
  );
});

it('nombra los intereses que el servidor rechaza al guardar preferencias', async () => {
  mockServer.use(
    http.put('*/api/v1/users/me/interests', () =>
      HttpResponse.json(
        { code: 'VALIDATION_ERROR', message: 'Invalid field: interests' },
        { status: 422 },
      ),
    ),
  );
  const dialog = await openProfileEditor({
    ...sampleProfile,
    interests: ['Sector Antiguo'],
  });

  await within(dialog).findByRole('button', { name: /NYSE/ });
  fireEvent.click(
    within(dialog).getByRole('button', {
      name: 'Guardar Preferencias en Cuenta',
    }),
  );

  expect(await within(dialog).findByRole('alert')).toHaveTextContent(
    'Sector Antiguo',
  );
});

it('una edición local del perfil no conserva roles que el servidor ya cambió', async () => {
  mockServer.use(
    http.get('*/api/v1/users/me', () => HttpResponse.json(sampleProfile)),
    http.get('*/api/v1/kyc/status', () =>
      HttpResponse.json({ has_account: true, status: 'ACTIVE' }),
    ),
    http.get('*/api/v1/wallet/balances', () =>
      HttpResponse.json(sampleWalletBalance),
    ),
    http.get('*/api/v1/auth/interest-options', () =>
      HttpResponse.json({
        markets: ['NYSE', 'NASDAQ'],
        sectors: ['Technology'],
      }),
    ),
    http.put('*/api/v1/users/me/interests', async ({ request }) =>
      HttpResponse.json((await request.json()) as object),
    ),
  );
  const { client } = renderDashboard();
  fireEvent.click(await screen.findByTitle('Ver perfil de Dante Santos'));
  fireEvent.click(
    screen.getByRole('button', { name: 'Editar Intereses & Nivel' }),
  );
  fireEvent.click(await screen.findByRole('button', { name: /NYSE/ }));
  fireEvent.click(
    screen.getByRole('button', { name: 'Guardar Preferencias en Cuenta' }),
  );
  await screen.findByText(
    '¡Preferencias e intereses actualizados con éxito en tu cuenta!',
  );
  await act(async () => {
    client.setQueryData(queryKeys.users.me(), {
      ...sampleProfile,
      roles: ['administrator'],
    });
  });
  await waitFor(() => expect(replace).toHaveBeenCalledWith('/admin'));
  expect(screen.queryByText('Nueva Orden')).not.toBeInTheDocument();
});

it('muestra estado de activación pendiente y perfil sin consultar APIs de inversión para comisionistas pendientes', async () => {
  let investmentReads = 0;
  mockServer.use(
    http.get('*/api/v1/users/me', () =>
      HttpResponse.json({
        ...sampleProfile,
        account_status: 'pending_broker_activation',
        roles: [],
        kyc_status: null,
        broker_requested: true,
      }),
    ),
    http.get(/\/api\/v1\/(wallet|kyc|instruments|portfolio|orders)/, () => {
      investmentReads++;
      return HttpResponse.json({}, { status: 403 });
    }),
  );
  renderDashboard();
  expect(
    await screen.findByRole('heading', {
      name: 'Tu cuenta de comisionista está pendiente de activación',
    }),
  ).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Mi perfil' })).toBeVisible();
  expect(investmentReads).toBe(0);
});

it('muestra un dashboard operativo dedicado para comisionistas certificados y permite alternar al espacio inversionista', async () => {
  let personalReads = 0;
  const instant = '2026-11-30T14:00:00Z';
  mockServer.use(
    http.get('*/api/v1/users/me', () =>
      HttpResponse.json({
        ...sampleProfile,
        user_id: 'broker-1',
        first_names: 'CARLOS',
        last_names: 'RODRIGUEZ',
        roles: ['broker', 'investor'],
        investor_level: 'beginner',
      }),
    ),
    http.get('*/api/v1/kyc/status', () => {
      personalReads++;
      return HttpResponse.json({ has_account: false, status: null });
    }),
    http.get('*/api/v1/wallet/balances', () => {
      personalReads++;
      return HttpResponse.json(sampleWalletBalance);
    }),
    http.get('*/api/v1/broker/clients', () =>
      HttpResponse.json([
        {
          investor_id: 'inv-1',
          name: 'Laura Gómez',
          link_id: 'link-1',
          since: instant,
          trading_authorized: true,
          order_review_enabled: true,
        },
      ]),
    ),
    http.get('*/api/v1/broker/link-requests', () =>
      HttpResponse.json([
        {
          id: 'req-1',
          investor_id: 'inv-2',
          investor_name: 'Mateo Ruiz',
          requested_at: instant,
        },
      ]),
    ),
    http.get('*/api/v1/broker/proposals', () =>
      HttpResponse.json({
        items: [
          {
            id: 'prop-1',
            link_id: 'link-1',
            status: 'accepted',
            status_reason: null,
            current_version: 1,
            accepted_version: 1,
            order_id: null,
            failure_code: null,
            broker: { id: 'broker-1', name: 'Carlos Rodriguez' },
            investor: { id: 'inv-1', name: 'Laura Gómez' },
            created_at: instant,
            updated_at: instant,
            expires_at: instant,
            symbol: 'NVDA',
            side: 'buy',
            qty: '5',
            type: 'market',
            estimated_cost: '710.00',
          },
        ],
        next_cursor: null,
      }),
    ),
    http.get('*/api/v1/broker/order-reviews', () =>
      HttpResponse.json([
        {
          id: 'ord-1',
          symbol: 'AAPL',
          side: 'buy',
          qty: '2',
          type: 'market',
          status: 'pending_broker_review',
          limit_price: null,
          estimated_amount: '440.00',
          created_at: instant,
        },
      ]),
    ),
    http.get('*/api/v1/brokers/broker-1', () =>
      HttpResponse.json({
        id: 'broker-1',
        name: 'Carlos Rodriguez',
        firm_name: 'UD Capital S.A.',
        specialty: '',
        years_experience: 8,
        certifications: ['AMV', 'CFA'],
        description: '',
        reputation: {
          broker_id: 'broker-1',
          name: 'Carlos Rodriguez',
          average: '4.9',
          reviews_count: 14,
          converted_proposals: 11,
          distinct_investors: 6,
          years_experience: 8,
          broker_since: instant,
        },
      }),
    ),
  );

  renderDashboard('dashboard');

  expect(
    await screen.findByRole('heading', {
      name: 'Portal del Comisionista · Resumen Operativo',
    }),
  ).toBeVisible();
  expect(screen.getByText('Comisionista Certificado')).toBeVisible();
  expect(
    await screen.findByRole('button', { name: 'Nueva Propuesta' }),
  ).toBeVisible();
  expect(screen.queryByText('Nueva Orden')).not.toBeInTheDocument();
  expect(
    screen.queryByText(/Guía Didáctica Activa · Modo Principiante/),
  ).not.toBeInTheDocument();

  expect(await screen.findByText('Laura Gómez')).toBeVisible();
  expect(screen.getByText('Mateo Ruiz')).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Abrir propuesta NVDA' }),
  ).toBeVisible();
  expect(
    screen.getByText('1 orden espera tu firma de comisionista'),
  ).toBeVisible();
  expect(
    screen.getByText('Completa tu ficha pública en el directorio de asesores'),
  ).toBeVisible();
  expect(screen.getByText('1 cliente activo · 1 solicitud')).toBeVisible();
  expect(screen.queryByText('Accesos Rápidos')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Reportes' })).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Revisión de órdenes' }),
  ).toBeVisible();
  expect(
    within(screen.getByRole('main')).getByText(sampleProfile.email),
  ).toBeVisible();
  expect(personalReads).toBe(0);
  expect(
    screen.queryByRole('button', { name: 'Terminal de Órdenes' }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Premium' }),
  ).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: 'Mi cuenta y seguridad' }),
  );
  const accountDialog = screen.getByRole('dialog', {
    name: 'Mi cuenta y seguridad',
  });
  expect(
    within(accountDialog).queryByText('Nivel de Inversor'),
  ).not.toBeInTheDocument();
  expect(
    within(accountDialog).queryByRole('button', { name: /Editar Intereses/ }),
  ).not.toBeInTheDocument();
  expect(
    within(accountDialog).queryByText(/Trámite KYC/),
  ).not.toBeInTheDocument();
  fireEvent.click(
    within(accountDialog).getByRole('button', { name: 'Cerrar ventana' }),
  );

  fireEvent.click(
    screen.getByRole('button', { name: 'Espacio Inversionista' }),
  );
  expect(
    await screen.findByRole('heading', {
      name: 'Panel de Control · Resumen General',
    }),
  ).toBeVisible();
  expect(
    await screen.findByText(/Tus inversiones activas · Principales posiciones/),
  ).toBeVisible();
  expect(personalReads).toBeGreaterThan(0);
  expect(
    screen.getByRole('button', { name: 'Terminal de Órdenes' }),
  ).toBeVisible();

  fireEvent.click(
    screen.getByRole('button', { name: '← Volver a Portal Comisionista' }),
  );
  expect(
    await screen.findByRole('heading', {
      name: 'Portal del Comisionista · Resumen Operativo',
    }),
  ).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Reportes' }));
  expect(await screen.findByRole('tab', { name: 'Reportes' })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  fireEvent.click(screen.getByRole('button', { name: 'Nueva Propuesta' }));
  expect(
    await screen.findByRole('tab', { name: 'Emitir propuesta' }),
  ).toHaveAttribute('aria-selected', 'true');
});

it('muestra los saldos como no disponibles cuando no hay cuenta KYC ni billetera', async () => {
  mockServer.use(
    http.get('*/api/v1/users/me', () => HttpResponse.json(sampleProfile)),
    http.get('*/api/v1/kyc/status', () =>
      HttpResponse.json({ has_account: false, status: null }),
    ),
    http.get('*/api/v1/wallet/balances', () =>
      HttpResponse.json({ code: 'KYC_REQUIRED' }, { status: 404 }),
    ),
    http.get('*/api/v1/markets', () => HttpResponse.json([])),
  );

  renderDashboard('dashboard');

  expect(
    await screen.findByRole('button', { name: /Completar Trámite KYC/ }),
  ).toBeVisible();
  expect(screen.getAllByText('No disponible').length).toBeGreaterThanOrEqual(4);
  expect(screen.queryByText('$0.00 USD')).not.toBeInTheDocument();
  expect(screen.queryByText('$100,000.00')).not.toBeInTheDocument();
  expect(screen.queryByText('$64,450.00')).not.toBeInTheDocument();
});
