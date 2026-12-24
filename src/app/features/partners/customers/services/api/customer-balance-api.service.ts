import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { CustomerBalanceResponse } from '@features/partners/customers/models/interfaces/customer-balance.interface';
import { BalanceTransactionResponse } from '@features/partners/customers/models/interfaces/balance-transaction.interface';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';

export interface AdvancePaymentSplitRequest {
  paymentMethodId: string;
  amount: number;
  referenceNumber?: string;
  voucherIndex?: number;
  file?: File | null;
}

export interface CreateAdvanceRequest {
  amount: number;
  paymentMethodId?: string;
  notes?: string;
  paymentDate?: string;
  referenceNumber?: string;
  paymentSplits?: AdvancePaymentSplitRequest[];
}

export interface CreateRefundRequest {
  amount: number;
  paymentMethodId: string;
  notes?: string;
}

export interface CreateAddBalanceRequest {
  amount: number;
  notes: string;
  reference?: string;
}

@Injectable({ providedIn: 'root' })
export class CustomerBalanceApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/customers`;

  getBalance(customerId: string): Observable<CustomerBalanceResponse> {
    return this.http.get<CustomerBalanceResponse>(`${this.baseUrl}/${customerId}/balance`);
  }

  getTransactions(
    customerId: string,
    page = 0,
    size = 10,
    types: string[] = [],
  ): Observable<PagedResponse<BalanceTransactionResponse>> {
    let params = new HttpParams().set('page', String(page)).set('size', String(size));
    if (types.length > 0) {
      params = params.set('type', types.join(','));
    }

    return this.http.get<PagedResponse<BalanceTransactionResponse>>(
      `${this.baseUrl}/${customerId}/balance/transactions`,
      { params },
    );
  }

  createAdvance(
    customerId: string,
    request: CreateAdvanceRequest,
  ): Observable<CustomerBalanceResponse> {
    const files: File[] = [];
    const paymentSplits = request.paymentSplits?.map((split) => {
      const { file, ...rest } = split;
      let voucherIndex = rest.voucherIndex;
      if (file) {
        voucherIndex = files.length;
        files.push(file);
      }
      return { ...rest, ...(voucherIndex !== undefined ? { voucherIndex } : {}) };
    });
    const body = { ...request, ...(paymentSplits ? { paymentSplits } : {}) };
    if (files.length > 0) {
      const formData = new FormData();
      formData.append('request', new Blob([JSON.stringify(body)], { type: 'application/json' }));
      for (const file of files) formData.append('justificantes[]', file);
      return this.http.post<CustomerBalanceResponse>(
        `${this.baseUrl}/${customerId}/balance/advance`,
        formData,
      );
    }
    return this.http.post<CustomerBalanceResponse>(
      `${this.baseUrl}/${customerId}/balance/advance`,
      body,
    );
  }

  createRefund(
    customerId: string,
    request: CreateRefundRequest,
  ): Observable<CustomerBalanceResponse> {
    return this.http.post<CustomerBalanceResponse>(
      `${this.baseUrl}/${customerId}/balance/refund`,
      request,
    );
  }

  addBalance(
    customerId: string,
    request: CreateAddBalanceRequest,
  ): Observable<CustomerBalanceResponse> {
    return this.http.post<CustomerBalanceResponse>(
      `${this.baseUrl}/${customerId}/balance/add`,
      request,
    );
  }
}
