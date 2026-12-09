export interface QuantityInputConfig {
  decimal: boolean;
  min: number;
  step: number;
  minFractionDigits: number;
  maxFractionDigits: number;
}

export const DECIMAL_QUANTITY_STEP = 0.001;

export function quantityInputFor(allowsDecimals: boolean | null | undefined): QuantityInputConfig {
  const decimal = allowsDecimals !== false;
  return decimal
    ? {
        decimal,
        min: DECIMAL_QUANTITY_STEP,
        step: DECIMAL_QUANTITY_STEP,
        minFractionDigits: 0,
        maxFractionDigits: 3,
      }
    : {
        decimal,
        min: 1,
        step: 1,
        minFractionDigits: 0,
        maxFractionDigits: 0,
      };
}

export function normalizeQuantity(
  value: number | null | undefined,
  allowsDecimals: boolean | null | undefined,
): number {
  const amount = value ?? 0;
  return allowsDecimals === false ? Math.round(amount) : amount;
}
