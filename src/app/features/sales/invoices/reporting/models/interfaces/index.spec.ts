import { describe, it, expect } from 'vitest';
import type { InvoicesPdfFilters } from '@features/sales/invoices/reporting/models/interfaces';

describe('InvoicesPdfFilters interface', () => {
  it('should have all optional properties', () => {
    const filters: InvoicesPdfFilters = {
      dateFrom: '2025-01-01',
      dateTo: '2025-01-31',
      customerId: 'c1',
      statuses: ['DRAFT'],
      productIds: ['prod-001'],
      categoryIds: ['cat-001'],
    };

    expect(filters.dateFrom).toBe('2025-01-01');
    expect(filters.dateTo).toBe('2025-01-31');
    expect(filters.customerId).toBe('c1');
    expect(filters.statuses).toEqual(['DRAFT']);
    expect(filters.productIds).toEqual(['prod-001']);
    expect(filters.categoryIds).toEqual(['cat-001']);
  });

  it('should allow empty object', () => {
    const filters: InvoicesPdfFilters = {};
    expect(filters).toEqual({});
  });

  it('should allow partial properties', () => {
    const filters: InvoicesPdfFilters = { dateFrom: '2025-01-01', statuses: ['PAID'] };
    expect(filters.dateFrom).toBe('2025-01-01');
    expect(filters.statuses).toEqual(['PAID']);
    expect(filters.customerId).toBeUndefined();
  });
});
