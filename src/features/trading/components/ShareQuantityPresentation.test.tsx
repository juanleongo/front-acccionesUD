// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { setAppLocale } from '@/lib/i18n';
import { ActiveOrdersTable } from '../ActiveOrdersTable';
import { orderSchema } from '../trading-api';
import { PositionsCard } from './PositionsCard';

beforeEach(() => setAppLocale('es'));

it('labels requested and filled quantities without changing the API data or selected order', () => {
  const order = orderSchema.parse({
    id: 'order-1',
    status: 'PENDING',
    status_cause: null,
    provider_status: null,
    symbol: 'AAPL',
    exchange: 'NASDAQ',
    side: 'buy',
    qty: '5.000000000',
    filled_qty: '0.000000000',
    filled_avg_price: null,
    fully_filled: false,
    type: 'market',
    order_class: 'simple',
    time_in_force: 'day',
    limit_price: null,
    stop_price: null,
    trail_price: null,
    trail_percent: null,
    reference_price: '100',
    estimated_amount: '510',
    created_at: '2026-11-30T15:00:00Z',
    scheduled_for: null,
    returned_for_changes: false,
  });
  const select = vi.fn();
  render(<ActiveOrdersTable orders={[order]} onSelect={select} />);
  expect(screen.getByText('Solicitadas: 5')).toBeVisible();
  expect(screen.getByText('Ejecutadas: 0')).toBeVisible();
  expect(screen.queryByText(/5\.000000000/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Detalle y acciones' }));
  expect(select).toHaveBeenCalledWith('order-1');
  expect(order.qty).toBe('5.000000000');
  expect(order.filled_qty).toBe('0.000000000');
});

it('keeps the smallest available share fraction visible when most shares are reserved', () => {
  render(
    <PositionsCard
      positions={[
        {
          symbol: 'AAPL',
          qty: '1.000000002',
          reserved_qty: '1.000000001',
          price: '100',
        },
      ]}
      positionsAsOf={undefined}
      isPending={false}
      isError={false}
    />,
  );
  const row = screen.getByRole('row', { name: /AAPL/ });
  const cells = within(row).getAllByRole('cell');
  expect(cells[1]).toHaveTextContent('1,000000002');
  expect(cells[2]).toHaveTextContent('1,000000001');
  expect(cells[3]).toHaveTextContent('0,000000001');
});
