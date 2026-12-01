// @vitest-environment jsdom
import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import { browserHttp } from '@/lib/api/client';
import type { JsonRequest } from '@/lib/api/http-port';
import { BrokerInstrumentPicker } from './BrokerInstrumentPicker';

const language = vi.hoisted(() => ({ locale: 'es' as 'es' | 'en' }));
vi.mock('@/lib/i18n', () => ({
  useLocale: () => ({
    locale: language.locale,
    tx: (es: string, en: string) => (language.locale === 'es' ? es : en),
  }),
}));
vi.mock('@/lib/api/client', () => ({ browserHttp: { request: vi.fn() } }));

const apple = { symbol: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ' };
const amazon = { symbol: 'AMZN', name: 'Amazon.com Inc.', exchange: 'NASDAQ' };
const nvidia = {
  symbol: 'NVDA',
  name: 'NVIDIA Corporation',
  exchange: 'NASDAQ',
};
const pageOne = { results: [apple, amazon], total: 3, page_size: 2 };
const pageTwo = { results: [nvidia], total: 3, page_size: 2 };

function respond(
  value: unknown | ((query: Record<string, string> | undefined) => unknown),
) {
  vi.mocked(browserHttp.request).mockImplementation(async (options) => {
    const response = await (typeof value === 'function'
      ? value(options.query)
      : value);
    if (response instanceof Error) throw response;
    return (options as unknown as JsonRequest<unknown>).parse(
      response,
    ) as never;
  });
}

function mount(initialSymbol = '', disabled = false) {
  const onSelect = vi.fn();
  function Harness() {
    const [symbol, setSymbol] = useState(initialSymbol);
    return (
      <BrokerInstrumentPicker
        symbol={symbol}
        disabled={disabled}
        onSelect={(value) => {
          onSelect(value);
          setSymbol(value);
        }}
      />
    );
  }
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <Harness />
    </QueryClientProvider>,
  );
  return { onSelect };
}

beforeEach(() => {
  vi.resetAllMocks();
  language.locale = 'es';
});

it('permite explorar sin escribir, sin elegir automáticamente la primera acción', async () => {
  respond(pageOne);
  const { onSelect } = mount();
  await screen.findByRole('button', { name: /AAPL.*Apple Inc/ });
  expect(browserHttp.request).toHaveBeenCalledWith(
    expect.objectContaining({
      path: '/api/v1/instruments/search',
      query: { q: 'A', page: '1', classification: 'tradable' },
      signal: expect.any(AbortSignal),
    }),
  );
  expect(screen.getByText('3 resultados')).toBeInTheDocument();
  expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();
  expect(onSelect).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /AAPL.*Apple Inc/ }));
  expect(onSelect).toHaveBeenCalledExactlyOnceWith('AAPL');
});

it('espera a que termine de escribir el nombre y borra la selección inmediatamente', async () => {
  respond((query: Record<string, string> | undefined) =>
    query?.q === 'NVIDIA'
      ? { ...pageOne, results: [nvidia], total: 1 }
      : pageOne,
  );
  const { onSelect } = mount('AAPL');
  await screen.findByText('Apple Inc.');
  const input = screen.getByRole('searchbox', {
    name: 'Buscar por empresa o símbolo',
  });
  fireEvent.change(input, { target: { value: 'N' } });
  fireEvent.change(input, { target: { value: 'NVI' } });
  fireEvent.change(input, { target: { value: 'NVIDIA' } });
  expect(onSelect).toHaveBeenCalledExactlyOnceWith('');
  expect(
    screen.queryByRole('button', { name: /AAPL.*Apple Inc/ }),
  ).not.toBeInTheDocument();
  await screen.findByText('NVIDIA Corporation');
  const queries = vi
    .mocked(browserHttp.request)
    .mock.calls.map(([request]) => request.query?.q);
  expect(queries).toEqual(['AAPL', 'NVIDIA']);
  expect(input).toHaveValue('NVIDIA');
  expect(onSelect).toHaveBeenCalledTimes(1);
});

it('pagina con total y page_size reales y no permite elegir resultados anteriores en tránsito', async () => {
  let finish!: (value: unknown) => void;
  const waiting = new Promise((resolve) => {
    finish = resolve;
  });
  respond((query: Record<string, string> | undefined) =>
    query?.page === '2' ? waiting : pageOne,
  );
  const { onSelect } = mount();
  await screen.findByText('Apple Inc.');
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  expect(
    screen.queryByRole('button', { name: /AAPL.*Apple Inc/ }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
  expect(onSelect).not.toHaveBeenCalled();
  finish(pageTwo);
  await screen.findByText('NVIDIA Corporation');
  expect(screen.getByText('Página 2 de 2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Anterior' })).toBeEnabled();
  expect(browserHttp.request).toHaveBeenLastCalledWith(
    expect.objectContaining({
      query: { q: 'A', page: '2', classification: 'tradable' },
    }),
  );
});

it('cancela la consulta anterior al cambiar la búsqueda y no elige una coincidencia tardía', async () => {
  let firstSignal: AbortSignal | undefined;
  vi.mocked(browserHttp.request).mockImplementation(async (options) => {
    if (options.query?.q === 'A') {
      firstSignal = options.signal;
      return new Promise(() => {});
    }
    return (options as unknown as JsonRequest<unknown>).parse({
      results: [nvidia],
      total: 1,
      page_size: 20,
    }) as never;
  });
  const { onSelect } = mount();
  await waitFor(() => expect(firstSignal).toBeDefined());
  fireEvent.change(screen.getByRole('searchbox'), {
    target: { value: 'NVIDIA' },
  });
  await screen.findByText('NVIDIA Corporation');
  expect(firstSignal?.aborted).toBe(true);
  expect(onSelect).not.toHaveBeenCalled();
});

it('muestra el error con reintento y recupera los resultados sin autoseleccionarlos', async () => {
  respond(new Error('offline'));
  const { onSelect } = mount();
  await screen.findByRole('alert');
  expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
  respond(pageOne);
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  await screen.findByText('Apple Inc.');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(onSelect).not.toHaveBeenCalled();
});

it('muestra vacío explícito y no habilita una página inexistente', async () => {
  respond({ results: [], total: 0, page_size: 20 });
  mount();
  await screen.findByText(
    'No hay coincidencias. Prueba otra empresa, símbolo o letra.',
  );
  expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
  expect(screen.getByText('0 resultados')).toBeInTheDocument();
});

it('explora otra letra y reinicia su paginación sin necesitar escribir', async () => {
  respond((query: Record<string, string> | undefined) =>
    query?.q === 'N' ? { results: [nvidia], total: 1, page_size: 20 } : pageOne,
  );
  const { onSelect } = mount();
  await screen.findByText('Apple Inc.');
  fireEvent.change(screen.getByLabelText('Explorar por letra'), {
    target: { value: 'N' },
  });
  await screen.findByText('NVIDIA Corporation');
  expect(browserHttp.request).toHaveBeenLastCalledWith(
    expect.objectContaining({
      query: { q: 'N', page: '1', classification: 'tradable' },
    }),
  );
  expect(screen.getByRole('searchbox')).toHaveValue('');
  expect(onSelect).not.toHaveBeenCalled();
});

it('respeta el bloqueo del formulario sin consultar el catálogo', () => {
  mount('', true);
  expect(screen.getByRole('searchbox')).toBeDisabled();
  expect(browserHttp.request).not.toHaveBeenCalled();
});

it('traduce controles y resultados al inglés', async () => {
  language.locale = 'en';
  respond(pageOne);
  mount();
  await screen.findByText('3 results');
  expect(
    screen.getByRole('searchbox', { name: 'Search by company or symbol' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
});
