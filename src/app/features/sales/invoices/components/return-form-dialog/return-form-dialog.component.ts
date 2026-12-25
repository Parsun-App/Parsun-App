import { LocalizedNumberPipe } from '@core/i18n/localized-format.pipe';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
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
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { MessageService } from 'primeng/api';
import { catchError, forkJoin, map, of } from 'rxjs';
import { ReturnApiService } from '@features/sales/invoices/services/api/return-api.service';
import {
  InvoiceDetails,
  InvoiceLineDetail,
} from '@features/sales/invoices/models/interfaces/invoice-details.interface';
import { ReturnType } from '@features/sales/invoices/models/enums/return-type.enum';
import { ProductApiService } from '@features/catalog/products/services/api/product-api.service';
import { WarehouseApiService } from '@features/inventory/warehouses/services/api/warehouse-api.service';
import { SingleWarehouseResolverService } from '@features/inventory/warehouses/services/application/single-warehouse-resolver.service';
import { SingleWarehouseContext } from '@features/inventory/warehouses/models/interfaces/single-warehouse.interface';
import { ReturnLinesTableComponent } from '@features/sales/invoices/components/return-lines-table/return-lines-table.component';

interface InvoiceLineFormData {
  invoiceLineId: string;
  productId: string;
  productName: string;
  quantity: number;
  warehouseId: string;
  unitPrice: number;
  warehouseAllocations: { warehouseId: string; allocated: number }[];
  baseUnit?: string;
}

import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
import { SubmitButtonComponent } from '@shared/components/ui/submit-button/submit-button.component';
import { DataTableComponent } from '@shared/components/ui/data-table/data-table.component';

@Component({
  selector: 'app-return-form-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DataTableComponent,
    SubmitButtonComponent,
    CancelButtonComponent,
    LocalizedNumberPipe,
    TranslateOptionsPipe,
    TranslatePipe,
    CommonModule,
    FormsModule,
    ButtonModule,
    TextareaModule,
    SelectModule,
    ModalComponent,
    InputTextModule,
    IconFieldModule,
    InputIconModule,
    ReturnLinesTableComponent,
  ],
  templateUrl: './return-form-dialog.component.html',
})
export class ReturnFormDialogComponent implements OnInit {
  private readonly returnApi = inject(ReturnApiService);
  private readonly productApi = inject(ProductApiService);
  private readonly warehouseApi = inject(WarehouseApiService);
  private readonly singleWarehouseResolver = inject(SingleWarehouseResolverService);
  private readonly messageService = inject(MessageService);

  readonly visible = input<boolean>(false);
  readonly invoice = input.required<InvoiceDetails>();

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  readonly ReturnType = ReturnType;

  readonly isSubmitting = signal(false);
  readonly returnLines = signal<InvoiceLineFormData[]>([]);
  readonly warehouses = signal<{ id: string; name: string }[]>([]);
  readonly singleWarehouse = signal<SingleWarehouseContext | null>(null);
  private readonly productUnits = signal<Record<string, string>>({});

  readonly selectedReturnType = signal<ReturnType>(ReturnType.MANUAL);
  readonly reason = signal('');
  readonly autoWarehouseId = signal('');
  private prevVisible = false;

  readonly warehouseOptions = computed(() =>
    this.warehouses().map((w) => ({ label: w.name, value: w.id })),
  );

  readonly totalAmount = computed(() =>
    this.returnLines().reduce((sum, l) => sum + l.quantity * l.unitPrice, 0),
  );

  readonly returnTypeOptions = [
    { label: 'Manual', value: ReturnType.MANUAL },
    { label: 'Automática', value: ReturnType.AUTOMATIC },
  ];

  readonly canSubmit = computed(() => {
    if (!this.reason().trim()) return false;
    const lines = this.returnLines();
    if (!lines.some((l) => l.quantity > 0) || lines.some((l) => l.quantity < 0)) return false;
    if (this.selectedReturnType() === ReturnType.AUTOMATIC && !this.autoWarehouseId()) return false;
    return true;
  });

  readonly submitTooltip = computed(() => {
    if (this.canSubmit()) return '';
    if (!this.reason().trim()) return 'Ingrese el motivo de la devolución';
    const lines = this.returnLines();
    if (!lines.some((l) => l.quantity > 0)) {
      return 'Seleccione al menos una línea y asigne la cantidad a devolver';
    }
    if (lines.some((l) => l.quantity < 0)) return 'La cantidad a devolver no puede ser negativa';
    if (this.selectedReturnType() === ReturnType.AUTOMATIC && !this.autoWarehouseId()) {
      return 'Seleccione el depósito de destino';
    }
    return 'Complete los campos requeridos';
  });

  ngOnInit(): void {
    this.warehouseApi.getAllSimple().subscribe({
      next: (whs) => this.warehouses.set(whs.map((w) => ({ id: w.id, name: w.name }))),
    });
  }

  onVisibleChange(visible: boolean): void {
    if (visible && !this.prevVisible) {
      this.initLines();
    }
    this.prevVisible = visible;
    if (!visible) {
      this.onCancel();
    }
  }

  private initLines(): void {
    this.resolveSingleWarehouse(this.invoice().customerId);
    this.productUnits.set({});
    this.returnLines.set(
      this.invoice().lines.map((l) => ({
        invoiceLineId: l.id,
        productId: l.productId,
        productName: l.productName,
        quantity: 0,
        warehouseId: '',
        unitPrice: l.unitPrice,
        warehouseAllocations: [],
        baseUnit: l.baseUnit,
      })),
    );
    this.resolveProductUnits();
  }

  private resolveProductUnits(): void {
    const lines = this.invoice().lines;
    const knownUnits = new Map<string, string>();
    for (const line of lines) {
      if (line.baseUnit) knownUnits.set(line.productId, line.baseUnit);
    }

    const missingProductIds = [...new Set(lines.map((line) => line.productId))].filter(
      (id) => !knownUnits.has(id),
    );
    if (missingProductIds.length === 0) {
      this.productUnits.set(this.unitsRecord(knownUnits));
      return;
    }

    forkJoin(
      missingProductIds.map((id) =>
        this.productApi.getById(id).pipe(
          map((product) => ({ id, baseUnit: product.baseUnit })),
          catchError(() => of(null)),
        ),
      ),
    ).subscribe((products) => {
      for (const product of products) {
        if (product?.baseUnit) knownUnits.set(product.id, product.baseUnit);
      }
      this.productUnits.set(this.unitsRecord(knownUnits));
      this.applyResolvedUnits(knownUnits);
    });
  }

  private unitsRecord(units: Map<string, string>): Record<string, string> {
    return Object.fromEntries(units);
  }

  private applyResolvedUnits(units: Map<string, string>): void {
    this.returnLines.update((lines) =>
      lines.map((line) =>
        line.baseUnit ? line : { ...line, baseUnit: units.get(line.productId) },
      ),
    );
  }

  private baseUnitFor(line: InvoiceLineDetail): string | undefined {
    return line.baseUnit ?? this.productUnits()[line.productId];
  }

  onLinesChange(lines: InvoiceLineFormData[]): void {
    this.returnLines.set(lines);
  }

  onAutoWarehouseSelected(warehouseId: string): void {
    this.autoWarehouseId.set(warehouseId);
    if (!warehouseId) {
      this.returnLines.set([]);
      return;
    }

    const inv = this.invoice();
    this.returnLines.set(
      inv.lines
        .filter((l) => l.quantity - l.returnedQuantity > 0)
        .map((l) => {
          const remaining = l.quantity - l.returnedQuantity;
          return {
            invoiceLineId: l.id,
            productId: l.productId,
            productName: l.productName,
            quantity: remaining,
            warehouseId,
            unitPrice: l.unitPrice,
            warehouseAllocations: [{ warehouseId, allocated: remaining }],
            baseUnit: this.baseUnitFor(l),
          };
        }),
    );
  }

  submit(): void {
    if (!this.canSubmit()) return;

    this.isSubmitting.set(true);

    this.returnApi
      .create(this.invoice().id, {
        returnType: this.selectedReturnType(),
        reason: this.reason().trim(),
        lines: this.returnLines()
          .filter((l) => l.quantity > 0)
          .map((l) => ({
            invoiceLineId: l.invoiceLineId,
            productId: l.productId,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            subtotal: l.quantity * l.unitPrice,
            allocations: l.warehouseAllocations.map((a) => ({
              warehouseId: a.warehouseId,
              allocated: a.allocated,
            })),
          })),
      })
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Éxito',
            detail: 'Devolución creada exitosamente',
            life: 3000,
          });
          this.confirmed.emit();
        },
        error: () => {
          this.isSubmitting.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Error al crear la devolución. Por favor, intente nuevamente.',
            life: 5000,
          });
        },
      });
  }

  onCancel(): void {
    this.reason.set('');
    this.selectedReturnType.set(ReturnType.MANUAL);
    this.autoWarehouseId.set('');
    this.productUnits.set({});
    this.returnLines.set([]);
    this.cancelled.emit();
  }

  private resolveSingleWarehouse(customerId: string): void {
    this.singleWarehouseResolver.resolveForCustomer(customerId).subscribe({
      next: (warehouse) => this.singleWarehouse.set(warehouse),
      error: () => this.singleWarehouse.set(null),
    });
  }
}
