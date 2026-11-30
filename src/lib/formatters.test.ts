import { describe, expect, it } from 'vitest';
import {
  formatDecimalNumber,
  formatMarketDateTime,
  formatPercent,
  formatUsd,
  formatShareQuantity,
} from './formatters';

describe('shared formatters', () => {
  it('displays whole-share quantities without API decimal padding or scientific notation', () => {
    expect(formatShareQuantity('1.000000000')).toBe('1');
    expect(formatShareQuantity('2500.000000000')).toBe('2500');
    expect(formatShareQuantity('0E-9')).toBe('0');
    expect(formatShareQuantity('invalid')).toBe('—');
  });
  it('shows fractional shares with three decimals without changing their source value', () => {
    expect(formatShareQuantity('0.273328595')).toBe('0.273');
    expect(formatShareQuantity('1.5')).toBe('1.500');
    expect(formatShareQuantity('0.654750212')).toBe('0.655');
    expect(formatShareQuantity('0.000000001')).toBe('0.000');
  });
  it('formats positive, negative and invalid USD amounts consistently', () => {
    expect(formatUsd(1234.5)).toBe('$1,234.50');
    expect(formatUsd('9812', { withCode: true })).toBe('$9,812.00 USD');
    expect(formatUsd(-42.1, { withCode: true })).toBe('-$42.10 USD');
    expect(formatUsd('not-a-number')).toBe('$0.00');
  });

  it('formats signed percentages and decimal numbers per locale', () => {
    expect(formatPercent(0.0179, 'en')).toMatch(/^\+1\.79\s?%$/);
    expect(formatPercent(-0.025, 'es')).toMatch(/^-2,50\s?%$/);
    expect(formatDecimalNumber('1234.5678', 'en', 4)).toBe('1,234.5678');
    expect(formatDecimalNumber('invalid', 'es')).toBe('—');
  });

  it('formats valid ISO instants in explicit time zones and guards invalid dates', () => {
    const formatted = formatMarketDateTime('2026-01-12T14:30:00Z', 'en', {
      includeTime: false,
      timeZone: 'America/New_York',
    });
    expect(formatted).toBe('01/12/2026');
    expect(formatMarketDateTime('not-a-date', 'es')).toBe('—');
  });
});
