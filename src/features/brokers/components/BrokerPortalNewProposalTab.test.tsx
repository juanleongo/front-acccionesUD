// @vitest-environment jsdom
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
  cleanup,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { browserHttp } from '@/lib/api/client';
import type { JsonRequest } from '@/lib/api/http-port';
import { setAppLocale } from '@/lib/i18n';
import {
  BrokerPortalNewProposalTab,
  type BrokerProposalDraft,
} from './BrokerPortalNewProposalTab';

vi.mock('@/lib/api/client', () => ({ browserHttp: { request: vi.fn() } }));
vi.mock('@/features/trading/client', async (original) => ({
  ...(await original<object>()),
  InstrumentQuoteCard: () => <p>Precio disponible</p>,
}));
vi.mock('./BrokerInstrumentPicker', () => ({
  BrokerInstrumentPicker: ({
    onSelect,
  }: {
    onSelect: (symbol: string) => void;
  }) => (
    <button type="button" onClick={() => onSelect('NVDA')}>
      Elegir NVIDIA
    </button>
  ),
}));
const clients = [
  {
    investor_id: 'client-1',
    name: 'Ana Inversionista',
    link_id: 'link-1',
    since: '',
    trading_authorized: false,
    order_review_enabled: false,
  },
];
let fractionable = true;
const queries: QueryClient[] = [];
beforeEach(() => {
  setAppLocale('es');
  fractionable = true;
  vi.clearAllMocks();
  vi.mocked(browserHttp.request).mockImplementation(
    async (options) =>
      (options as unknown as JsonRequest<unknown>).parse(
        options.path.endsWith('/quote')
          ? {
              symbol: 'NVDA',
              last_trade_price: '200',
              bid_price: '199',
              ask_price: '201',
              updated_at: '2026-11-30T15:00:00Z',
              as_of: '2026-11-30T15:00:00Z',
              currency: 'USD',
              source: 'alpaca',
              is_delayed: false,
              is_stale: false,
            }
          : {
              symbol: 'NVDA',
              name: 'NVIDIA Corporation',
              tradable: true,
              fractionable,
            },
      ) as never,
  );
});
afterEach(() => {
  cleanup();
  for (const query of queries) query.clear();
  queries.length = 0;
});
function mount(
  props: { mode?: 'create' | 'edit'; initialDraft?: BrokerProposalDraft } = {},
  send = vi.fn().mockResolvedValue(true),
) {
  const query = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  queries.push(query);
  render(
    <QueryClientProvider client={query}>
      <BrokerPortalNewProposalTab
        brokerClients={clients}
        onCreateProposal={send}
        {...props}
      />
    </QueryClientProvider>,
  );
  return send;
}
async function select() {
  fireEvent.click(screen.getByRole('button', { name: 'Elegir NVIDIA' }));
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Revisar propuesta' }),
    ).toBeEnabled(),
  );
}

it('reviews the fractional quantity and does not send until explicit confirmation', async () => {
  const send = mount();
  await select();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Revisar propuesta' }));
  const review = screen.getByRole('region', {
    name: 'Resumen de la propuesta',
  });
  expect(within(review).getByText('0,5')).toBeVisible();
  expect(within(review).getByText('$100.00 USD')).toBeVisible();
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole('button', { name: 'Enviar propuesta al cliente' }),
  );
  await waitFor(() =>
    expect(send).toHaveBeenCalledWith({
      clientId: 'client-1',
      symbol: 'NVDA',
      side: 'buy',
      qty: '0.5',
      type: 'limit',
      limitPrice: '200.00',
    }),
  );
  expect(
    vi
      .mocked(browserHttp.request)
      .mock.calls.every(([input]) =>
        input.path.startsWith('/api/v1/instruments/'),
      ),
  ).toBe(true);
});
it('invalidates a reviewed draft after changing its amount', async () => {
  const send = mount();
  await select();
  fireEvent.click(screen.getByRole('button', { name: 'Revisar propuesta' }));
  fireEvent.change(screen.getByLabelText('Monto en acciones (USD)'), {
    target: { value: '50,00' },
  });
  expect(
    screen.queryByRole('button', { name: 'Enviar propuesta al cliente' }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Revisar propuesta' }));
  expect(screen.getByText('0,25')).toBeVisible();
  expect(send).not.toHaveBeenCalled();
});
it('explains non-fractionable shares only after review and rejects fractional quantities', async () => {
  fractionable = false;
  mount();
  await select();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Revisar propuesta' }));
  expect(screen.getByRole('alert')).toHaveTextContent(/unidades completas/);
  fireEvent.click(
    screen.getByRole('button', { name: 'Por cantidad de acciones' }),
  );
  fireEvent.change(screen.getByLabelText('Cantidad de acciones'), {
    target: { value: '1,5' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Revisar propuesta' }));
  expect(screen.getByRole('alert')).toHaveTextContent(/cantidades enteras/);
  expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
});
it('distinguishes a new prefilled proposal from editing an existing version', async () => {
  mount({
    initialDraft: {
      clientId: 'client-1',
      symbol: 'NVDA',
      side: 'buy',
      qty: '1.000000001',
      type: 'limit',
      limitPrice: '200',
    },
  });
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Revisar propuesta' }),
    ).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Revisar propuesta' }));
  expect(
    screen.getByRole('button', { name: 'Enviar propuesta al cliente' }),
  ).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Guardar nueva versión' }),
  ).not.toBeInTheDocument();
});
it('keeps failed submissions for retry and prevents duplicate confirmation clicks', async () => {
  let resolve!: (value: boolean) => void;
  const send = vi.fn(
    () =>
      new Promise<boolean>((done) => {
        resolve = done;
      }),
  );
  mount({}, send);
  await select();
  fireEvent.click(screen.getByRole('button', { name: 'Revisar propuesta' }));
  const confirm = screen.getByRole('button', {
    name: 'Enviar propuesta al cliente',
  });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  expect(send).toHaveBeenCalledTimes(1);
  resolve(false);
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Enviar propuesta al cliente' }),
    ).toBeEnabled(),
  );
});

it('keeps the investor fixed when editing and preserves fractional sell quantities', async () => {
  const draft: BrokerProposalDraft = {
    clientId: 'client-1',
    symbol: 'NVDA',
    side: 'sell',
    qty: '1.000000001',
    type: 'limit',
    limitPrice: '210',
  };
  const send = mount({ mode: 'edit', initialDraft: draft });
  expect(
    screen.getByRole('combobox', { name: 'Cliente inversionista' }),
  ).toBeDisabled();
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Revisar propuesta' }),
    ).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Revisar propuesta' }));
  expect(screen.getByText('1,000000001', { exact: true })).toBeVisible();
  expect(screen.getByText('Valor estimado de venta')).toBeVisible();
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole('button', { name: 'Guardar nueva versión' }),
  );
  await waitFor(() => expect(send).toHaveBeenCalledWith(draft));
});
