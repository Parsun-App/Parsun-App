import { describe, expect, it } from 'vitest';
import {
  baseQuantityForLot,
  canSellByLot,
  clampQuantityToStock,
  lotFactor,
  maxQuantityForStock,
  unitsPerLotValue,
} from '@core/units/lot.models';

describe('lot models', () => {
  it('uses one unit per lot when the value is missing or invalid', () => {
    expect(unitsPerLotValue(undefined)).toBe(1);
    expect(unitsPerLotValue(0)).toBe(1);
    expect(unitsPerLotValue(-3)).toBe(1);
    expect(unitsPerLotValue(10)).toBe(10);
  });

  it('calculates the lot factor only when selling by lot', () => {
    expect(lotFactor(false, 10)).toBe(1);
    expect(lotFactor(true, 10)).toBe(10);
    expect(lotFactor(true, null)).toBe(1);
  });

  it('returns base quantity for lot sales', () => {
    expect(baseQuantityForLot(3, true, 10)).toBe(30);
    expect(baseQuantityForLot(3, false, 10)).toBe(3);
  });

  it('limits lot quantities to whole lots available in stock', () => {
    expect(maxQuantityForStock({ available: 30, sellByLot: true, unitsPerLot: 10 })).toBe(3);
    expect(maxQuantityForStock({ available: 25, sellByLot: true, unitsPerLot: 3 })).toBe(8);
    expect(
      maxQuantityForStock({
        available: 60,
        sellByLot: true,
        unitsPerLot: 10,
        multiplier: 2,
      }),
    ).toBe(3);
  });

  it('limits integer unit quantities without decimals', () => {
    expect(maxQuantityForStock({ available: 25.9, allowsDecimals: false })).toBe(25);
    expect(maxQuantityForStock({ available: 25.9, allowsDecimals: true })).toBe(25.9);
  });

  it('does not limit quantities for unlimited documents', () => {
    expect(maxQuantityForStock({ available: 3, unlimited: true, sellByLot: true })).toBe(999999);
  });

  it('clamps lot quantities down to the maximum available', () => {
    expect(clampQuantityToStock(5, { available: 30, sellByLot: true, unitsPerLot: 10 })).toBe(3);
    expect(clampQuantityToStock(2.7, { available: 30, sellByLot: true, unitsPerLot: 10 })).toBe(2);
  });

  it('requires the global lot setting to allow selling by lot', () => {
    const product = {
      baseUnit: 'UNIT',
      sellByLot: true,
      lotType: 'BOX' as const,
      unitsPerLot: 10,
    };
    expect(canSellByLot(product)).toBe(true);
    expect(canSellByLot({ ...product, sellByLotEnabled: true })).toBe(true);
    expect(canSellByLot({ ...product, sellByLotEnabled: false })).toBe(false);
  });
});
