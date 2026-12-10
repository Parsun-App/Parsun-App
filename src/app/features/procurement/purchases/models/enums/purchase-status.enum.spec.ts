import { describe, expect, it } from 'vitest';
import { isPurchaseReturnable, PurchaseStatus } from './purchase-status.enum';

describe('isPurchaseReturnable', () => {
  it('does not allow returns for draft purchases', () => {
    expect(isPurchaseReturnable(PurchaseStatus.DRAFT)).toBe(false);
  });

  it('allows returns from manufacturing onwards', () => {
    expect(isPurchaseReturnable(PurchaseStatus.MANUFACTURING)).toBe(true);
    expect(isPurchaseReturnable(PurchaseStatus.SENT)).toBe(true);
    expect(isPurchaseReturnable(PurchaseStatus.RECEIVING)).toBe(true);
    expect(isPurchaseReturnable(PurchaseStatus.CONFIRMED)).toBe(true);
    expect(isPurchaseReturnable(PurchaseStatus.PAID)).toBe(true);
    expect(isPurchaseReturnable(PurchaseStatus.PARTIALLY_PAID)).toBe(true);
    expect(isPurchaseReturnable(PurchaseStatus.OVERDUE)).toBe(true);
    expect(isPurchaseReturnable(PurchaseStatus.PARTIAL_RETURN)).toBe(true);
  });

  it('does not allow returns for cancelled or fully returned purchases', () => {
    expect(isPurchaseReturnable(PurchaseStatus.CANCELLED)).toBe(false);
    expect(isPurchaseReturnable(PurchaseStatus.FULLY_RETURNED)).toBe(false);
  });
});
