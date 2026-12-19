import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { CashClosingReportApiService } from '@features/finance/treasury/reporting/services/api/cash-closing-report-api.service';

describe('CashClosingReportApiService', () => {
  let service: CashClosingReportApiService;
  let httpMock: HttpTestingController;

  const mockBlob = new Blob(['report-content'], { type: 'application/pdf' });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CashClosingReportApiService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CashClosingReportApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it.each([
    ['detail', '/api/reports/finance/cash-closing/detail/pdf'],
    ['summary', '/api/reports/finance/cash-closing/summary/pdf'],
  ] as const)('requests %s PDF with date filter', (reportType, expectedUrl) => {
    service.getPdf({ reportType, date: '2026-12-19' }).subscribe();

    const request = httpMock.expectOne(
      (entry) => entry.url === expectedUrl && entry.params.get('date') === '2026-12-19',
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.responseType).toBe('blob');
    request.flush(mockBlob);
  });

  it.each([
    ['detail', '/api/reports/finance/cash-closing/detail/excel'],
    ['summary', '/api/reports/finance/cash-closing/summary/excel'],
  ] as const)('requests %s Excel without date filter', (reportType, expectedUrl) => {
    service.getExcel({ reportType }).subscribe();

    const request = httpMock.expectOne(
      (entry) => entry.url === expectedUrl && !entry.params.has('date'),
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.responseType).toBe('blob');
    request.flush(mockBlob);
  });
});
