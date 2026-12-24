import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BalanceMovementsReportApiService } from '@features/partners/customers/reporting/services/api';

describe('BalanceMovementsReportApiService', () => {
  let service: BalanceMovementsReportApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        BalanceMovementsReportApiService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(BalanceMovementsReportApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('downloads the customer balance movements report as PDF with every filter', () => {
    service
      .getPdf({
        customerId: 'customer-1',
        dateFrom: '2026-01-01',
        dateTo: '2026-12-31',
        types: ['INVOICES', 'MANUAL'],
        number: 'INV-1',
        reference: 'Pendiente',
        amount: 25,
      })
      .subscribe();

    const request = httpMock.expectOne(
      (req) => req.url === '/api/reports/customers/balance-movements/pdf',
    );
    expect(request.request.params.get('customerId')).toBe('customer-1');
    expect(request.request.params.get('dateFrom')).toBe('2026-01-01');
    expect(request.request.params.get('dateTo')).toBe('2026-12-31');
    expect(request.request.params.get('type')).toBe('INVOICES,MANUAL');
    expect(request.request.params.get('number')).toBe('INV-1');
    expect(request.request.params.get('reference')).toBe('Pendiente');
    expect(request.request.params.get('amount')).toBe('25');
    request.flush(new Blob());
  });

  it('downloads the report as Excel', () => {
    service.getExcel({ types: ['PAYMENTS'] }).subscribe();
    const request = httpMock.expectOne(
      (req) => req.url === '/api/reports/customers/balance-movements/excel',
    );
    expect(request.request.params.get('type')).toBe('PAYMENTS');
    request.flush(new Blob());
  });
});
