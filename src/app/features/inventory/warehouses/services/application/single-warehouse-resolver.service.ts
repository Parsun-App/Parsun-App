import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { CustomerApiService } from '@features/partners/customers/services/api/customer-api.service';
import { WarehouseApiService } from '@features/inventory/warehouses/services/api/warehouse-api.service';
import { SingleWarehouseContext } from '@features/inventory/warehouses/models/interfaces/single-warehouse.interface';
import { CustomerWarehouseAccessItem } from '@features/partners/customers/models/interfaces/customer-warehouse-access.interface';

@Injectable({ providedIn: 'root' })
export class SingleWarehouseResolverService {
  private readonly warehouseApi = inject(WarehouseApiService);
  private readonly customerApi = inject(CustomerApiService);

  resolveForCompany(): Observable<SingleWarehouseContext | null> {
    return this.warehouseApi.getOptions(true).pipe(
      catchError(() => of([])),
      map((warehouses) =>
        warehouses.length === 1 ? this.toContext(warehouses[0].id, warehouses[0].name) : null,
      ),
    );
  }

  resolveForCustomer(
    customerId: string | null | undefined,
  ): Observable<SingleWarehouseContext | null> {
    if (!customerId) return of(null);

    return this.customerApi.getWarehouseAccess(customerId).pipe(
      catchError(() => of([])),
      map((assignments) => (assignments.length === 1 ? this.fromAssignment(assignments[0]) : null)),
    );
  }

  resolveForCustomers(
    customerIds: readonly string[] | null | undefined,
  ): Observable<SingleWarehouseContext | null> {
    const uniqueIds = [...new Set((customerIds ?? []).filter((id) => !!id))];
    if (uniqueIds.length === 0) return of(null);
    if (uniqueIds.length === 1) return this.resolveForCustomer(uniqueIds[0]);

    return forkJoin(
      uniqueIds.map((customerId) =>
        this.customerApi.getWarehouseAccess(customerId).pipe(catchError(() => of([]))),
      ),
    ).pipe(
      map((assignmentsByCustomer) => {
        const first = assignmentsByCustomer[0];
        if (first.length !== 1) return null;

        const warehouseId = first[0].warehouseId;
        const allShareWarehouse = assignmentsByCustomer.every(
          (assignments) => assignments.length === 1 && assignments[0].warehouseId === warehouseId,
        );
        return allShareWarehouse ? this.fromAssignment(first[0]) : null;
      }),
    );
  }

  private fromAssignment(assignment: CustomerWarehouseAccessItem): SingleWarehouseContext {
    return this.toContext(assignment.warehouseId, assignment.warehouseName);
  }

  private toContext(id: string, name: string): SingleWarehouseContext {
    return { id, code: '', name };
  }
}
