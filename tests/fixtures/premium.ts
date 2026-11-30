import type { Page } from '@playwright/test';
import { installResponsiveFixtures } from './responsive';

/** All subscription and financial requests stay inside browser fixtures. */
export async function installPremiumFixtures(page: Page, enabled = true) {
  await installResponsiveFixtures(page, false);
  const userId = '00000000-0000-4000-8000-000000000001';
  const instant = '2026-11-28T15:00:00Z';
  let premium = enabled;
  let cancelled = false;
  const writes: { path: string; body: unknown }[] = [];
  const reads: string[] = [];
  const lists = [
    {
      id: 'list-1',
      name: 'Mis empresas a largo plazo',
      symbols: ['AAPL', 'NVDA'],
    },
  ];
  const alerts = [
    {
      id: 'alert-1',
      symbol: 'AAPL',
      comparator: 'above',
      threshold: '200.00',
      status: 'active',
      created_at: instant,
      triggered_at: null as string | null,
    },
    {
      id: 'alert-2',
      symbol: 'NVDA',
      comparator: 'below',
      threshold: '0.4754',
      status: 'triggered',
      created_at: instant,
      triggered_at: instant,
    },
  ];
  const payment = {
    id: 'payment-1',
    stripe_invoice_id: 'private-invoice-reference',
    plan: 'monthly',
    amount: '12.00',
    currency: 'USD',
    period_start: '2026-11-01T05:00:00Z',
    period_end: '2026-12-01T05:00:00Z',
    result: 'paid',
    occurred_at: instant,
  };
  const subscription = () => ({
    id: 'subscription-1',
    plan: 'monthly',
    status: 'active',
    current_period_start: '2026-11-01T05:00:00Z',
    current_period_end: '2026-12-01T05:00:00Z',
    cancel_at_period_end: cancelled,
    cancel_reason: cancelled ? 'Pausa de renovación' : null,
    cancel_requested_at: cancelled ? instant : null,
  });
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const body = request.postData() ? request.postDataJSON() : undefined;
    if (request.method() === 'GET') reads.push(url.pathname + url.search);
    else writes.push({ path, body });
    let data: unknown;
    if (path === '/api/v1/users/me')
      data = {
        user_id: userId,
        first_names: 'Daniel',
        last_names: 'Sanabria',
        email: 'test@example.org',
        phone: '+573001234567',
        country: 'CO',
        account_status: 'active',
        registered_at: instant,
        is_premium: premium,
        roles: ['investor'],
        kyc_status: 'ACTIVE',
        kyc_status_unavailable: false,
        interests: ['NASDAQ'],
        investor_level: 'experienced',
        mfa_enrolled: true,
        associated_broker: null,
      };
    else if (path === '/api/v1/subscriptions/plans')
      data = [
        { code: 'monthly', price: '12.00', currency: 'USD', interval: 'month' },
        { code: 'annual', price: '120.00', currency: 'USD', interval: 'year' },
      ];
    else if (path === '/api/v1/subscriptions/me')
      data = {
        subscription: premium ? subscription() : null,
        plan: null,
        latest_payment: premium ? payment : null,
        next_charge_at: cancelled ? null : '2026-12-01T05:00:00Z',
      };
    else if (path === '/api/v1/subscriptions/me/payments')
      data = {
        items: premium
          ? [payment, { ...payment, id: 'payment-2', result: 'failed' }]
          : [],
        next_cursor: url.searchParams.has('cursor') ? null : 'next-page',
      };
    else if (path === '/api/v1/subscriptions/me/payments/payment-1')
      data = payment;
    else if (path === '/api/v1/subscriptions/me/cancel') {
      cancelled = true;
      data = subscription();
    } else if (path === '/api/v1/subscriptions/checkout') {
      await route.fulfill({
        status: 503,
        json: { code: 'PAYMENTS_UNAVAILABLE', message: 'Provider unavailable' },
      });
      return;
    } else if (path === '/api/v1/watchlists') {
      if (request.method() === 'POST')
        lists.push({ id: 'list-2', name: body.name, symbols: [] });
      data = request.method() === 'POST' ? lists.at(-1) : lists;
    } else if (path === '/api/v1/watchlists/list-1') data = lists[0];
    else if (path === '/api/v1/watchlists/list-1/items') {
      lists[0]!.symbols.push(body.symbol);
      data = lists[0];
    } else if (
      path.startsWith('/api/v1/watchlists/list-1/items/') &&
      request.method() === 'DELETE'
    ) {
      lists[0]!.symbols = lists[0]!.symbols.filter(
        (symbol) => symbol !== decodeURIComponent(path.split('/').at(-1)!),
      );
      data = lists[0];
    } else if (path === '/api/v1/price-alerts') {
      if (request.method() === 'POST')
        alerts.push({
          id: 'alert-3',
          symbol: body.symbol,
          comparator: body.comparator,
          threshold: body.threshold,
          status: 'active',
          created_at: instant,
          triggered_at: null,
        });
      data = request.method() === 'POST' ? alerts.at(-1) : alerts;
    } else if (
      path === '/api/v1/price-alerts/alert-1' &&
      request.method() === 'DELETE'
    ) {
      alerts.splice(0, 1);
      await route.fulfill({ status: 204 });
      return;
    } else {
      await route.fallback();
      return;
    }
    await route.fulfill({ json: data });
  });
  return {
    writes,
    reads,
    setPremium: (value: boolean) => {
      premium = value;
    },
  };
}
