export const SUPPORTED_TAX_YEARS = [2024, 2025, 2026] as const;
export const DEFAULT_TAX_YEAR = SUPPORTED_TAX_YEARS[0];
export type TaxYear = typeof SUPPORTED_TAX_YEARS[number];

export const schedule1ASeniorBirthDateCutoffs: Readonly<Partial<Record<TaxYear, string>>> = {
  // 2025 Instructions for Form 1040, Schedule 1-A Part V.
  2025: '1961-01-02',
  2026: '1962-01-02',
};

export function requireSupportedTaxYear(value: unknown): TaxYear {
  const taxYear = SUPPORTED_TAX_YEARS.find((year) => year === value);
  if (taxYear === undefined) {
    throw new Error(`Unsupported taxYear ${String(value)}. Supported years are ${SUPPORTED_TAX_YEARS.join(', ')}.`);
  }
  return taxYear;
}
