import {
  automaticBudgetPrice,
  budgetQuantity,
  multiplyOrderValues,
} from '@/features/trading/client';

/** API decimal strings: accepts either decimal separator; never groups or rounds input. */
export function proposalDecimal(
  value: string,
  decimals: number,
): string | null {
  const normalized = value.trim().replace(',', '.');
  if (!/^[0-9]+(?:[.][0-9]+)?$/.test(normalized)) return null;
  const [whole = '0', fraction = ''] = normalized.split('.');
  if (fraction.length > decimals || normalized.length > 32) return null;
  const integral = BigInt(whole).toString();
  const decimal = fraction.replace(/0+$/, '');
  const result = `${integral}${decimal ? `.${decimal}` : ''}`;
  return /[1-9]/.test(result) ? result : null;
}

export function sizeProposalAmount(
  amount: string,
  reference: string,
  fractionable: boolean,
) {
  const budget = proposalDecimal(amount, 2);
  const price = automaticBudgetPrice(reference);
  if (!budget || !price) return null;
  const qty = budgetQuantity(budget, price, fractionable);
  if (!qty) return null;
  const notional = multiplyOrderValues(qty, price);
  return notional ? { qty, price, notional, budget } : null;
}
