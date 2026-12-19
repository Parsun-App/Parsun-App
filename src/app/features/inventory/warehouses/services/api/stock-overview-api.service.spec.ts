import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { StockOverviewApiService } from '@features/inventory/warehouses/services/api/stock-overview-api.service';

describe('StockOverviewApiService', () => {
  let service: StockOverviewApiService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(StockOverviewApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('sends all filters and pagination to the inventory endpoint', () => {
    service
      .getOverview({
        groupBy: 'WAREHOUSE',
        warehouseIds: ['wh-2'],
        categoryIds: ['cat-1'],
        search: ' M-01 ',
        page: 2,
        size: 25,
      })
      .subscribe();
    const req = http.expectOne((request) => request.url === '/api/warehouses/stock');
    expect(req.request.params.get('groupBy')).toBe('WAREHOUSE');
    expect(req.request.params.get('warehouseId')).toBe('wh-2');
    expect(req.request.params.get('categoryId')).toBe('cat-1');
    expect(req.request.params.get('search')).toBe('M-01');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('size')).toBe('25');
    req.flush({});
  });

  it('omits optional filters for the consolidated stock view', () => {
    service.getOverview({ page: 0, size: 10 }).subscribe();
    const req = http.expectOne((request) => request.url === '/api/warehouses/stock');
    expect(req.request.params.keys().sort()).toEqual(['page', 'size']);
    req.flush({});
  });

  it('sends NONE when the ungrouped view is requested explicitly', () => {
    service.getOverview({ groupBy: 'NONE', page: 0, size: 10 }).subscribe();
    const req = http.expectOne((request) => request.url === '/api/warehouses/stock');
    expect(req.request.params.get('groupBy')).toBe('NONE');
    expect(req.request.params.has('warehouseId')).toBe(false);
    expect(req.request.params.has('categoryId')).toBe(false);
    expect(req.request.params.has('search')).toBe(false);
    req.flush({});
  });

  it('sends the with-stock filter when only products with stock are requested', () => {
    service.getOverview({ groupBy: 'NONE', withStock: true, page: 0, size: 10 }).subscribe();
    const req = http.expectOne((request) => request.url === '/api/warehouses/stock');
    expect(req.request.params.get('withStock')).toBe('true');
    req.flush({});
  });

  it('omits whitespace-only search while keeping the requested grouping', () => {
    service.getOverview({ groupBy: 'PRODUCT', search: '   ', page: 0, size: 10 }).subscribe();
    const req = http.expectOne((request) => request.url === '/api/warehouses/stock');
    expect(req.request.params.get('groupBy')).toBe('PRODUCT');
    expect(req.request.params.has('search')).toBe(false);
    req.flush({});
  });
});
