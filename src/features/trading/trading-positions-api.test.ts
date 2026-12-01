import { expect, it, vi } from 'vitest';
import { browserHttp } from '@/lib/api/client';
import type { JsonRequest } from '@/lib/api';
import { getPositions } from './trading-api';

const response = {
  positions: [
    {
      symbol: 'AAPL',
      qty: '1.000000000',
      reserved_qty: '0E-9',
      price: '3.6700',
    },
  ],
  positions_as_of: '2026-11-30T15:00:00Z',
};

it('acepta la notación decimal exponencial emitida por el backend en las posiciones', async () => {
  const request = vi.spyOn(browserHttp, 'request').mockResolvedValue(undefined);
  await getPositions();
  const options = request.mock.calls[0]?.[0] as unknown as JsonRequest<unknown>;
  expect(options.parse(response)).toEqual(response);
  request.mockRestore();
});
