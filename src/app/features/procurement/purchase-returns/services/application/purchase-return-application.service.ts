import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap, finalize } from 'rxjs';
import {
  PurchaseReturnApiService,
  PurchaseReturnFilters,
} from '@features/procurement/purchase-returns/services/api/purchase-return-api.service';
import {
  PurchaseReturnCancelRequest,
  PurchaseReturnCreate,
  PurchaseReturnDetail,
  PurchaseReturnList,
} from '@features/procurement/purchase-returns/models';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';

@Injectable({ providedIn: 'root' })
export class PurchaseReturnApplicationService {
  private readonly api = inject(PurchaseReturnApiService);

  readonly returns = signal<PurchaseReturnList[]>([]);
  readonly currentReturn = signal<PurchaseReturnDetail | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly totalElements = signal(0);

  loadAll(filters?: PurchaseReturnFilters): Observable<PagedResponse<PurchaseReturnList>> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getAll(filters).pipe(
      tap({
        next: (response) => {
          this.returns.set(response.content);
          this.totalElements.set(response.totalElements);
        },
        error: (error: Error) => this.error.set(error.message),
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  loadById(id: string): Observable<PurchaseReturnDetail> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getById(id).pipe(
      tap({
        next: (purchaseReturn) => this.currentReturn.set(purchaseReturn),
        error: (error: Error) => this.error.set(error.message),
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  create(data: PurchaseReturnCreate): Observable<PurchaseReturnDetail> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.create(data).pipe(
      tap({
        next: (purchaseReturn) => {
          this.returns.update((current) => [this.toList(purchaseReturn), ...current]);
          this.totalElements.update((total) => total + 1);
        },
        error: (error: Error) => this.error.set(error.message),
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  cancel(id: string, request: PurchaseReturnCancelRequest): Observable<void> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.cancel(id, request).pipe(
      tap({
        next: () => {
          this.returns.update((current) =>
            current.map((item) =>
              item.id === id ? { ...item, status: 'CANCELLED' } : item,
            ),
          );
          const current = this.currentReturn();
          if (current?.id === id) {
            this.currentReturn.set({
              ...current,
              status: 'CANCELLED',
              cancelledReason: request.reason,
            });
          }
        },
        error: (error: Error) => this.error.set(error.message),
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  private toList(detail: PurchaseReturnDetail): PurchaseReturnList {
    return {
      id: detail.id,
      returnNumber: detail.returnNumber,
      purchaseId: detail.purchaseId,
      purchaseNumber: detail.purchaseNumber,
      supplierId: detail.supplierId,
      supplierName: detail.supplierName,
      returnType: detail.returnType,
      reason: detail.reason,
      total: detail.total,
      lineCount: detail.lines.length,
      createdAt: detail.createdAt,
      status: detail.status,
    };
  }
}
