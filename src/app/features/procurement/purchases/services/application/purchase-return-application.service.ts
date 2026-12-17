import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap, finalize } from 'rxjs';
import {
  PurchaseReturnApiService,
  PurchaseReturnFilters,
} from '@features/procurement/purchases/services/api/purchase-return-api.service';
import {
  PurchaseReturnCreate,
  PurchaseReturnDetail,
  PurchaseReturnList,
} from '@features/procurement/purchases/models';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';

@Injectable({ providedIn: 'root' })
export class PurchaseReturnApplicationService {
  private readonly api = inject(PurchaseReturnApiService);

  readonly returns = signal<PurchaseReturnList[]>([]);
  readonly currentReturn = signal<PurchaseReturnDetail | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly totalElements = signal(0);

  loadAll(
    purchaseId: string,
    filters?: PurchaseReturnFilters,
  ): Observable<PagedResponse<PurchaseReturnList>> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getAll(purchaseId, filters).pipe(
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

  loadById(purchaseId: string, id: string): Observable<PurchaseReturnDetail> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getById(purchaseId, id).pipe(
      tap({
        next: (purchaseReturn) => this.currentReturn.set(purchaseReturn),
        error: (error: Error) => this.error.set(error.message),
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  create(purchaseId: string, data: PurchaseReturnCreate): Observable<PurchaseReturnDetail> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.create(purchaseId, data).pipe(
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

  delete(purchaseId: string, id: string): Observable<void> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.delete(purchaseId, id).pipe(
      tap({
        next: () => {
          this.returns.update((current) => current.filter((item) => item.id !== id));
          if (this.currentReturn()?.id === id) this.currentReturn.set(null);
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
    };
  }
}
