const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatInr(paise: number): string {
  if (paise === 0) {
    return 'Free';
  }
  return inrFormatter.format(paise / 100);
}

export function paiseToRupeesInput(paise: number): string {
  return (paise / 100).toFixed(2);
}

/**
 * Converts a decimal rupee string (e.g. "799.50") to integer paise using
 * string splitting rather than float multiplication to avoid IEEE-754 drift.
 */
export function rupeesToPaise(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }

  const [wholePart = '0', fracPart = ''] = trimmed.split('.');
  const paddedFrac = fracPart.padEnd(2, '0');
  const paise = Number(wholePart) * 100 + Number(paddedFrac);

  if (!Number.isSafeInteger(paise) || paise < 0) {
    return null;
  }

  return paise;
}
