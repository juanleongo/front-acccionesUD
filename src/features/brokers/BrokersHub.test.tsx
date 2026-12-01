// @vitest-environment jsdom
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import { setAppLocale } from '@/lib/i18n';
import { browserHttp } from '@/lib/api/client';
import type { JsonRequest, RequestOptions } from '@/lib/api/http-port';
import { ApiError } from '@/lib/api/errors';
import { BrokersHub, type BrokersHubProps } from './BrokersHub';
import {
  INITIAL_BROKERS_DIRECTORY,
  INITIAL_CURRENT_LINK,
  INITIAL_PROPOSALS,
} from './brokers.test-data';
vi.mock('@/lib/api/client', () => ({ browserHttp: { request: vi.fn() } }));
const broker = INITIAL_BROKERS_DIRECTORY[0]!;
let link: unknown;
let proposal = INITIAL_PROPOSALS[0]!;
let failDecision = false;
let hasReportClient = false;
const reportId = 'a1b2c3d4-1234-4321-8123-0123456789ab';
const investorId = 'a1b2c3d4-1234-4321-8123-0123456789ac';
const period = { from: '2026-11-01', to: '2026-11-30' };
const timestamp = '2026-11-30T19:00:00Z';
const reportAmounts = {
  market_value: '200.00',
  cost_basis: '190.00',
  volume: '190.00',
  realized_pnl: { gross: '0.00', net: '0.00' },
  unrealized_pnl: '10.00',
  commissions: '1.00',
  profitability: '5.2632',
};
const clientContent = {
  ...reportAmounts,
  positions_as_of: timestamp,
  positions: [
    {
      symbol: 'TSLA',
      qty: '1E-9',
      market_value: '200.00',
      unrealized_pnl: '10.00',
    },
  ],
  executions: [
    {
      execution_id: 'fixture-execution',
      symbol: 'NVDA',
      side: 'buy',
      qty: '2E-9',
      price: '190.0000',
      executed_at: timestamp,
      commission: '0.00',
    },
  ],
};
const brokerReport = {
  id: reportId,
  owner_id: 'a1b2c3d4-1234-4321-8123-0123456789ad',
  owner_role: 'broker',
  type: 'broker',
  period,
  positions_as_of: timestamp,
  generated_at: timestamp,
  notified_at: null,
  content: {
    totals: {
      ...reportAmounts,
      commissions_attributed: '1.00',
      client_count: 1,
    },
    clients: [
      {
        ...clientContent,
        investor_id: investorId,
        commissions_attributed: '1.00',
      },
    ],
  },
};
const calls = () =>
  vi.mocked(browserHttp.request).mock.calls.map(([options]) => options);
function detail() {
  return {
    ...proposal,
    versions: [
      {
        ...proposal,
        version: proposal.current_version,
        reference_price: '885.00',
      },
    ],
    decisions: [],
  };
}
function fixture(options: RequestOptions): unknown {
  const path = options.path.replace('/api/v1/', '');
  if (path === 'portfolio/broker/reports') {
    if (options.method === 'POST') return brokerReport;
    return options.query?.cursor
      ? { items: [], next_cursor: null }
      : { items: [brokerReport], next_cursor: 'next-reports' };
  }
  if (path === `portfolio/broker/reports/${reportId}`) return brokerReport;
  if (path === `portfolio/broker/clients/${investorId}/reports/${reportId}`)
    return {
      ...brokerReport,
      owner_id: investorId,
      owner_role: 'investor',
      type: 'on_demand',
      content: clientContent,
    };
  if (path === `portfolio/broker/clients/${investorId}/positions`)
    return { currency: 'USD', positions: [] };
  if (path === `broker/clients/${investorId}/orders`)
    return { items: [], next_cursor: null };
  if (path === 'broker/clients')
    return hasReportClient
      ? [
          {
            investor_id: investorId,
            name: 'Cliente de prueba',
            link_id: 'link-1',
            since: timestamp,
            trading_authorized: false,
            order_review_enabled: false,
          },
        ]
      : [];
  if (path === 'broker-links/current')
    return {
      link,
      trading_authorization: null,
      pending_broker_selection: !link,
      suggestions: [],
    };
  if (path === 'brokers')
    return {
      items: options.query?.q?.includes('Inexistente') ? [] : [broker],
      next_cursor: options.query?.cursor ? null : 'next-directory',
    };
  if (path === 'brokers/suggestions') return [];
  if (path === 'broker-links' && options.method === 'POST') {
    link = { ...INITIAL_CURRENT_LINK.link!, status: 'requested' };
    return link;
  }
  if (path === 'broker-links') return { items: [], next_cursor: null };
  if (path === 'broker/link-requests' || path === 'broker/order-reviews')
    return [];
  if (path === `brokers/${broker.id}` || path === 'brokers/me/profile')
    return { ...broker, ...(options.body ?? {}) };
  if (path === 'proposals' || path === 'broker/proposals')
    return { items: [proposal], next_cursor: null };
  if (path.endsWith('/messages')) return { items: [], next_cursor: null };
  if (path.endsWith('/decision')) {
    if (failDecision)
      throw new ApiError('http', 'Código MFA inválido', { status: 422 });
    proposal = {
      ...proposal,
      status: 'accepted',
      accepted_version: proposal.current_version,
    };
    return detail();
  }
  if (
    path === `proposals/${proposal.id}` ||
    path === `broker/proposals/${proposal.id}`
  )
    return detail();
  throw new Error(`Unexpected request ${options.method} ${path}`);
}
function mount(roles = ['investor'], props: Partial<BrokersHubProps> = {}) {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
          },
        })
      }
    >
      <BrokersHub userId={broker.id} userRoles={roles} {...props} />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  vi.resetAllMocks();
  setAppLocale('es');
  link = null;
  proposal = { ...INITIAL_PROPOSALS[0]!, current_version: 3 };
  failDecision = false;
  hasReportClient = false;
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
  vi.mocked(browserHttp.request).mockImplementation(
    async (options) =>
      (options as unknown as JsonRequest<unknown>).parse(
        fixture(options),
      ) as never,
  );
});
it('carga datos del servidor, busca por nombre y pagina con máximo 10', async () => {
  mount();
  fireEvent.click(
    screen.getByRole('tab', { name: 'Directorio de Comisionistas' }),
  );
  await screen.findByText(broker.name);
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  await waitFor(() =>
    expect(calls()).toContainEqual(
      expect.objectContaining({
        path: '/api/v1/brokers',
        query: { page_size: '10', cursor: 'next-directory' },
      }),
    ),
  );
  fireEvent.change(screen.getByRole('searchbox'), {
    target: { value: 'Inexistente' },
  });
  await screen.findByText('No encontramos comisionistas con ese criterio');
  expect(calls()).toContainEqual(
    expect.objectContaining({
      path: '/api/v1/brokers',
      query: { page_size: '10', q: 'Inexistente' },
    }),
  );
});
it('exige consentimiento y mantiene el vínculo solicitado pendiente de aprobación', async () => {
  mount();
  fireEvent.click(
    screen.getByRole('tab', { name: 'Directorio de Comisionistas' }),
  );
  fireEvent.click(
    await screen.findByRole('button', { name: 'Solicitar Vinculación' }),
  );
  const dialog = screen.getByRole('dialog');
  const confirm = within(dialog).getByRole('button', { name: 'Confirmar' });
  expect(confirm).toBeDisabled();
  expect(calls().filter((c) => c.method === 'POST')).toHaveLength(0);
  fireEvent.click(within(dialog).getByRole('checkbox'));
  fireEvent.click(confirm);
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );
  expect(calls()).toContainEqual(
    expect.objectContaining({
      path: '/api/v1/broker-links',
      body: { broker_id: broker.id, consent_accepted: true },
    }),
  );
  fireEvent.click(
    screen.getByRole('tab', { name: 'Mi Comisionista y Permisos' }),
  );
  await screen.findByText('Solicitud enviada');
  expect(
    screen.getByRole('button', { name: 'Autorizar Operación' }),
  ).toBeDisabled();
});
it('envía la versión vista y el código MFA real; no confirma una decisión rechazada', async () => {
  mount();
  fireEvent.click(
    screen.getByRole('tab', { name: 'Propuestas Recibidas y Chat' }),
  );
  const code = await screen.findByLabelText('Código 2FA (6 dígitos)');
  fireEvent.click(
    screen.getByRole('button', { name: /Aceptar y Firmar Propuesta/ }),
  );
  expect(calls().some((c) => c.path.endsWith('/decision'))).toBe(false);
  fireEvent.change(code, { target: { value: '123456' } });
  failDecision = true;
  fireEvent.click(
    screen.getByRole('button', { name: /Aceptar y Firmar Propuesta/ }),
  );
  await screen.findByText('Código MFA inválido');
  expect(
    screen.queryByText('Operación confirmada por el servidor.'),
  ).not.toBeInTheDocument();
  expect(calls()).toContainEqual(
    expect.objectContaining({
      path: `/api/v1/proposals/${proposal.id}/decision`,
      body: {
        version: 3,
        decision: 'accept',
        comment: '',
        totp_code: '123456',
      },
    }),
  );
  expect(code).toHaveValue('123456');
  failDecision = false;
  fireEvent.click(
    screen.getByRole('button', { name: /Aceptar y Firmar Propuesta/ }),
  );
  await screen.findByText('Operación confirmada por el servidor.');
});
it('el portal broker consulta solo sus rutas y guarda el perfil escrito', async () => {
  mount(['broker']);
  await screen.findByText(
    'Aún no tienes inversionistas vinculados a tu cartera.',
  );
  expect(calls().some((c) => c.path === '/api/v1/broker-links/current')).toBe(
    false,
  );
  fireEvent.click(screen.getByRole('tab', { name: 'Mi perfil profesional' }));
  const specialty = await screen.findByLabelText('Especialidad Bursátil');
  expect(specialty).toHaveValue(broker.specialty);
  fireEvent.change(specialty, { target: { value: 'ETF y dividendos' } });
  fireEvent.click(
    screen.getByRole('button', { name: 'Guardar Perfil de Comisionista' }),
  );
  await screen.findByText('Operación confirmada por el servidor.');
  expect(calls()).toContainEqual(
    expect.objectContaining({
      path: '/api/v1/brokers/me/profile',
      method: 'PUT',
      body: expect.objectContaining({ specialty: 'ETF y dividendos' }),
    }),
  );
});
it('aplica el período del historial y bloquea un intervalo incompleto', async () => {
  mount();
  fireEvent.click(screen.getByRole('tab', { name: 'Historial de vínculos' }));
  fireEvent.change(screen.getByLabelText('Desde'), {
    target: { value: '2026-11-01' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
  await screen.findByText('Indica ambas fechas en orden válido.');
  fireEvent.change(screen.getByLabelText('Hasta'), {
    target: { value: '2026-11-23' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
  await waitFor(() =>
    expect(calls()).toContainEqual(
      expect.objectContaining({
        path: '/api/v1/broker-links',
        query: { page_size: '10', from: '2026-11-01', to: '2026-11-23' },
      }),
    ),
  );
});
it('presenta errores de carga sin sustituirlos por comisionistas ficticios', async () => {
  vi.mocked(browserHttp.request).mockRejectedValue(
    new Error('Servicio no disponible'),
  );
  mount();
  await screen.findByText(/No se pudo consultar esta sección/);
  expect(screen.queryByText(broker.name)).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Portal Comisionista' }),
  ).not.toBeInTheDocument();
});

it('el broker aprueba con evidencia y la versión vigente, sin firma MFA inventada', async () => {
  proposal = { ...proposal, status: 'accepted', accepted_version: 3 };
  mount(['broker']);
  fireEvent.click(screen.getByRole('tab', { name: 'Propuestas y chat' }));
  fireEvent.click(
    await screen.findByRole('button', { name: 'Aprobar y crear orden' }),
  );
  const dialog = screen.getByRole('dialog');
  expect(
    within(dialog).getByRole('button', { name: 'Confirmar' }),
  ).toBeDisabled();
  fireEvent.change(within(dialog).getByLabelText('Motivo / evidencia'), {
    target: { value: 'Confirmación del cliente registrada en la propuesta.' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );
  expect(calls()).toContainEqual(
    expect.objectContaining({
      path: `/api/v1/broker/proposals/${proposal.id}/decision`,
      body: {
        version: 3,
        decision: 'approve',
        evidence_text: 'Confirmación del cliente registrada en la propuesta.',
        evidence_message_ids: [],
      },
    }),
  );
  expect(
    calls()
      .filter((c) => c.path.endsWith('/decision'))
      .every((c) => !('totp_code' in (c.body as object))),
  ).toBe(true);
});

it('conserva el cliente seleccionado al entrar desde Proponer', async () => {
  const clients = ['one', 'two'].map((id) => ({
    investor_id: id,
    name: `Cliente ${id}`,
    link_id: `link-${id}`,
    since: '2026-11-30T15:00:00Z',
    trading_authorized: false,
    order_review_enabled: false,
  }));
  vi.mocked(browserHttp.request).mockImplementation(
    async (options) =>
      (options as unknown as JsonRequest<unknown>).parse(
        options.path === '/api/v1/broker/clients' ? clients : fixture(options),
      ) as never,
  );
  mount(['broker', 'investor'], {
    initialRole: 'broker',
    initialTab: 'create',
    initialContext: { clientId: 'two' },
    lockRole: true,
  });
  await waitFor(() =>
    expect(document.querySelector('select')?.value).toBe('two'),
  );
  expect(
    screen.queryByRole('button', { name: 'Vista Inversionista' }),
  ).not.toBeInTheDocument();
});

it('abre la propuesta elegida aunque no pertenezca a la primera página', async () => {
  proposal = { ...proposal, status: 'accepted', accepted_version: 3 };
  vi.mocked(browserHttp.request).mockImplementation(
    async (options) =>
      (options as unknown as JsonRequest<unknown>).parse(
        options.path === '/api/v1/broker/proposals/older-proposal'
          ? { ...detail(), id: 'older-proposal' }
          : fixture(options),
      ) as never,
  );
  mount(['broker'], {
    initialRole: 'broker',
    initialTab: 'proposals',
    initialContext: { proposalId: 'older-proposal' },
    onNavigateToOrder: vi.fn(),
  });
  await screen.findByRole('button', { name: 'Aprobar y crear orden' });
  expect(calls()).toContainEqual(
    expect.objectContaining({
      path: '/api/v1/broker/proposals/older-proposal',
    }),
  );
  expect(
    calls().some(
      (call) => call.path === `/api/v1/broker/proposals/${proposal.id}`,
    ),
  ).toBe(false);
  expect(
    screen.queryByRole('button', { name: 'Operar en Terminal' }),
  ).not.toBeInTheDocument();
});

it('pagina el historial de reportes del comisionista, abre el detalle y genera por período', async () => {
  hasReportClient = true;
  mount(['broker']);
  fireEvent.click(screen.getByRole('tab', { name: 'Reportes' }));
  const first = await screen.findByRole('button', { name: 'Ver detalle' });
  fireEvent.click(first);
  await screen.findByRole('heading', { name: /Resumen del período/ });
  fireEvent.click(
    screen.getByText('Cliente de prueba', { selector: 'summary' }),
  );
  expect(screen.getByText('TSLA')).toBeVisible();
  expect(screen.getByText('0,000000001')).toBeVisible();
  expect(screen.getByText('0,000000002')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  await screen.findByText('Aún no hay reportes en esta página.');
  expect(calls()).toContainEqual(
    expect.objectContaining({
      path: '/api/v1/portfolio/broker/reports',
      query: { page_size: '10', cursor: 'next-reports' },
    }),
  );
  const submit = screen.getByRole('button', { name: 'Generar reporte' });
  fireEvent.click(submit);
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Selecciona un período válido',
  );
  expect(
    calls().some(
      (call) => call.path.endsWith('/reports') && call.method === 'POST',
    ),
  ).toBe(false);
  fireEvent.change(screen.getByLabelText('Desde', { selector: 'input' }), {
    target: { value: period.from },
  });
  fireEvent.change(screen.getByLabelText('Hasta', { selector: 'input' }), {
    target: { value: period.to },
  });
  fireEvent.click(submit);
  await screen.findByText('Reporte guardado.');
  expect(calls()).toContainEqual(
    expect.objectContaining({
      method: 'POST',
      path: '/api/v1/portfolio/broker/reports',
      body: period,
    }),
  );
});

it('consulta un reporte individual desde la cartera del cliente seleccionado', async () => {
  hasReportClient = true;
  mount(['broker']);
  await screen.findByText('Inversiones y órdenes del cliente');
  fireEvent.change(document.getElementById('broker-client-inspect')!, {
    target: { value: investorId },
  });
  const input = screen.getByLabelText('ID del reporte');
  const submit = screen.getByRole('button', { name: 'Consultar reporte' });
  fireEvent.change(input, { target: { value: 'incorrecto' } });
  fireEvent.click(submit);
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Ingresa un ID de reporte válido',
  );
  fireEvent.change(input, { target: { value: reportId } });
  fireEvent.click(submit);
  expect(await screen.findByText('TSLA')).toBeVisible();
  expect(calls()).toContainEqual(
    expect.objectContaining({
      path:
        '/api/v1/portfolio/broker/clients/' +
        investorId +
        '/reports/' +
        reportId,
    }),
  );
});

it('genera el reporte del cliente directamente sin pedirle ningún ID', async () => {
  hasReportClient = true;
  mount(['broker']);
  await screen.findByText('Inversiones y órdenes del cliente');
  fireEvent.change(document.getElementById('broker-client-inspect')!, {
    target: { value: investorId },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Generar reporte del cliente' }),
  );
  expect(await screen.findByText('TSLA')).toBeVisible();
  expect(calls()).toContainEqual(
    expect.objectContaining({
      method: 'POST',
      path: '/api/v1/portfolio/broker/reports',
    }),
  );
});

it('muestra versiones, decisiones localizadas, orden vinculada e indicador en vivo del chat', async () => {
  proposal = {
    ...proposal,
    status: 'approved',
    order_id: 'c79f4a76-11b4-4fc4-aaa5-3a58a422f9ef',
  };
  vi.mocked(browserHttp.request).mockImplementation(
    async (options) =>
      (options as unknown as JsonRequest<unknown>).parse(
        options.path === `/api/v1/broker/proposals/${proposal.id}`
          ? {
              ...detail(),
              decisions: [
                {
                  id: 'dec-1',
                  version: proposal.current_version,
                  actor_role: 'investor',
                  decision: 'accept',
                  comment: 'Acepto la propuesta',
                  evidence_text: '',
                  at: '2026-11-30T22:59:35.473991Z',
                },
                {
                  id: 'dec-2',
                  version: proposal.current_version,
                  actor_role: 'broker',
                  decision: 'approve',
                  comment: 'Orden enviada',
                  evidence_text: '',
                  at: '2026-11-30T23:00:44.883094Z',
                },
              ],
            }
          : fixture(options),
      ) as never,
  );
  mount(['broker'], {
    initialRole: 'broker',
    initialTab: 'proposals',
  });
  expect(await screen.findByText('#C79F4A76')).toBeVisible();
  expect(screen.getByText('En vivo')).toBeVisible();
  const summary = screen.getByText('Versiones y decisiones');
  fireEvent.click(summary);
  const history = summary.closest('details')!;
  expect(within(history).getByText('Inversionista')).toBeVisible();
  expect(within(history).getByText('Comisionista')).toBeVisible();
  expect(within(history).getByText('Aceptada')).toBeVisible();
  expect(within(history).getByText('Aprobada')).toBeVisible();
  expect(within(history).getByText('Acepto la propuesta')).toBeVisible();
  expect(within(history).getByText('Orden enviada')).toBeVisible();
});
