export const SUPPORTED_TAX_YEARS = [2024, 2026] as const;
export const DEFAULT_TAX_YEAR = SUPPORTED_TAX_YEARS[0];
export type TaxYear = typeof SUPPORTED_TAX_YEARS[number];

export function requireSupportedTaxYear(value: unknown): TaxYear {
  const taxYear = SUPPORTED_TAX_YEARS.find((year) => year === value);
  if (taxYear === undefined) {
    throw new Error(`Unsupported taxYear ${String(value)}. Supported years are ${SUPPORTED_TAX_YEARS.join(', ')}.`);
  }
  return taxYear;
}
