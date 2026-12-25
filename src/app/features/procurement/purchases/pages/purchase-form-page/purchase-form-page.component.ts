import { TranslationService } from '@core/i18n/translation.service';
import { requiredFieldsMessage } from '@core/forms/utils/required-fields';
import { deepEqual } from '@shared/utils/value-comparison';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { LocalizedCurrencyPipe, LocalizedDatePipe } from '@core/i18n/localized-format.pipe';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { NavigationHistoryService } from '@core/navigation/navigation-history.service';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
import { MessageService } from 'primeng/api';
import { FormContainerComponent } from '@core/forms/components/cards/form-container/form-container.component';
import { FormHeaderComponent } from '@core/forms/components/headers/form-header/form-header.component';

import { FormActionsComponent } from '@core/forms/components/headers/form-actions/form-actions.component';
import { PendingTabsService } from '@core/pending-tabs';
import { PENDING_TABS_CONFIG } from '@core/pending-tabs/constants';
import { PurchaseApplicationService } from '@features/procurement/purchases/services/application/purchase-application.service';
import { LinesItemsTableComponent } from '@shared/components/lines-items-table/lines-items-table.component';
import {
  LineItemFormData,
  isPurchaseLineItem,
} from '@shared/components/lines-items-table/lines-items-table.models';
import { WarehouseApiService } from '@features/inventory/warehouses/services/api/warehouse-api.service';
import { SingleWarehouseContext } from '@features/inventory/warehouses/models/interfaces/single-warehouse.interface';
import {
  PurchaseFormData,
  PurchaseLineFormData,
} from '@features/procurement/purchases/models/interfaces/purchase-form-data.interface';
import { SupplierList } from '@features/partners/suppliers/models/interfaces/supplier-list.interface';
import { PayablesApiService } from '@features/finance/treasury/payables/services/api/payables-api.service';
import { SupplierDebtSummary } from '@features/finance/treasury/payables/models/interfaces/supplier-debt-summary.interface';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import { PURCHASE_SUCCESS_MESSAGES } from '@features/procurement/purchases/messages/success-messages';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { PickerTriggerComponent } from '@shared/components/ui/picker-trigger/picker-trigger.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
@Component({
  selector: 'app-purchase-form-page',
  standalone: true,
  imports: [
    DateInputComponent,
    PickerTriggerComponent,
    PanelCardComponent,
    TranslatePipe,
    LocalizedCurrencyPipe,
    LocalizedDatePipe,
    TranslateOptionsPipe,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    SelectModule,
    FormContainerComponent,
    FormHeaderComponent,
    FormActionsComponent,
    LinesItemsTableComponent,
  ],
  templateUrl: './purchase-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PurchaseFormPageComponent implements OnInit, OnDestroy {
  private readonly translations = inject(TranslationService);
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly purchaseService = inject(PurchaseApplicationService);
  private readonly warehouseApi = inject(WarehouseApiService);
  private readonly messageService = inject(MessageService);
  private readonly pendingTabsService = inject(PendingTabsService);
  private readonly payablesApi = inject(PayablesApiService);
  private readonly selection = inject(RecordSelectionService);

  private autoSaveTimer: ReturnType<typeof setTimeout> | null = null;
  private isSubmitted = false;
  private tabId = '';

  readonly isEditMode = signal<boolean>(false);
  readonly purchaseId = signal<string | null>(null);
  readonly purchaseNumber = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);
  readonly selectedSupplier = signal<SupplierList | null>(null);
  readonly selectedSupplierLabel = signal<{ name: string; rif: string } | null>(null);

  readonly selectedSupplierId = computed(() => this.selectedSupplier()?.id ?? null);
  readonly warehouseOptions = signal<{ label: string; value: string }[]>([]);
  readonly warehouseId = signal('');
  readonly selectedWarehouse = computed<SingleWarehouseContext | null>(() => {
    const option = this.warehouseOptions().find((item) => item.value === this.warehouseId());
    return option ? { id: option.value, code: '', name: option.label } : null;
  });
  readonly paymentType = signal<'CASH' | 'CREDIT'>('CASH');
  readonly supplierCredit = signal<SupplierDebtSummary | null>(null);

  readonly paymentTypes = [
    { label: 'procurement.purchases.cash', value: 'CASH' },
    { label: 'procurement.purchases.credit', value: 'CREDIT' },
  ];

  readonly submitTooltip = signal('');

  private readonly FIELD_LABELS: Record<string, string> = {
    supplierId: 'shared.fields.supplier',
    warehouseId: 'shared.fields.warehouse',
  };

  readonly items = signal<PurchaseLineFormData[]>([]);
  private readonly initialItemsSnapshot = signal<unknown>(null);

  readonly hasExternalChanges = computed(() => {
    const baseline = this.initialItemsSnapshot();
    return baseline !== null && !deepEqual(this.itemsSnapshot(this.items()), baseline);
  });

  readonly total = computed(() =>
    this.items().reduce((sum, i) => sum + i.quantity * i.unitCost, 0),
  );

  readonly form = this.fb.group({
    supplierId: ['', [Validators.required]],
    warehouseId: ['', [Validators.required]],
    paymentType: [{ value: 'CASH', disabled: true }, [Validators.required]],
    issueDate: [new Date()],
    dueDate: [new Date()],
    notes: [''],
  });

  readonly supplierHasCredit = computed(() => {
    const credit = this.supplierCredit();
    if (credit) return (credit.creditDays ?? 0) > 0;
    return (this.selectedSupplier()?.creditDays ?? 0) > 0;
  });

  readonly creditWarning = computed(() => {
    if (this.paymentType() !== 'CREDIT') return null;
    const credit = this.supplierCredit();
    const total = this.total();
    if (!credit || total <= 0) return null;
    if (total <= credit.availableCredit) return null;
    const deficit = total - credit.availableCredit;
    return {
      creditLimit: credit.creditLimit,
      availableCredit: credit.availableCredit,
      totalDebt: credit.totalDebt,
      deficit,
    };
  });

  ngOnInit(): void {
    this.form.statusChanges.subscribe(() => this.updateSubmitTooltip());
    this.updateSubmitTooltip();
    this.loadWarehouses();
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEditMode.set(true);
      this.purchaseId.set(id);
      this.tabId = `purchases-edit-${id}`;
      this.loadPurchase(id);
    } else {
      const queryTabId = this.route.snapshot.queryParamMap.get('tabId');
      this.tabId = queryTabId || `purchases-create-${Date.now()}`;
      this.restoreFromPendingTab();
    }
    this.form.controls.warehouseId.valueChanges.subscribe((id) => {
      this.warehouseId.set(id ?? '');
      this.onWarehouseChange();
    });
    this.form.controls.notes.valueChanges.subscribe(() => this.scheduleAutoSave());
    this.form.controls.paymentType.valueChanges.subscribe((value) => {
      this.paymentType.set(value === 'CASH' ? 'CASH' : 'CREDIT');
      this.recalculateDueDate();
    });
    this.form.controls.issueDate.valueChanges.subscribe(() => this.recalculateDueDate());
  }

  ngOnDestroy(): void {
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    if (this.form.dirty && !this.isSubmitted) {
      this.savePendingTab();
    }
  }

  private scheduleAutoSave(): void {
    if (this.isSubmitted) return;
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = setTimeout(() => this.savePendingTab(), PENDING_TABS_CONFIG.DEBOUNCE_TIME);
  }

  private loadWarehouses(): void {
    this.warehouseApi.getOptions(true).subscribe({
      next: (warehouses) => {
        this.warehouseOptions.set(warehouses.map((w) => ({ label: w.name, value: w.id })));
        if (!this.form.controls.warehouseId.value && this.warehouseOptions().length === 1) {
          this.form.controls.warehouseId.setValue(this.warehouseOptions()[0].value);
        }
      },
      error: () => this.warehouseOptions.set([]),
    });
  }

  private onWarehouseChange(): void {
    const warehouse = this.selectedWarehouse();
    if (!warehouse) return;
    this.applyWarehouseToItems(warehouse);
    this.form.markAsDirty();
    this.scheduleAutoSave();
  }

  private applyWarehouseToItems(warehouse: SingleWarehouseContext): void {
    const updated = this.items().map((item) => ({
      ...item,
      warehouseAllocations: [
        {
          warehouseId: warehouse.id,
          warehouseCode: warehouse.code,
          warehouseName: warehouse.name,
          available:
            item.stock?.find((stock) => stock.warehouseId === warehouse.id)?.available ??
            item.warehouseAllocations[0]?.available ??
            0,
          allocated: item.quantity,
        },
      ],
    }));
    this.items.set(updated);
  }

  private savePendingTab(): void {
    const label = this.selectedSupplierLabel();
    const formData: PurchaseFormData = {
      supplierId: this.form.value.supplierId ?? '',
      warehouseId: this.form.value.warehouseId ?? '',
      supplierName: label?.name ?? '',
      supplierRif: label?.rif ?? '',
      notes: this.form.value.notes ?? '',
      items: this.items(),
    };
    const title = this.purchaseNumber()
      ? `Editar Compra ${this.purchaseNumber()}`
      : this.isEditMode()
        ? 'Editar Compra'
        : 'Nueva Compra';
    const route = this.isEditMode()
      ? `/procurement/purchases/${this.purchaseId()}/edit`
      : `/procurement/purchases/new?tabId=${this.tabId}`;

    this.pendingTabsService.save(
      this.tabId,
      title,
      route,
      formData,
      this.isEditMode() ? 'edit' : 'create',
      'purchases',
    );
  }

  private restoreFromPendingTab(): void {
    const tab = this.pendingTabsService.get<PurchaseFormData>(this.tabId);
    if (!tab) return;
    this.form.patchValue({
      supplierId: tab.formData.supplierId,
      warehouseId: tab.formData.warehouseId ?? '',
      notes: tab.formData.notes,
    });
    this.items.set(tab.formData.items);
    this.updateSubmitTooltip();
    if (tab.formData.supplierId) {
      this.selectedSupplier.set({ id: tab.formData.supplierId } as SupplierList);
      this.selectedSupplierLabel.set({
        name: tab.formData.supplierName,
        rif: tab.formData.supplierRif,
      });
    }
  }

  private markAsSubmitted(): void {
    this.isSubmitted = true;
    this.pendingTabsService.remove(this.tabId);
  }

  private updateSubmitTooltip(): void {
    const invalid = Object.entries(this.FIELD_LABELS)
      .filter(([key]) => this.form.get(key)?.invalid)
      .map(([, label]) => label);
    if (this.items().length === 0) invalid.push('shared.fields.product');
    this.submitTooltip.set(requiredFieldsMessage(this.translations, invalid));
  }

  private loadPurchase(id: string): void {
    this.purchaseService.loadById(id).subscribe({
      next: (purchase) => {
        this.purchaseNumber.set(purchase.purchaseNumber ?? null);
        this.form.patchValue({ notes: purchase.notes ?? '' });
        this.selectedSupplierLabel.set({
          name: purchase.supplierName,
          rif: purchase.supplierRif,
        });
        this.form.patchValue({
          supplierId: purchase.supplierId,
          paymentType: purchase.paymentType ?? 'CASH',
          issueDate: purchase.issueDate ? new Date(purchase.issueDate) : new Date(),
          dueDate: purchase.dueDate ? new Date(purchase.dueDate) : new Date(),
        });
        this.paymentType.set(purchase.paymentType ?? 'CASH');
        this.loadSupplierCredit(purchase.supplierId);
        this.selectedSupplier.set({ id: purchase.supplierId } as SupplierList);
        const firstAllocation = purchase.lines
          .flatMap((line) => line.allocations)
          .find((allocation) => !!allocation.warehouseId);
        const warehouseId = firstAllocation?.warehouseId ?? '';
        if (warehouseId) this.form.patchValue({ warehouseId });
        const warehouseName =
          firstAllocation?.warehouseName ??
          this.warehouseOptions().find((option) => option.value === warehouseId)?.label ??
          '';
        const loadedItems: PurchaseLineFormData[] = purchase.lines.map((line) => ({
          productId: line.productId,
          productCode: line.productCode,
          productName: line.productName,
          quantity: line.quantity,
          unitCost: line.unitCost,
          baseUnit: line.baseUnit,
          sellByLot: line.sellByLot,
          lotType: line.lotType ?? null,
          unitsPerLot: line.unitsPerLot ?? null,
          stock: (line.stockItems ?? []).map((s) => ({
            warehouseId: s.warehouseId,
            warehouseName: s.warehouseName,
            warehouseCode: s.warehouseCode,
            quantity: s.quantity,
            reserved: s.reserved,
            available: s.available,
          })),
          warehouseAllocations: warehouseId
            ? [
                {
                  warehouseId,
                  warehouseCode: firstAllocation?.warehouseCode ?? '',
                  warehouseName,
                  available:
                    line.stockItems?.find((stock) => stock.warehouseId === warehouseId)
                      ?.available ?? 0,
                  allocated: line.quantity,
                },
              ]
            : [],
        }));
        this.items.set(loadedItems);
        this.initialItemsSnapshot.set(this.itemsSnapshot(loadedItems));
      },
    });
  }

  openPicker(): void {
    this.selection.open('/partners/suppliers', {
      title: 'shared.supplier',
      onConfirm: (items) => {
        const supplier = items[0]?.data as SupplierList | undefined;
        if (supplier) this.onSupplierSelected(supplier);
      },
    });
  }

  onSupplierSelected(supplier: SupplierList): void {
    this.form.markAsDirty();
    this.selectedSupplier.set(supplier);
    this.selectedSupplierLabel.set({ name: supplier.alias, rif: supplier.legalName });
    this.form.patchValue({ supplierId: supplier.id });
    this.loadSupplierCredit(supplier.id);
    this.syncPaymentTypeAvailability();
    this.recalculateDueDate();
    this.scheduleAutoSave();
  }

  onItemsChange(updated: LineItemFormData[]): void {
    this.form.markAsDirty();
    this.items.set(updated.filter(isPurchaseLineItem));
    this.updateSubmitTooltip();
    this.scheduleAutoSave();
  }

  private itemsSnapshot(items: PurchaseLineFormData[]): unknown {
    return items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      unitCost: item.unitCost,
      warehouseAllocations: item.warehouseAllocations
        .map((allocation) => ({
          warehouseId: allocation.warehouseId,
          allocated: allocation.allocated,
        }))
        .sort((left, right) => left.warehouseId.localeCompare(right.warehouseId)),
    }));
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.items().length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Debes agregar al menos un producto a la compra.',
        life: 4000,
      });
      return;
    }

    this.isSubmitting.set(true);

    const formValue = this.form.getRawValue();

    if (this.isEditMode() && this.purchaseId()) {
      this.purchaseService
        .update(this.purchaseId()!, {
          warehouseId: formValue.warehouseId ?? '',
          notes: formValue.notes ?? null,
          paymentType: this.paymentType(),
          issueDate: this.formatDate(formValue.issueDate),
          dueDate: this.formatDate(formValue.dueDate),
          lines: this.items().map((i) => ({
            productId: i.productId,
            sellByLot: i.sellByLot ?? false,
            quantity: i.quantity,
            unitCost: i.unitCost,
            warehouseAllocations: i.warehouseAllocations
              .filter((a) => a.allocated > 0)
              .map((a) => ({
                warehouseId: a.warehouseId,
                quantity: a.allocated,
              })),
          })),
        })
        .subscribe({
          next: (purchase) => {
            this.isSubmitting.set(false);
            this.markAsSubmitted();
            this.messageService.add(PURCHASE_SUCCESS_MESSAGES.updated);
            this.router.navigate(['/procurement/purchases', purchase.id]);
          },
          error: () => {
            this.isSubmitting.set(false);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Error al actualizar la compra. Por favor, intente nuevamente.',
              life: 5000,
            });
          },
        });
    } else {
      this.purchaseService
        .create({
          supplierId: formValue.supplierId ?? '',
          warehouseId: formValue.warehouseId ?? '',
          paymentType: this.paymentType(),
          issueDate: this.formatDate(formValue.issueDate),
          dueDate: this.formatDate(formValue.dueDate),
          notes: formValue.notes ?? null,
          lines: this.items().map((i) => ({
            productId: i.productId,
            sellByLot: i.sellByLot ?? false,
            quantity: i.quantity,
            unitCost: i.unitCost,
            warehouseAllocations: i.warehouseAllocations
              .filter((a) => a.allocated > 0)
              .map((a) => ({
                warehouseId: a.warehouseId,
                quantity: a.allocated,
              })),
          })),
        })
        .subscribe({
          next: (purchase) => {
            this.isSubmitting.set(false);
            this.markAsSubmitted();
            this.messageService.add(PURCHASE_SUCCESS_MESSAGES.created);
            this.router.navigate(['/procurement/purchases', purchase.id]);
          },
          error: () => {
            this.isSubmitting.set(false);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Error al crear la compra. Por favor, intente nuevamente.',
              life: 5000,
            });
          },
        });
    }
  }

  cancel(): void {
    this.navigationHistory.back(['/procurement/purchases']);
  }

  private loadSupplierCredit(supplierId: string): void {
    this.payablesApi.getSupplierDebt(supplierId).subscribe({
      next: (credit) => {
        this.supplierCredit.set(credit);
        this.syncPaymentTypeAvailability();
        this.recalculateDueDate();
      },
      error: () => this.supplierCredit.set(null),
    });
  }

  private recalculateDueDate(): void {
    if (this.paymentType() !== 'CREDIT') return;
    const creditDays = this.supplierCredit()?.creditDays ?? 0;
    const issueDate = this.form.controls.issueDate.value;
    if (!issueDate) return;
    const due = new Date(issueDate);
    due.setDate(due.getDate() + creditDays);
    this.form.controls.dueDate.setValue(due, { emitEvent: false });
  }

  private formatDate(value: Date | null | undefined): string | undefined {
    if (!value) return undefined;
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private syncPaymentTypeAvailability(): void {
    const control = this.form.controls.paymentType;
    if (!this.supplierHasCredit()) {
      control.setValue('CASH', { emitEvent: false });
      control.disable({ emitEvent: false });
      this.paymentType.set('CASH');
      return;
    }
    const wasDisabled = control.disabled;
    control.enable({ emitEvent: false });
    if (wasDisabled) {
      control.setValue('CREDIT', { emitEvent: false });
      this.paymentType.set('CREDIT');
    }
  }
}
