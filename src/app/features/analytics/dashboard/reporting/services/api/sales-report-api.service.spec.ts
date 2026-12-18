import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SalesReportApiService } from '@features/analytics/dashboard/reporting/services/api/sales-report-api.service';

describe('SalesReportApiService', () => {
  let service: SalesReportApiService;
  let httpMock: HttpTestingController;

  const mockBlob = new Blob(['content'], { type: 'application/octet-stream' });

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [SalesReportApiService, provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(SalesReportApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('requests the PDF report with dates, limit and customers', () => {
    service
      .downloadPdf({
        dateFrom: '2026-01-01',
        dateTo: '2026-12-31',
        limit: 5,
        customerIds: ['customer-1', 'customer-2'],
      })
      .subscribe((result) => expect(result).toBeInstanceOf(Blob));

    const req = httpMock.expectOne((request) => request.url === '/api/reports/sales/pdf');
    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    expect(req.request.params.get('dateFrom')).toBe('2026-01-01');
    expect(req.request.params.get('dateTo')).toBe('2026-12-31');
    expect(req.request.params.get('limit')).toBe('5');
    expect(req.request.params.getAll('customerIds[]')).toEqual(['customer-1', 'customer-2']);
    expect(req.request.params.has('mode')).toBe(false);
    req.flush(mockBlob);
  });

  it('requests the Excel report with the shared filters', () => {
    service.downloadExcel({ limit: 10 }).subscribe((result) => expect(result).toBeInstanceOf(Blob));

    const req = httpMock.expectOne((request) => request.url === '/api/reports/sales/excel');
    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    expect(req.request.params.get('limit')).toBe('10');
    expect(req.request.params.has('mode')).toBe(false);
    expect(req.request.params.has('customerIds[]')).toBe(false);
    req.flush(mockBlob);
  });
});
