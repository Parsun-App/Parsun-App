import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CustomerBalanceApiService,
  CreateAddBalanceRequest,
} from '@features/partners/customers/services/api/customer-balance-api.service';

describe('CustomerBalanceApiService.addBalance', () => {
  let service: CustomerBalanceApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CustomerBalanceApiService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CustomerBalanceApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('posts amount and notes to the balance add endpoint', () => {
    const payload: CreateAddBalanceRequest = {
      amount: 50,
      notes: 'Carga inicial',
      reference: 'REF-1',
    };
    let balance = 0;
    service.addBalance('customer-1', payload).subscribe((response) => {
      balance = response.totalBalance;
    });

    const request = httpMock.expectOne('/api/customers/customer-1/balance/add');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush({ customerId: 'customer-1', totalBalance: 50, createdAt: null, updatedAt: null });
    expect(balance).toBe(50);
  });

  it('filters transactions with a comma separated type query parameter', () => {
    service.getTransactions('customer-1', 0, 10, ['CREDITS', 'MANUAL']).subscribe();

    const request = httpMock.expectOne(
      (req) => req.url === '/api/customers/customer-1/balance/transactions',
    );
    expect(request.request.params.get('type')).toBe('CREDITS,MANUAL');
    request.flush({ content: [], totalElements: 0, totalPages: 0, size: 10, number: 0 });
  });
});
