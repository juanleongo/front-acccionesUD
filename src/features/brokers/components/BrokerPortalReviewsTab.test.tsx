// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { setAppLocale } from '@/lib/i18n';
import { orderSchema } from '../brokers-schemas';
import { BrokerPortalReviewsTab } from './BrokerPortalReportsTab';

const summary = {
  id: 'order-stop',
  symbol: 'AAPL',
  side: 'buy',
  qty: '1.250000000',
  type: 'stop_limit',
  status: 'pending_broker_review',
  limit_price: '105',
  stop_price: '100',
  trail_price: null,
  trail_percent: null,
  time_in_force: 'gtc',
  order_class: 'simple',
  estimated_amount: '131.25',
  created_at: '2026-11-30T15:00:00Z',
};

it('conserva y presenta tipo, activación, límite y vigencia antes de aprobar', () => {
  setAppLocale('es');
  const parsed = orderSchema.parse(summary);
  const approve = vi.fn();
  render(
    <BrokerPortalReviewsTab
      pendingOrderReviews={[
        {
          ...parsed,
          limit_price: parsed.limit_price ?? '',
          investor_name: '',
          notional_usd: parsed.estimated_amount,
        },
      ]}
      onApproveOrder={approve}
      onRejectOrder={vi.fn()}
    />,
  );
  expect(screen.getByText(/Stop con límite/)).toBeVisible();
  expect(screen.getByText(/Precio de activación:/)).toHaveTextContent(
    '$100.00',
  );
  expect(screen.getByText(/Precio límite:/)).toHaveTextContent('$105.00');
  expect(screen.getByText(/Vigencia:/)).toHaveTextContent('Hasta cancelar');
  expect(screen.getByText('1,25 AAPL')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Aprobar Orden/ }));
  expect(approve).toHaveBeenCalledWith(
    expect.objectContaining({
      type: 'stop_limit',
      stop_price: '100',
      limit_price: '105',
    }),
  );
});

it('distingue trailing y no inventa un precio límite de cero', () => {
  setAppLocale('en');
  const order = orderSchema.parse({
    ...summary,
    type: 'trailing_stop',
    limit_price: null,
    stop_price: null,
    trail_percent: '2.5000',
    order_class: 'bracket',
  });
  render(
    <BrokerPortalReviewsTab
      pendingOrderReviews={[
        {
          ...order,
          limit_price: '',
          investor_name: '',
          notional_usd: order.estimated_amount,
        },
      ]}
      onApproveOrder={vi.fn()}
      onRejectOrder={vi.fn()}
    />,
  );
  expect(screen.getByText(/Trailing stop/)).toBeVisible();
  expect(screen.getByText(/Trailing distance/)).toHaveTextContent('2.5%');
  expect(screen.queryByText(/Limit price:/)).not.toBeInTheDocument();
  expect(
    screen.getByText(/This summary does not detail its protective legs/),
  ).toBeVisible();
});
