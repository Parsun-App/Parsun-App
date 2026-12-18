import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TopProductsReportApiService } from '@features/analytics/dashboard/reporting/services/api/top-products-report-api.service';

describe('TopProductsReportApiService', () => {
  let service: TopProductsReportApiService;
  let httpMock: HttpTestingController;

  const mockBlob = new Blob(['content'], { type: 'application/octet-stream' });

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [TopProductsReportApiService, provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(TopProductsReportApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('requests the PDF report with dates, categories and limit', () => {
    service
      .downloadPdf({
        dateFrom: '2026-01-01',
        dateTo: '2026-12-31',
        categoryIds: ['category-1', 'category-2'],
        limit: 10,
      })
      .subscribe((result) => expect(result).toBeInstanceOf(Blob));

    const req = httpMock.expectOne(
      (request) => request.url === '/api/reports/sales/top-products/pdf',
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    expect(req.request.params.get('dateFrom')).toBe('2026-01-01');
    expect(req.request.params.get('dateTo')).toBe('2026-12-31');
    expect(req.request.params.getAll('categoryIds[]')).toEqual(['category-1', 'category-2']);
    expect(req.request.params.get('limit')).toBe('10');
    req.flush(mockBlob);
  });

  it('omits the limit when it is empty or not positive', () => {
    service.downloadExcel({ limit: 0 }).subscribe((result) => expect(result).toBeInstanceOf(Blob));

    const req = httpMock.expectOne(
      (request) => request.url === '/api/reports/sales/top-products/excel',
    );
    expect(req.request.params.has('limit')).toBe(false);
    expect(req.request.params.has('dateFrom')).toBe(false);
    expect(req.request.params.has('dateTo')).toBe(false);
    req.flush(mockBlob);
  });
});
