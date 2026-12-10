import { describe, expect, it } from 'vitest';
import {
  normalizeQuantity,
  quantityInputFor,
} from '@core/units/quantity-input';

describe('quantity input rules', () => {
  it('uses integer quantities when the unit does not allow decimals', () => {
    expect(quantityInputFor(false)).toEqual({
      decimal: false,
      min: 1,
      step: 1,
      minFractionDigits: 0,
      maxFractionDigits: 0,
    });
  });

  it('uses three decimal places for measurement units', () => {
    expect(quantityInputFor(true)).toEqual({
      decimal: true,
      min: 0.001,
      step: 0.001,
      minFractionDigits: 0,
      maxFractionDigits: 3,
    });
  });

  it('defaults to decimal quantities when the unit is unknown', () => {
    expect(quantityInputFor(undefined).maxFractionDigits).toBe(3);
  });

  it('rounds integer quantities and preserves decimal ones', () => {
    expect(normalizeQuantity(4.6, false)).toBe(5);
    expect(normalizeQuantity(4.678, true)).toBe(4.678);
    expect(normalizeQuantity(null, false)).toBe(0);
  });
});
