import { describe, expect, it } from 'vitest';
import { availableShareQuantity, formatShareQuantity } from './share-quantity';

describe('formatShareQuantity', () => {
  it('removes insignificant zeroes while retaining real fractional shares', () => {
    expect(formatShareQuantity('5.000000000')).toBe('5');
    expect(formatShareQuantity('0.000000000')).toBe('0');
    expect(formatShareQuantity('-0.000000000')).toBe('0');
    expect(formatShareQuantity('0.500000000')).toBe('0,5');
    expect(formatShareQuantity('1.000000002')).toBe('1,000000002');
    expect(formatShareQuantity('0.000000001')).toBe('0,000000001');
    expect(formatShareQuantity(1e-9)).toBe('0,000000001');
    expect(formatShareQuantity('0E-9')).toBe('0');
    expect(formatShareQuantity('1E-9')).toBe('0,000000001');
  });

  it('formats English separators without changing the quantity', () => {
    expect(formatShareQuantity('1000.123456789', 'en')).toBe('1,000.123456789');
    expect(formatShareQuantity('1000.123456789', 'es')).toBe('1.000,123456789');
    expect(formatShareQuantity('-0.5', 'en')).toBe('-0.5');
  });

  it('retains large integer and fractional precision without floating point conversion', () => {
    expect(formatShareQuantity('9007199254740993.123456789', 'en')).toBe(
      '9,007,199,254,740,993.123456789',
    );
    expect(formatShareQuantity('0.0000000012300', 'en')).toBe('0.00000000123');
    expect(formatShareQuantity('000005.500000000', 'en')).toBe('5.5');
  });

  it('marks absent or malformed values without inventing a zero quantity', () => {
    for (const value of [
      null,
      undefined,
      '',
      'invalid',
      '1,5',
      Number.NaN,
      Infinity,
    ])
      expect(formatShareQuantity(value)).toBe('—');
  });
});

describe('availableShareQuantity', () => {
  it('subtracts reservations exactly and never hides the smallest tradable fraction', () => {
    expect(
      formatShareQuantity(availableShareQuantity('1.000000002', '1.000000001')),
    ).toBe('0,000000001');
    expect(
      formatShareQuantity(
        availableShareQuantity('9007199254740993.1', '0.1'),
        'en',
      ),
    ).toBe('9,007,199,254,740,993');
    expect(availableShareQuantity('5', '0')).toBe('5');
    expect(availableShareQuantity('1', '2')).toBe('0');
    expect(availableShareQuantity('-0.5', '0')).toBe('0');
    expect(availableShareQuantity('invalid', '2')).toBeNull();
  });
});
