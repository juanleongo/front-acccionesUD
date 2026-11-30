/** Public reference tariff, reviewed against wallet/domain/subscriptions.py.
 * The authenticated subscription API remains authoritative at checkout.
 * Never use these editorial values as a payment or account-data fallback.
 */
export const publicSubscriptionPricing = {
  currency: 'USD',
  monthlyCents: 1200,
  annualCents: 12000,
  watchlistLimit: 20,
  symbolsPerList: 50,
} as const;
