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
import { browserHttp } from '@/lib/api/client';
import type { JsonRequest } from '@/lib/api/http-port';
import { INITIAL_BROKERS_DIRECTORY } from '../brokers.test-data';
import type { ProposalItem } from '../brokers-types';
import { BrokerDashboardOverview } from './BrokerDashboardOverview';

const language = vi.hoisted(() => ({ locale: 'es' as 'es' | 'en' }));
vi.mock('@/lib/i18n', () => ({
  useLocale: () => ({
    locale: language.locale,
    tx: (es: string, en: string) => (language.locale === 'es' ? es : en),
  }),
}));
vi.mock('@/lib/api/client', () => ({ browserHttp: { request: vi.fn() } }));

const profile = INITIAL_BROKERS_DIRECTORY[0]!;
const client = {
  investor_id: 'investor-1',
  name: 'Cliente sin autorización',
  link_id: 'link-1',
  since: '2026-11-01T14:00:00Z',
  trading_authorized: false,
  order_review_enabled: true,
};
const accepted: ProposalItem = {
  id: 'old-accepted',
  link_id: 'link-1',
  status: 'accepted',
  status_reason: null,
  current_version: 1,
  accepted_version: 1,
  order_id: null,
  failure_code: null,
  broker: { id: profile.id, name: profile.name },
  investor: { id: client.investor_id, name: client.name },
  symbol: 'NVDA',
  side: 'buy',
  qty: '0.000000001',
  type: 'market',
  estimated_cost: '0.01',
  created_at: '2026-11-01T14:00:00Z',
  updated_at: '2026-11-02T14:00:00Z',
  expires_at: '2026-12-01T14:00:00Z',
};

type Deferred = {
  promise: Promise<unknown>;
  resolve: (value: unknown) => void;
};
function deferred(): Deferred {
  let resolve!: (value: unknown) => void;
  const promise = new Promise((finish) => {
    resolve = finish;
  });
  return { promise, resolve };
}

type Fixtures = {
  accepted?: unknown;
  recent?: unknown;
  clients?: unknown;
  requests?: unknown;
  reviews?: unknown;
  profile?: unknown;
};
function mockApi(fixtures: Fixtures = {}) {
  vi.mocked(browserHttp.request).mockImplementation(async (options) => {
    let response: unknown;
    switch (options.path) {
      case '/api/v1/broker/clients':
        response = fixtures.clients ?? [client];
        break;
      case '/api/v1/broker/link-requests':
        response = fixtures.requests ?? [];
        break;
      case '/api/v1/broker/order-reviews':
        response = fixtures.reviews ?? [];
        break;
      case '/api/v1/broker/proposals':
        response =
          options.query?.status === 'accepted'
            ? (fixtures.accepted ?? { items: [accepted], next_cursor: null })
            : (fixtures.recent ?? {
                items: [
                  {
                    ...accepted,
                    id: 'recent-sent',
                    status: 'sent',
                    symbol: 'AAPL',
                    qty: '5.000000000',
                  },
                ],
                next_cursor: null,
              });
        break;
      default:
        response = fixtures.profile ?? profile;
    }
    response = await response;
    if (response instanceof Error) throw response;
    return (options as unknown as JsonRequest<unknown>).parse(
      response,
    ) as never;
  });
}
function mount() {
  const onOpenBrokerTab = vi.fn();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <BrokerDashboardOverview
        userId={profile.id}
        firstName="Carlos"
        fullName={profile.name}
        canSwitchToInvestor={false}
        workspaceView="broker"
        onSwitchWorkspace={vi.fn()}
        onOpenBrokerTab={onOpenBrokerTab}
        onNavigateSection={vi.fn()}
      />
    </QueryClientProvider>,
  );
  return { onOpenBrokerTab, queryClient };
}
function metric(title: string) {
  return screen
    .getByRole('heading', { name: title })
    .closest<HTMLElement>('article')!;
}
beforeEach(() => {
  language.locale = 'es';
  vi.resetAllMocks();
});

it('consulta aceptadas por separado, conserva precisión y abre la propuesta concreta', async () => {
  mockApi();
  const { onOpenBrokerTab } = mount();
  await screen.findByText(/0,000000001 NVDA/);
  expect(browserHttp.request).toHaveBeenCalledWith(
    expect.objectContaining({
      path: '/api/v1/broker/proposals',
      query: { status: 'accepted', page_size: '10' },
    }),
  );
  expect(screen.getByText(/5 AAPL/)).toBeInTheDocument();
  expect(screen.queryByText(/5\.000000000/)).not.toBeInTheDocument();
  const row = screen
    .getByText(/0,000000001 NVDA/)
    .closest<HTMLElement>('div[class*="itemCard"]')!;
  fireEvent.click(within(row).getByRole('button', { name: 'Abrir' }));
  expect(onOpenBrokerTab).toHaveBeenCalledWith('proposals', {
    proposalId: 'old-accepted',
  });
  fireEvent.click(screen.getByRole('button', { name: /Atender pendientes/ }));
  expect(onOpenBrokerTab).toHaveBeenCalledWith('proposals', {
    status: 'accepted',
  });
});

it('permite proponer sin autorización de conversión y conserva el cliente elegido', async () => {
  mockApi();
  const { onOpenBrokerTab } = mount();
  await screen.findByText('Autorización de conversión pendiente');
  fireEvent.click(screen.getByRole('button', { name: 'Proponer' }));
  expect(onOpenBrokerTab).toHaveBeenCalledWith('create', {
    clientId: client.investor_id,
  });
  expect(
    screen.getByText(/Con un vínculo activo puedes recomendar/),
  ).toBeInTheDocument();
  expect(screen.queryByText(/2% Total|40%|60%/)).not.toBeInTheDocument();
});

it('no presenta una bandeja parcial como total mientras una fuente sigue cargando', async () => {
  const waiting = deferred();
  mockApi({ reviews: waiting.promise });
  mount();
  await screen.findByText(/0,000000001 NVDA/);
  expect(
    within(metric('Bandeja Operativa')).getByText('…'),
  ).toBeInTheDocument();
  expect(
    screen.getByText('Consultando órdenes en revisión…'),
  ).toBeInTheDocument();
  waiting.resolve([]);
  await waitFor(() =>
    expect(
      within(metric('Bandeja Operativa')).getByText('1'),
    ).toBeInTheDocument(),
  );
});

it('marca el conteo como mínimo cuando hay más aceptadas fuera de la página', async () => {
  mockApi({ accepted: { items: [accepted], next_cursor: 'more' } });
  mount();
  await screen.findByText(/Hay al menos 1 propuestas aceptadas/);
  expect(
    within(metric('Bandeja Operativa')).getByText('1+'),
  ).toBeInTheDocument();
  expect(
    within(metric('Bandeja Operativa')).getByText(/1\+ aceptadas/),
  ).toBeInTheDocument();
});

it('diferencia los errores de revisión y reputación de ceros o ausencia de reseñas', async () => {
  mockApi({ reviews: new Error('offline'), profile: new Error('offline') });
  mount();
  await screen.findByText('No se pudieron consultar las órdenes en revisión.');
  expect(
    within(metric('Bandeja Operativa')).getByText('—'),
  ).toBeInTheDocument();
  expect(
    within(metric('Propuestas Convertidas')).getByText('—'),
  ).toBeInTheDocument();
  expect(
    within(metric('Reputación Pública')).getByText('No disponible'),
  ).toBeInTheDocument();
  expect(screen.queryByText('Sin reseñas')).not.toBeInTheDocument();
  expect(
    screen.queryByText(/1 inversionistas históricos/),
  ).not.toBeInTheDocument();
});

it('mantiene las propuestas recientes cuando falla aceptadas y permite reintentar esa consulta', async () => {
  const fixtures: Fixtures = { accepted: new Error('offline') };
  mockApi(fixtures);
  mount();
  const message = await screen.findByText(
    'No se pudieron consultar las propuestas aceptadas.',
  );
  expect(screen.getByText(/5 AAPL/)).toBeInTheDocument();
  expect(
    within(metric('Bandeja Operativa')).getByText('—'),
  ).toBeInTheDocument();
  fixtures.accepted = { items: [accepted], next_cursor: null };
  fireEvent.click(
    within(message.closest<HTMLElement>('[role="alert"]')!).getByRole(
      'button',
      {
        name: 'Reintentar',
      },
    ),
  );
  await screen.findByText(/0,000000001 NVDA/);
  expect(
    screen.queryByText('No se pudieron consultar las propuestas aceptadas.'),
  ).not.toBeInTheDocument();
});

it('no descarta aceptadas antiguas cuando falla la lista reciente', async () => {
  mockApi({ recent: new Error('offline') });
  mount();
  await screen.findByText('No se pudieron consultar las propuestas recientes.');
  expect(screen.getByText(/0,000000001 NVDA/)).toBeInTheDocument();
  expect(
    screen.queryByText(/Todavía no has emitido propuestas/),
  ).not.toBeInTheDocument();
});

it('traduce el proceso y las acciones profesionales al inglés', async () => {
  language.locale = 'en';
  mockApi();
  const { onOpenBrokerTab } = mount();
  await screen.findByText(/0\.000000001 NVDA/);
  expect(
    screen.getByRole('heading', { name: 'From proposal to execution' }),
  ).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: /Edit professional profile/ }),
  );
  expect(onOpenBrokerTab).toHaveBeenCalledWith('profile');
});

it('actualiza en segundo plano sin reemplazar la información por una carga', async () => {
  const fixtures: Fixtures = {};
  mockApi(fixtures);
  const { queryClient } = mount();
  await screen.findByText(/0,000000001 NVDA/);
  const waiting = deferred();
  fixtures.reviews = waiting.promise;
  const refetch = queryClient.refetchQueries({
    queryKey: ['brokers', profile.id, 'broker', 'reviews'],
    exact: true,
  });
  await waitFor(() => expect(queryClient.isFetching()).toBe(1));
  expect(
    within(metric('Bandeja Operativa')).getByText('1'),
  ).toBeInTheDocument();
  expect(
    screen.queryByText('Consultando órdenes en revisión…'),
  ).not.toBeInTheDocument();
  waiting.resolve([]);
  await refetch;
});
