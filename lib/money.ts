/**
 * Digits for a price: exact to the paisa, never rounded to the rupee.
 * 1238 -> ₹1,238 and 1237.5 -> ₹1,237.50. Spread into Intl.NumberFormat options.
 */
export function moneyDigits(amount: number) {
  const digits = toPaise(amount) % 100 === 0 ? 0 : 2;
  return { minimumFractionDigits: digits, maximumFractionDigits: digits };
}

function toPaise(amount: number): number {
  return Math.round(Number(((amount || 0) * 100).toPrecision(15)));
}

export function roundPaise(amount: number): number {
  return toPaise(amount) / 100;
}
