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
import { accountFixture } from '../../../tests/fixtures/account';
import { setAppLocale } from '@/lib/i18n';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { applyTheme } from '@/lib/theme';
import { mockServer } from '../../../tests/fixtures/http';
import { AdminPanel } from './AdminPanel';
const replace = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

beforeAll(() => mockServer.listen({ onUnhandledFrame: 'bypass' }));
afterEach(() => mockServer.resetHandlers());
afterAll(() => mockServer.close());

beforeEach(() => {
  window.localStorage.clear();
  setAppLocale('es');
  applyTheme('dark', false);
  const market = {
    code: 'NYSE',
    name: 'NYSE',
    timezone: 'America/New_York',
    default_schedule: { open_time: '09:30', close_time: '16:00' },
    overrides: [],
    commission_terms: {
      fee_version_id: null,
      commission_rate_pct: '2',
      platform_share_pct: '60',
    },
    fee_origin: 'default',
    trading_halts: [],
  };
  mockServer.use(
    http.get('*/api/v1/users/me', () =>
      HttpResponse.json(accountFixture(['administrator'])),
    ),
    http.get('*/api/v1/admin/kpis', () =>
      HttpResponse.json({
        period: {},
        definitions_version: 'kpi-v1',
        computed_at: '2026-11-26T15:00:00Z',
        as_of: '2026-11-26T15:00:00Z',
        cache_hit: false,
        stale: false,
        metrics: {},
      }),
    ),
    http.get('*/api/v1/admin/markets', () => HttpResponse.json([market])),
    http.get('*/api/v1/admin/markets/NYSE', () => HttpResponse.json(market)),
    http.get('*/api/v1/admin/markets/NYSE/schedule-overrides', () =>
      HttpResponse.json([]),
    ),
    http.get('*/api/v1/admin/markets/NYSE/schedule-changes', () =>
      HttpResponse.json({ items: [], next_cursor: null }),
    ),
  );
});

const sampleUsersPage = {
  items: [
    {
      user_id: 'usr-admin-1',
      email: 'admin@accionesud.edu.co',
      first_names: 'DANIEL',
      last_names: 'SANABRIA',
      phone: '+573001112233',
      country: 'CO',
      account_status: 'active',
      is_premium: true,
      roles: ['administrator'],
      broker_requested: false,
      registered_at: '2026-11-10T10:00:00Z',
      kyc_link_state: 'linked',
      kyc_alpaca_account_id: 'alp-1',
      kyc_status: 'ACTIVE',
    },
    {
      user_id: 'usr-inv-1',
      email: 'inversor@accionesud.edu.co',
      first_names: 'JUAN',
      last_names: 'LEON',
      phone: '+573004445566',
      country: 'CO',
      account_status: 'active',
      is_premium: false,
      roles: ['investor'],
      broker_requested: false,
      registered_at: '2026-11-11T12:00:00Z',
      kyc_link_state: 'linked',
      kyc_alpaca_account_id: 'alp-2',
      kyc_status: 'ACTIVE',
    },
    {
      user_id: 'usr-brk-1',
      email: 'asesor@accionesud.edu.co',
      first_names: 'MARIA',
      last_names: 'VELEZ',
      phone: '+573007778899',
      country: 'CO',
      account_status: 'pending_broker_activation',
      is_premium: false,
      roles: ['investor'],
      broker_requested: true,
      registered_at: '2026-11-12T15:00:00Z',
      kyc_link_state: 'none',
      kyc_alpaca_account_id: null,
      kyc_status: null,
    },
  ],
  total: 3,
  limit: 50,
  offset: 0,
};

it('consulta GET /api/v1/admin/audit-log con el parámetro real action y filtra usuarios cargados en cliente', async () => {
  const auditActionsRequested: Array<string | null> = [];

  mockServer.use(
    http.get('*/api/v1/admin/users', () => HttpResponse.json(sampleUsersPage)),
    http.get('*/api/v1/admin/audit-log', ({ request }) => {
      const url = new URL(request.url);
      const action = url.searchParams.get('action');
      auditActionsRequested.push(action);

      const allItems = [
        {
          id: 'aud-1',
          actor_user_id: 'usr-admin-1',
          action: 'broker_activated',
          target_type: 'user',
          target_id: 'usr-brk-1',
          payload: { status: 'active' },
          occurred_at: '2026-11-12T16:00:00Z',
        },
        {
          id: 'aud-2',
          actor_user_id: 'usr-admin-1',
          action: 'premium_changed',
          target_type: 'user',
          target_id: 'usr-inv-1',
          payload: { is_premium: true },
          occurred_at: '2026-11-12T17:00:00Z',
        },
      ];

      const items = action
        ? allItems.filter((item) => item.action === action)
        : allItems;
      return HttpResponse.json({
        items,
        total: items.length,
        limit: 50,
        offset: 0,
      });
    }),
  );

  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <AdminPanel />
    </QueryClientProvider>,
  );

  await waitFor(() =>
    expect(screen.getByText('Maria Velez')).toBeInTheDocument(),
  );

  // Filtrado en cliente sobre usuarios cargados
  fireEvent.click(
    screen.getByRole('button', { name: /Usuarios & Plan Prémium/ }),
  );
  expect(screen.getByText('Mostrando 3 de 3 cuentas cargadas')).toBeVisible();

  fireEvent.change(screen.getByLabelText('Buscar usuario o correo'), {
    target: { value: 'inversor@' },
  });
  expect(screen.getByText('Mostrando 1 de 3 cuentas cargadas')).toBeVisible();
  expect(screen.getByText('Juan Leon')).toBeVisible();

  // Auditoría conectada con ?action=
  fireEvent.click(
    screen.getByRole('button', { name: /Bitácora de Auditoría/ }),
  );
  expect(await screen.findByText('2 eventos mostrados')).toBeVisible();

  const auditSelect = screen.getByLabelText('Filtrar por acción de auditoría');
  fireEvent.change(auditSelect, { target: { value: 'broker_activated' } });

  await waitFor(() =>
    expect(auditActionsRequested).toContain('broker_activated'),
  );
  expect(await screen.findByText('1 eventos mostrados')).toBeVisible();

  mockServer.use(
    http.get('*/api/v1/admin/roles', () =>
      HttpResponse.json([
        { role: 'auditor_analyst', permissions: ['admin:audit'] },
      ]),
    ),
    http.get('*/api/v1/admin/permissions', () =>
      HttpResponse.json([
        {
          code: 'admin:audit',
          description: 'Permiso de auditoría devuelto por la API',
        },
      ]),
    ),
  );
  fireEvent.click(screen.getByRole('button', { name: /Roles & Permisos/ }));
  expect(
    await screen.findByText('Permiso de auditoría devuelto por la API'),
  ).toBeVisible();
  expect(screen.getByText('1 roles registrados')).toBeVisible();
});

it('alterna tema con @/lib/theme y valida formularios noValidate en Mercados y Alta Admin', async () => {
  mockServer.use(
    http.get('*/api/v1/admin/users', () => HttpResponse.json(sampleUsersPage)),
    http.get('*/api/v1/admin/audit-log', () =>
      HttpResponse.json({ items: [], total: 0, limit: 50, offset: 0 }),
    ),
  );

  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <AdminPanel />
    </QueryClientProvider>,
  );

  fireEvent.click(await screen.findByRole('button', { name: 'Cambiar tema' }));
  expect(document.documentElement.dataset.theme).toBe('light');

  fireEvent.click(screen.getByRole('button', { name: /Horarios Bursátiles/ }));
  fireEvent.click(
    await screen.findByRole('button', {
      name: /\+ Agregar Excepción al Calendario/,
    }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    /Debes seleccionar una fecha para la excepción/,
  );

  fireEvent.click(
    screen.getByRole('button', { name: /Alta de Administradores/ }),
  );
  fireEvent.click(
    screen.getByRole('button', { name: /Registrar Administrador Delegado/ }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    /nombres y apellidos completos/,
  );
});

it('crea un administrador en staff y muestra la configuración MFA devuelta', async () => {
  const createStaff = vi.fn();
  mockServer.use(
    http.get('*/api/v1/admin/users', () => HttpResponse.json(sampleUsersPage)),
    http.post('*/api/v1/admin/users/staff', async ({ request }) => {
      createStaff(await request.json());
      return HttpResponse.json(
        {
          user_id: '4c23d69a-1aeb-42b4-aeeb-1f05693cfca7',
          account_status: 'active',
          role: 'administrator',
          totp_secret: 'TESTSETUPKEY',
          otpauth_uri: 'otpauth://totp/AccionesUD:staff?secret=TESTSETUPKEY',
        },
        { status: 201 },
      );
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdminPanel />
    </QueryClientProvider>,
  );
  fireEvent.click(
    await screen.findByRole('button', { name: /Alta de Administradores/ }),
  );
  const fields = [
    ['Nombres Completos', 'Ana María'],
    ['Apellidos Completos', 'López'],
    ['Correo Electrónico Institucional', 'admin.nuevo@example.org'],
    ['Teléfono con Indicativo', '+573001234567'],
    [/Contraseña/, 'Prueba123'],
  ] as const;
  for (const [label, value] of fields) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(
    screen.getByRole('button', { name: /Registrar Administrador Delegado/ }),
  );
  expect(await screen.findByText('TESTSETUPKEY')).toBeVisible();
  expect(createStaff).toHaveBeenCalledExactlyOnceWith({
    first_names: 'Ana María',
    last_names: 'López',
    email: 'admin.nuevo@example.org',
    phone: '+573001234567',
    country: 'CO',
    password: 'Prueba123',
    role: 'administrator',
    terms_accepted: true,
    monthly_report: false,
    interests: [],
    investor_level: null,
    broker_requested: false,
    premium_requested: false,
  });
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar configuración' }));
  expect(screen.queryByText('TESTSETUPKEY')).not.toBeInTheDocument();
  expect(screen.getByLabelText(/Contraseña/)).toHaveValue('');
});

it('muestra SessionClosedOverlay cuando la sesión admin expira con 401', async () => {
  mockServer.use(
    http.post('*/api/v1/auth/refresh', () =>
      HttpResponse.json({ code: 'REFRESH_INVALID' }, { status: 401 }),
    ),
    http.get('*/api/v1/admin/users', () =>
      HttpResponse.json({ code: 'NOT_AUTHENTICATED' }, { status: 401 }),
    ),
    http.get('*/api/v1/admin/audit-log', () =>
      HttpResponse.json({ code: 'NOT_AUTHENTICATED' }, { status: 401 }),
    ),
  );

  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <AdminPanel />
    </QueryClientProvider>,
  );

  expect(await screen.findByRole('alertdialog')).toHaveTextContent(
    /Vuelve a iniciar sesión/,
  );
});

it('no ofrece inversión a una cuenta exclusivamente administradora', async () => {
  mockServer.use(
    http.get('*/api/v1/admin/users', () => HttpResponse.json(sampleUsersPage)),
    http.get('*/api/v1/admin/audit-log', () =>
      HttpResponse.json({ items: [], total: 0, limit: 50, offset: 0 }),
    ),
  );
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false, gcTime: 0 } },
        })
      }
    >
      <AdminPanel />
    </QueryClientProvider>,
  );
  expect(
    await screen.findByRole('button', { name: 'Mi perfil' }),
  ).toBeVisible();
  expect(
    screen.queryByRole('link', { name: /inversión|Inversor/ }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Volver a la portada' }),
  ).toHaveAttribute('href', '/');
});

it.each(['investor', 'auditor', 'analyst'])(
  'no monta los módulos administrativos para el rol %s',
  async (role) => {
    let adminReads = 0;
    mockServer.use(
      http.get('*/api/v1/users/me', () =>
        HttpResponse.json(accountFixture([role])),
      ),
      http.get('*/api/v1/admin/*', () => {
        adminReads++;
        return HttpResponse.json({}, { status: 403 });
      }),
    );
    render(
      <QueryClientProvider
        client={
          new QueryClient({
            defaultOptions: { queries: { retry: false, gcTime: 0 } },
          })
        }
      >
        <AdminPanel />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'));
    expect(adminReads).toBe(0);
    expect(
      screen.queryByText('Alta de Administradores'),
    ).not.toBeInTheDocument();
  },
);

it('conecta las tres vistas de auditor_analyst con sus endpoints de administración', async () => {
  const requested: URL[] = [];
  mockServer.use(
    http.get('*/api/v1/users/me', () =>
      HttpResponse.json(accountFixture(['auditor_analyst'])),
    ),
    http.get('*/api/v1/admin/*', ({ request }) => {
      const url = new URL(request.url);
      requested.push(url);
      if (url.pathname === '/api/v1/admin/users')
        return HttpResponse.json(sampleUsersPage);
      if (url.pathname === '/api/v1/admin/audit-log')
        return HttpResponse.json({
          items: [
            {
              id: 'audit-staff-1',
              actor_user_id: 'usr-admin-1',
              action: 'staff_account_created',
              target_type: 'user',
              target_id: 'user-1',
              occurred_at: '2026-11-26T15:00:00Z',
              payload: { role: 'auditor_analyst' },
            },
          ],
          total: 1,
          limit: 50,
          offset: 0,
        });
      if (url.pathname === '/api/v1/admin/compliance/restrictions')
        return HttpResponse.json({
          items: [
            {
              id: 'restriction-1',
              user_id: 'user-1',
              status: 'active',
              reason: 'Revisión de actividad',
              evidence_text: 'Evidencia registrada',
              restricted_at: '2026-11-26T15:00:00Z',
              lifted_at: null,
            },
          ],
          next_cursor: null,
        });
      return HttpResponse.json({ items: [], next_cursor: null });
    }),
  );
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <AdminPanel />
    </QueryClientProvider>,
  );
  expect(await screen.findByText('Revisión de actividad')).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Levantar restricción' }),
  ).toBeVisible();
  expect(
    screen.getByRole('heading', {
      name: 'Restringir operaciones de una cuenta',
    }),
  ).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Generar reporte del período' }),
  ).toBeDisabled();
  expect(screen.queryByText('Volver a Administración')).not.toBeInTheDocument();
  expect(screen.queryByText('Resumen & Métricas')).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: 'Auditoría consolidada' }),
  );
  await waitFor(() =>
    expect(
      requested.some(
        (url) =>
          url.pathname === '/api/v1/admin/audit-trail' &&
          !url.searchParams.has('source'),
      ),
    ).toBe(true),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Bitácora de Auditoría' }),
  );
  expect(
    await screen.findByRole('heading', { name: 'Bitácora de auditoría' }),
  ).toBeVisible();
  expect(await screen.findByText('Daniel Sanabria')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Filtrar por acción de auditoría'), {
    target: { value: 'staff_account_created' },
  });
  await waitFor(() =>
    expect(
      requested.some(
        (url) =>
          url.pathname === '/api/v1/admin/audit-log' &&
          url.searchParams.get('action') === 'staff_account_created',
      ),
    ).toBe(true),
  );
  expect(requested.map((url) => url.pathname)).not.toContain(
    '/api/v1/admin/kpis',
  );
  expect(requested.map((url) => url.pathname)).toContain('/api/v1/admin/users');
});
