import { LocalizedNumberPipe } from '@core/i18n/localized-format.pipe';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
import { MessageService } from 'primeng/api';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
import { SubmitButtonComponent } from '@shared/components/ui/submit-button/submit-button.component';
import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { PurchaseDetails } from '@features/procurement/purchases/models/interfaces/purchase-details.interface';
import { PurchaseReturnApiService } from '@features/procurement/purchase-returns/services/api/purchase-return-api.service';
import { ProductApiService } from '@features/catalog/products/services/api/product-api.service';
import { PurchaseReturnApplicationService } from '@features/procurement/purchase-returns/services/application/purchase-return-application.service';
import {
  PURCHASE_RETURN_TYPE_LABELS,
  PurchaseReturnCreate,
  PurchaseReturnType,
} from '@features/procurement/purchase-returns/models';
import {
  PurchaseReturnLineFormData,
  PurchaseReturnLinesTableComponent,
} from '@features/procurement/purchase-returns/components/purchase-return-lines-table/purchase-return-lines-table.component';

@Component({
  selector: 'app-purchase-return-form-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CancelButtonComponent,
    SubmitButtonComponent,
    LoadingSpinnerComponent,
    PurchaseReturnLinesTableComponent,
    LocalizedNumberPipe,
    TranslateOptionsPipe,
    TranslatePipe,
    CommonModule,
    FormsModule,
    ButtonModule,
    TextareaModule,
    SelectModule,
    ModalComponent,
  ],
  templateUrl: './purchase-return-form-dialog.component.html',
})
export class PurchaseReturnFormDialogComponent {
  private readonly returnApi = inject(PurchaseReturnApiService);
  private readonly productApi = inject(ProductApiService);
  private readonly service = inject(PurchaseReturnApplicationService);
  private readonly messageService = inject(MessageService);

  readonly visible = input<boolean>(false);
  readonly purchase = input.required<PurchaseDetails>();

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  readonly ReturnType = PurchaseReturnType;
  readonly returnTypeOptions = Object.values(PurchaseReturnType).map((type) => ({
    label: PURCHASE_RETURN_TYPE_LABELS[type],
    value: type,
  }));

  readonly isSubmitting = signal(false);
  readonly loadingLines = signal(false);
  readonly selectedReturnType = signal<PurchaseReturnType>(PurchaseReturnType.MANUAL);
  readonly reason = signal('');
  readonly returnLines = signal<PurchaseReturnLineFormData[]>([]);
  private prevVisible = false;

  readonly totalAmount = computed(() =>
    this.returnLines().reduce((sum, line) => sum + line.quantity * line.unitCost, 0),
  );

  readonly canSubmit = computed(
    () =>
      !!this.reason().trim() &&
      !this.loadingLines() &&
      this.returnLines().some((line) => line.quantity > 0),
  );

  onVisibleChange(visible: boolean): void {
    if (visible && !this.prevVisible) this.initLines();
    this.prevVisible = visible;
    if (!visible) this.onCancel();
  }

  onReturnTypeChange(type: PurchaseReturnType): void {
    this.selectedReturnType.set(type);
    if (type === PurchaseReturnType.AUTOMATIC) {
      this.applyAutomaticReturn();
    } else {
      this.resetManualReturn();
    }
  }

  onLinesChange(lines: PurchaseReturnLineFormData[]): void {
    this.returnLines.set(lines);
  }

  private applyAutomaticReturn(): void {
    this.returnLines.update((lines) =>
      lines.map((line) => {
        let remaining = line.pendingQuantity;
        const allocations: {
          warehouseId: string;
          warehouseName: string;
          allocated: number;
        }[] = [];
        for (const warehouse of line.warehouseAllocations) {
          if (remaining <= 0) break;
          const available = Math.max(0, warehouse.receivedQuantity - warehouse.returnedQuantity);
          const allocated = Math.min(available, remaining);
          if (allocated <= 0) continue;
          allocations.push({
            warehouseId: warehouse.warehouseId,
            warehouseName: warehouse.warehouseName,
            allocated,
          });
          remaining -= allocated;
        }
        return { ...line, quantity: line.pendingQuantity - remaining, allocations };
      }),
    );
  }

  private resetManualReturn(): void {
    this.returnLines.update((lines) =>
      lines.map((line) => ({ ...line, quantity: 0, allocations: [] })),
    );
  }

  submit(): void {
    if (!this.canSubmit()) return;

    const selected = this.returnLines().filter((line) => line.quantity > 0);
    const payload: PurchaseReturnCreate = {
      purchaseId: this.purchase().id,
      returnType: this.selectedReturnType(),
      reason: this.reason().trim(),
      lines: selected.map((line) => ({
        purchaseLineId: line.purchaseLineId,
        productId: line.productId,
        quantity: line.quantity,
        unitCost: line.unitCost,
        subtotal: line.quantity * line.unitCost,
        allocations: line.allocations.map((allocation) => ({
          warehouseId: allocation.warehouseId,
          allocated: allocation.allocated,
        })),
      })),
    };

    this.isSubmitting.set(true);
    this.service.create(payload).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Devolución de compra creada exitosamente',
          life: 3000,
        });
        this.confirmed.emit();
      },
      error: (error: { error?: { message?: string } }) => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail:
            error?.error?.message ||
            'Error al crear la devolución de compra. Por favor, intente nuevamente.',
          life: 5000,
        });
      },
    });
  }

  onCancel(): void {
    this.reason.set('');
    this.selectedReturnType.set(PurchaseReturnType.MANUAL);
    this.returnLines.set([]);
    this.cancelled.emit();
  }

  private initLines(): void {
    this.loadingLines.set(true);
    const purchase = this.purchase();
    const returns$ = this.returnApi.getAll({ purchaseId: purchase.id, page: 0, size: 100 }).pipe(
      switchMap((response) =>
        response.content.length
          ? forkJoin(response.content.map((item) => this.returnApi.getById(item.id)))
          : of([]),
      ),
      catchError(() => of([])),
    );

    const productIds = [...new Set(purchase.lines.map((line) => line.productId))];
    const units$ = productIds.length
      ? forkJoin(
          productIds.map((id) =>
            this.productApi.getById(id).pipe(
              map((product) => ({ id, baseUnit: product.baseUnit })),
              catchError(() => of(null)),
            ),
          ),
        )
      : of([]);

    forkJoin({ details: returns$, units: units$ }).subscribe(({ details, units }) => {
      const returned = this.returnedByLine(details);
      const returnedByWarehouse = this.returnedByWarehouse(details);
      const baseUnits = new Map(
        units
          .filter((unit): unit is { id: string; baseUnit: string } => !!unit)
          .map((unit) => [unit.id, unit.baseUnit]),
      );
      this.returnLines.set(
        purchase.lines.map((line) => {
          const returnedQuantity = returned.get(line.id) ?? 0;
          return {
            purchaseLineId: line.id,
            productId: line.productId,
            productName: line.productName,
            productCode: line.productCode,
            purchasedQuantity: line.quantity,
            returnedQuantity,
            pendingQuantity: Math.max(0, line.quantity - returnedQuantity),
            quantity: 0,
            unitCost: line.unitCost,
            baseUnit: line.baseUnit ?? baseUnits.get(line.productId),
            allocations: [],
            warehouseAllocations: line.allocations.map((allocation) => ({
              warehouseId: allocation.warehouseId,
              warehouseName: allocation.warehouseName,
              receivedQuantity: allocation.allocatedQuantity,
              returnedQuantity: returnedByWarehouse.get(line.id)?.get(allocation.warehouseId) ?? 0,
            })),
          };
        }),
      );
      if (this.selectedReturnType() === PurchaseReturnType.AUTOMATIC) {
        this.applyAutomaticReturn();
      }
      this.loadingLines.set(false);
    });
  }

  private returnedByLine(
    details: readonly {
      lines: readonly { purchaseLineId: string; quantity: number }[];
    }[],
  ): Map<string, number> {
    const returned = new Map<string, number>();
    for (const detail of details) {
      for (const line of detail.lines) {
        returned.set(line.purchaseLineId, (returned.get(line.purchaseLineId) ?? 0) + line.quantity);
      }
    }
    return returned;
  }

  private returnedByWarehouse(
    details: readonly PurchaseReturnDetailForAllocations[],
  ): Map<string, Map<string, number>> {
    const result = new Map<string, Map<string, number>>();
    for (const detail of details) {
      for (const line of detail.lines) {
        const warehouses = result.get(line.purchaseLineId) ?? new Map<string, number>();
        for (const allocation of line.allocations) {
          warehouses.set(
            allocation.warehouseId,
            (warehouses.get(allocation.warehouseId) ?? 0) + allocation.allocated,
          );
        }
        result.set(line.purchaseLineId, warehouses);
      }
    }
    return result;
  }
}

interface PurchaseReturnDetailForAllocations {
  lines: readonly {
    purchaseLineId: string;
    allocations: readonly { warehouseId: string; allocated: number }[];
  }[];
}
