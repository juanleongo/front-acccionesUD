import { intlLocale, type Locale } from './i18n/locale';

const wholeFormatters = new Map<Locale, Intl.NumberFormat>();

function decimalString(
  value: string | number | null | undefined,
): string | null {
  if (value == null || (typeof value === 'number' && !Number.isFinite(value)))
    return null;
  const raw = String(value).trim();
  if (/^-?\d+(?:\.\d+)?$/.test(raw)) return raw;
  // Serialized decimals can include an exponent, for example 0E-9.
  const match = /^(-?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/.exec(raw);
  if (!match) return null;
  const [, sign = '', whole = '', fraction = '', exponent = '0'] = match;
  const offset = Number(exponent);
  if (Math.abs(offset) > 324) return null;
  const digits = whole + fraction;
  const point = whole.length + offset;
  return point <= 0
    ? `${sign}0.${'0'.repeat(-point)}${digits}`
    : point >= digits.length
      ? `${sign}${digits}${'0'.repeat(point - digits.length)}`
      : `${sign}${digits.slice(0, point)}.${digits.slice(point)}`;
}

/** Exact display only: localize separators and remove insignificant trailing zeroes. */
export function formatShareQuantity(
  value: string | number | null | undefined,
  locale: Locale = 'es',
): string {
  const decimal = decimalString(value);
  if (decimal === null) return '—';
  const negative = decimal.startsWith('-');
  const [whole = '0', fraction = ''] = decimal.replace(/^-/, '').split('.');
  const trimmedFraction = fraction.replace(/0+$/, '');
  const integer = BigInt(whole);
  let formatter = wholeFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(intlLocale(locale), {
      maximumFractionDigits: 0,
    });
    wholeFormatters.set(locale, formatter);
  }
  const sign = negative && (integer !== 0n || trimmedFraction) ? '-' : '';
  return `${sign}${formatter.format(integer)}${trimmedFraction ? `${locale === 'es' ? ',' : '.'}${trimmedFraction}` : ''}`;
}

/** Exact available-quantity display, retaining the existing clamp at zero. */
export function availableShareQuantity(
  total: string,
  reserved: string,
): string | null {
  const decimalTotal = decimalString(total);
  const decimalReserved = decimalString(reserved);
  if (decimalTotal === null || decimalReserved === null) return null;
  const [totalWhole = '0', totalFraction = ''] = decimalTotal.split('.');
  const [reservedWhole = '0', reservedFraction = ''] =
    decimalReserved.split('.');
  const precision = Math.max(totalFraction.length, reservedFraction.length);
  const available =
    BigInt(totalWhole + totalFraction.padEnd(precision, '0')) -
    BigInt(reservedWhole + reservedFraction.padEnd(precision, '0'));
  if (available <= 0n) return '0';
  if (!precision) return available.toString();
  const digits = available.toString().padStart(precision + 1, '0');
  return `${digits.slice(0, -precision)}.${digits.slice(-precision)}`;
}
