import { expect, it } from 'vitest';
import { proposalDecimal, sizeProposalAmount } from './proposal-sizing';

it('normalizes decimal separators without rounding or accepting grouped and exponent input', () => {
  expect(proposalDecimal(' 100,50 ', 2)).toBe('100.5');
  expect(proposalDecimal('1.000000001', 9)).toBe('1.000000001');
  for (const value of ['0', '-2', '1e2', '1,000.20', '100.001', 'Infinity'])
    expect(proposalDecimal(value, 2)).toBeNull();
});
it('sizes fractional shares exactly under the chosen stock budget', () => {
  expect(sizeProposalAmount('100', '200', true)).toMatchObject({
    qty: '0.5',
    price: '200.00',
    notional: '100.000',
    budget: '100',
  });
  expect(sizeProposalAmount('100', '149.735', true)?.price).toBe('149.74');
  expect(
    Number(sizeProposalAmount('100', '149.735', true)?.notional),
  ).toBeLessThanOrEqual(100);
});
it('floors non-fractionable quantities and rejects budgets below one share', () => {
  expect(sizeProposalAmount('100', '35', false)).toMatchObject({
    qty: '2',
    notional: '70.00',
  });
  expect(sizeProposalAmount('100', '200', false)).toBeNull();
  expect(sizeProposalAmount('0.01', '100000000', true)).toBeNull();
});
