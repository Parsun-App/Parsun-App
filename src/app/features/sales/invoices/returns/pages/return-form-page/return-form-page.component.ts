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
import { Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { MessageService } from 'primeng/api';
import { FormContainerComponent } from '@core/forms/components/cards/form-container/form-container.component';
import { FormHeaderComponent } from '@core/forms/components/headers/form-header/form-header.component';

import { FormActionsComponent } from '@core/forms/components/headers/form-actions/form-actions.component';
import { ReturnApplicationService } from '@features/sales/invoices/returns/services/application/return-application.service';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import { InvoiceApiService } from '@features/sales/invoices/invoices/services/api/invoice-api.service';
import { WarehouseApiService } from '@features/inventory/warehouses/services/api/warehouse-api.service';
import { SingleWarehouseResolverService } from '@features/inventory/warehouses/services/application/single-warehouse-resolver.service';
import { SingleWarehouseContext } from '@features/inventory/warehouses/models/interfaces/single-warehouse.interface';
import {
  ReturnType,
  RETURN_TYPE_LABELS,
} from '@features/sales/invoices/returns/models/enums/return-type.enum';
import { ReturnCreate } from '@features/sales/invoices/returns/models/interfaces/return.interface';
import { ProductApiService } from '@features/catalog/products/services/api/product-api.service';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { InvoiceList } from '@features/sales/invoices/invoices/models/interfaces/invoice-list.interface';
import {
  InvoiceDetails,
  InvoiceLineDetail,
} from '@features/sales/invoices/invoices/models/interfaces/invoice-details.interface';
import { ReturnLinesTableComponent } from '@features/sales/invoices/returns/components/return-lines-table/return-lines-table.component';

interface ReturnLineFormData {
  invoiceLineId: string;
  productId: string;
  productName: string;
  quantity: number;
  warehouseId: string;
  unitPrice: number;
  warehouseAllocations: { warehouseId: string; allocated: number }[];
  baseUnit?: string;
}

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { PickerTriggerComponent } from '@shared/components/ui/picker-trigger/picker-trigger.component';
@Component({
  selector: 'app-return-form-page',
  standalone: true,
  imports: [
    PickerTriggerComponent,
    PanelCardComponent,
    TranslateOptionsPipe,
    TranslatePipe,
    LocalizedNumberPipe,
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    ButtonModule,
    TextareaModule,
    SelectModule,
    TableModule,
    FormContainerComponent,
    FormHeaderComponent,
    FormActionsComponent,
    ReturnLinesTableComponent,
  ],
  templateUrl: './return-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReturnFormPageComponent implements OnInit {
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly selection = inject(RecordSelectionService);
  readonly ReturnType = ReturnType;

  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ReturnApplicationService);
  private readonly invoiceApi = inject(InvoiceApiService);
  private readonly productApi = inject(ProductApiService);
  private readonly warehouseApi = inject(WarehouseApiService);
  private readonly singleWarehouseResolver = inject(SingleWarehouseResolverService);
  private readonly messageService = inject(MessageService);

  readonly isSubmitting = signal<boolean>(false);

  readonly selectedInvoice = signal<InvoiceDetails | null>(null);
  readonly singleWarehouse = signal<SingleWarehouseContext | null>(null);
  private readonly productUnits = signal<Record<string, string>>({});

  readonly returnType = signal<ReturnType>(ReturnType.MANUAL);
  readonly returnTypeOptions = Object.values(ReturnType).map((t) => ({
    label: RETURN_TYPE_LABELS[t],
    value: t,
  }));

  readonly warehouses = signal<{ id: string; name: string }[]>([]);
  readonly autoWarehouseId = signal<string>('');
  readonly warehouseOptions = computed(() =>
    this.warehouses().map((w) => ({ label: w.name, value: w.id })),
  );

  readonly returnLines = signal<ReturnLineFormData[]>([]);
  readonly totalAmount = computed(() =>
    this.returnLines().reduce((sum, l) => sum + l.quantity * l.unitPrice, 0),
  );
  readonly hasInvalidLines = computed(() => this.returnLines().some((l) => l.quantity < 0));
  readonly hasReturnableLines = computed(() => this.returnLines().some((l) => l.quantity > 0));

  readonly form = this.fb.group({
    invoiceId: ['', [Validators.required]],
    customerId: ['', [Validators.required]],
    returnType: [ReturnType.MANUAL, [Validators.required]],
    reason: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.warehouseApi.getAllSimple().subscribe({
      next: (whs) => this.warehouses.set(whs.map((w) => ({ id: w.id, name: w.name }))),
    });

    this.form.controls.returnType.valueChanges.subscribe((type) => {
      if (type) {
        this.returnType.set(type as ReturnType);
        this.autoWarehouseId.set('');
        if (this.selectedInvoice()) {
          this.resetLines();
        }
      }
    });
  }

  openInvoicePicker(): void {
    this.selection.open('/sales/invoices', {
      title: 'shared.invoice',
      onConfirm: (items) => {
        const invoice = items[0]?.data as InvoiceList | undefined;
        if (invoice) this.onInvoiceSelected(invoice);
      },
    });
  }

  onInvoiceSelected(invoice: InvoiceList): void {
    this.form.patchValue({ invoiceId: invoice.id, customerId: invoice.customerId });
    this.invoiceApi.getById(invoice.id).subscribe({
      next: (inv) => {
        this.selectedInvoice.set(inv);
        this.resolveSingleWarehouse(inv.customerId);
        this.loadProductUnits(inv.lines);
      },
    });
  }

  private loadProductUnits(lines: InvoiceLineDetail[]): void {
    const baseUnits = new Map<string, string>();
    for (const line of lines) {
      if (line.baseUnit) baseUnits.set(line.productId, line.baseUnit);
    }

    const missing = [...new Set(lines.map((line) => line.productId))].filter(
      (id) => !baseUnits.has(id) && !this.productUnits()[id],
    );

    if (missing.length === 0) {
      this.applyUnits(baseUnits);
      return;
    }

    forkJoin(
      missing.map((id) =>
        this.productApi.getById(id).pipe(
          map((product) => ({ id, baseUnit: product.baseUnit })),
          catchError(() => of(null)),
        ),
      ),
    ).subscribe((products) => {
      for (const product of products) {
        if (product?.baseUnit) baseUnits.set(product.id, product.baseUnit);
      }
      this.applyUnits(baseUnits);
    });
  }

  private applyUnits(units: Map<string, string>): void {
    this.productUnits.update((current) => {
      const next = { ...current };
      for (const [id, unit] of units) {
        next[id] = unit;
      }
      return next;
    });
    this.resetLines();
  }

  private baseUnitFor(line: InvoiceLineDetail): string | undefined {
    return line.baseUnit ?? this.productUnits()[line.productId];
  }

  onAutoWarehouseSelected(warehouseId: string): void {
    this.autoWarehouseId.set(warehouseId);
    if (!warehouseId) return;

    const invoice = this.selectedInvoice();
    if (!invoice) return;

    this.returnLines.set(
      invoice.lines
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
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: 'Formulario incompleto',
        detail: 'Revise los campos requeridos antes de continuar.',
        life: 5000,
      });
      return;
    }

    const lines = this.returnLines().filter((line) => line.quantity > 0);
    if (lines.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Debes agregar al menos una línea a la devolución.',
        life: 4000,
      });
      return;
    }

    if (this.returnType() === ReturnType.AUTOMATIC && !this.autoWarehouseId()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Debes seleccionar un almacén para la devolución automática.',
        life: 4000,
      });
      return;
    }

    if (this.hasInvalidLines()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Las cantidades a devolver no pueden ser negativas.',
        life: 5000,
      });
      return;
    }

    this.isSubmitting.set(true);

    const formValue = this.form.value;
    const payload: ReturnCreate = {
      invoiceId: formValue.invoiceId ?? '',
      customerId: formValue.customerId ?? '',
      returnType: formValue.returnType as ReturnType,
      reason: formValue.reason ?? '',
      lines: lines.map((l) => ({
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
    };

    this.service.createReturn(payload).subscribe({
      next: (ret) => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Devolución creada exitosamente',
          life: 3000,
        });
        this.router.navigate(['/sales/returns', ret.id]);
      },
      error: (err: { error?: { message?: string } }) => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail:
            err?.error?.message || 'Error al crear la devolución. Por favor, intente nuevamente.',
          life: 5000,
        });
      },
    });
  }

  cancel(): void {
    this.navigationHistory.back(['/sales/returns']);
  }

  private resolveSingleWarehouse(customerId: string): void {
    this.singleWarehouseResolver.resolveForCustomer(customerId).subscribe({
      next: (warehouse) => this.singleWarehouse.set(warehouse),
      error: () => this.singleWarehouse.set(null),
    });
  }

  private resetLines(): void {
    const invoice = this.selectedInvoice();
    if (!invoice) {
      this.returnLines.set([]);
      return;
    }

    const isAuto = this.returnType() === ReturnType.AUTOMATIC;

    this.returnLines.set(
      invoice.lines
        .filter((l) => !isAuto || l.quantity - l.returnedQuantity > 0)
        .map((l) => {
          const remaining = l.quantity - l.returnedQuantity;
          return {
            invoiceLineId: l.id,
            productId: l.productId,
            productName: l.productName,
            quantity: isAuto ? remaining : 0,
            warehouseId: '',
            unitPrice: l.unitPrice,
            warehouseAllocations: [],
            baseUnit: this.baseUnitFor(l),
          };
        }),
    );
  }
}
