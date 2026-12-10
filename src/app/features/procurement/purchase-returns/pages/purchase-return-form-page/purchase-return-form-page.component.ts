import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { LocalizedNumberPipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { NavigationHistoryService } from '@core/navigation/navigation-history.service';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
import { MessageService } from 'primeng/api';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { FormContainerComponent } from '@core/forms/components/cards/form-container/form-container.component';
import { FormHeaderComponent } from '@core/forms/components/headers/form-header/form-header.component';
import { FormActionsComponent } from '@core/forms/components/headers/form-actions/form-actions.component';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import { PurchaseApiService } from '@features/procurement/purchases/services/api/purchase-api.service';
import { PurchaseDetails } from '@features/procurement/purchases/models/interfaces/purchase-details.interface';
import { isPurchaseReturnable } from '@features/procurement/purchases/models/enums/purchase-status.enum';
import { PurchaseReturnApiService } from '@features/procurement/purchase-returns/services/api/purchase-return-api.service';
import { PurchaseReturnApplicationService } from '@features/procurement/purchase-returns/services/application/purchase-return-application.service';
import { ProductApiService } from '@features/catalog/products/services/api/product-api.service';
import {
  PURCHASE_RETURN_TYPE_LABELS,
  PurchaseReturnCreate,
  PurchaseReturnType,
} from '@features/procurement/purchase-returns/models';
import {
  PurchaseReturnLineFormData,
  PurchaseReturnLinesTableComponent,
} from '@features/procurement/purchase-returns/components/purchase-return-lines-table/purchase-return-lines-table.component';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { PickerTriggerComponent } from '@shared/components/ui/picker-trigger/picker-trigger.component';

@Component({
  selector: 'app-purchase-return-form-page',
  standalone: true,
  imports: [
    PickerTriggerComponent,
    PanelCardComponent,
    PurchaseReturnLinesTableComponent,
    TranslateOptionsPipe,
    LocalizedNumberPipe,
    TranslatePipe,
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    ButtonModule,
    TextareaModule,
    SelectModule,
    FormContainerComponent,
    FormHeaderComponent,
    FormActionsComponent,
  ],
  templateUrl: './purchase-return-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PurchaseReturnFormPageComponent implements OnInit {
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly selection = inject(RecordSelectionService);
  private readonly purchaseApi = inject(PurchaseApiService);
  private readonly returnApi = inject(PurchaseReturnApiService);
  private readonly productApi = inject(ProductApiService);
  private readonly service = inject(PurchaseReturnApplicationService);
  private readonly messageService = inject(MessageService);

  readonly isSubmitting = signal(false);
  readonly selectedPurchase = signal<PurchaseDetails | null>(null);
  readonly lines = signal<PurchaseReturnLineFormData[]>([]);
  readonly PurchaseReturnType = PurchaseReturnType;
  readonly returnType = signal<PurchaseReturnType>(PurchaseReturnType.MANUAL);

  readonly returnTypeOptions = Object.values(PurchaseReturnType).map((type) => ({
    label: PURCHASE_RETURN_TYPE_LABELS[type],
    value: type,
  }));

  readonly total = computed(() =>
    this.lines().reduce((sum, line) => sum + line.quantity * line.unitCost, 0),
  );

  readonly hasQuantity = computed(() => this.lines().some((line) => line.quantity > 0));

  readonly form = this.fb.group({
    purchaseId: ['', [Validators.required]],
    returnType: [PurchaseReturnType.MANUAL, [Validators.required]],
    reason: ['', [Validators.required]],
  });

  ngOnInit(): void {
    const purchaseId = this.route.snapshot.queryParamMap.get('purchaseId');
    if (purchaseId) this.loadPurchase(purchaseId);

    this.form.controls.returnType.valueChanges.subscribe((type) => {
      this.returnType.set(type === PurchaseReturnType.AUTOMATIC ? type : PurchaseReturnType.MANUAL);
      this.applyReturnType();
    });
  }

  openPurchasePicker(): void {
    this.selection.open('/procurement/purchases', {
      title: 'procurement.purchases.supplier2',
      filters: {
        status: ['SENT', 'RECEIVING', 'CONFIRMED', 'PAID', 'PARTIALLY_PAID', 'OVERDUE'],
      },
      onConfirm: (items) => {
        const purchase = items[0]?.data as { id: string } | undefined;
        if (purchase) this.loadPurchase(purchase.id);
      },
    });
  }

  loadPurchase(purchaseId: string): void {
    this.purchaseApi.getById(purchaseId).subscribe({
      next: (purchase) => {
        if (!isPurchaseReturnable(purchase.status)) {
          this.selectedPurchase.set(null);
          this.lines.set([]);
          this.form.patchValue({ purchaseId: '' });
          this.messageService.add({
            severity: 'warn',
            summary: 'Advertencia',
            detail: 'Solo se pueden devolver compras enviadas, recibiendo o recibidas.',
            life: 5000,
          });
          return;
        }
        this.selectedPurchase.set(purchase);
        this.form.patchValue({ purchaseId: purchase.id });
        this.loadLines(purchase);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo cargar la compra seleccionada.',
          life: 5000,
        });
      },
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const purchase = this.selectedPurchase();
    if (!purchase) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Debes seleccionar una compra recibida.',
        life: 4000,
      });
      return;
    }

    const selectedLines = this.lines().filter((line) => line.quantity > 0);
    if (selectedLines.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Debes indicar al menos una línea con cantidad mayor a cero.',
        life: 4000,
      });
      return;
    }

    const formValue = this.form.getRawValue();
    const payload: PurchaseReturnCreate = {
      purchaseId: purchase.id,
      returnType:
        formValue.returnType === PurchaseReturnType.AUTOMATIC
          ? PurchaseReturnType.AUTOMATIC
          : PurchaseReturnType.MANUAL,
      reason: formValue.reason ?? '',
      lines: selectedLines.map((line) => ({
        purchaseLineId: line.purchaseLineId,
        productId: line.productId,
        quantity: line.quantity,
        unitCost: line.unitCost,
        subtotal: line.quantity * line.unitCost,
        allocations: line.allocations
          .filter((allocation) => allocation.allocated > 0)
          .map((allocation) => ({
            warehouseId: allocation.warehouseId,
            allocated: allocation.allocated,
          })),
      })),
    };

    this.isSubmitting.set(true);
    this.service.create(payload).subscribe({
      next: (purchaseReturn) => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Devolución de compra creada exitosamente',
          life: 3000,
        });
        this.router.navigate(['/procurement/purchase-returns', purchaseReturn.id]);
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

  cancel(): void {
    this.navigationHistory.back(['/procurement/purchase-returns']);
  }

  private loadLines(purchase: PurchaseDetails): void {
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
      this.lines.set(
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
      this.applyReturnType();
    });
  }

  private applyReturnType(): void {
    if (this.returnType() !== PurchaseReturnType.AUTOMATIC) {
      this.lines.update((current) =>
        current.map((line) => ({ ...line, quantity: 0, allocations: [] })),
      );
      return;
    }
    this.lines.update((current) =>
      current.map((line) => {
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
