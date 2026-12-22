import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ReceivablesApiService } from '@features/finance/treasury/receivables/services/api/receivables-api.service';

describe('Receivables action queries', () => {
  let service: ReceivablesApiService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ReceivablesApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it.each(['PAY_ALL', 'PAY_PARTIAL', 'REFUND'] as const)(
    'sends %s to the server before customer pagination',
    (action) => {
      service.searchCustomersWithDebt({ action, page: 2, size: 10, search: 'Client' }).subscribe();
      const request = http.expectOne((request) => request.url.endsWith('/receivables/customers'));
      expect(request.request.params.get('action')).toBe(action);
      expect(request.request.params.get('page')).toBe('2');
      expect(request.request.params.get('search')).toBe('Client');
      request.flush({ content: [] });
    },
  );

  it('does not restrict the regular customer list', () => {
    service.searchCustomersWithDebt({ page: 0 }).subscribe();
    const request = http.expectOne((request) => request.url.endsWith('/receivables/customers'));
    expect(request.request.params.has('action')).toBe(false);
    request.flush({ content: [] });
  });

  it('sends selected statuses when searching customers with debt', () => {
    service.searchCustomersWithDebt({ page: 0, statuses: ['PENDING', 'OVERDUE'] }).subscribe();
    const request = http.expectOne((item) => item.url.endsWith('/receivables/customers'));
    expect(request.request.params.getAll('status[]')).toEqual(['PENDING', 'OVERDUE']);
    request.flush({ content: [] });
  });

  it('sends selected statuses and return statuses when loading customer invoices', () => {
    service
      .getCustomerInvoices('customer-1', {
        page: 0,
        statuses: ['PENDING_PAYMENT', 'PARTIALLY_PAID'],
        returnStatus: ['NONE'],
      })
      .subscribe();
    const request = http.expectOne((item) =>
      item.url.endsWith('/receivables/customers/customer-1/invoices'),
    );
    expect(request.request.params.getAll('status[]')).toEqual([
      'PENDING_PAYMENT',
      'PARTIALLY_PAID',
    ]);
    expect(request.request.params.getAll('returnStatus[]')).toEqual(['NONE']);
    request.flush({ content: [] });
  });

  it('sends payment history filters to the server', () => {
    service
      .getPaymentHistory({
        page: 0,
        size: 10,
        type: 'ADVANCE',
        customerIds: ['customer-1', 'customer-2'],
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
      })
      .subscribe();
    const request = http.expectOne((item) => item.url.endsWith('/receivables/payments/history'));
    expect(request.request.params.get('type')).toBe('ADVANCE');
    expect(request.request.params.get('customerIds')).toBe('customer-1,customer-2');
    expect(request.request.params.get('dateFrom')).toBe('2026-01-01');
    expect(request.request.params.get('dateTo')).toBe('2026-01-31');
    request.flush({ content: [] });
  });

  it('creates a pending payment for validation', () => {
    service
      .createPayment({
        customerId: 'customer-1',
        targetInvoiceId: 'invoice-1',
        status: 'PENDING',
        amount: 25,
        paymentMethodId: 'method-1',
        referenceNumber: 'REF-1',
        paymentDate: '2026-01-15',
      })
      .subscribe();
    const request = http.expectOne((item) => item.url.endsWith('/payments'));
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toMatchObject({
      customerId: 'customer-1',
      status: 'PENDING',
      amount: 25,
      paymentMethodId: 'method-1',
    });
    request.flush({ id: 'payment-1', status: 'PENDING' });
  });

  it('loads pending validation payments from the dedicated endpoint', () => {
    service.listPendingPayments().subscribe();
    const request = http.expectOne((item) => item.url.endsWith('/receivables/payments/pending'));
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.get('size')).toBe('200');
    request.flush({
      content: [
        {
          id: 'payment-1',
          customerName: 'Customer 1',
          invoiceCount: 2,
          invoiceNumber: null,
          notes: 'Batch validation',
          referenceNumber: 'REF-1',
        },
      ],
    });
  });
});
