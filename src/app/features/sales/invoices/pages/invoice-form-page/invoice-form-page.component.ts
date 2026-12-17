import { LanguageService } from '@core/i18n/language.service';
import { TranslationService } from '@core/i18n/translation.service';
import { requiredFieldsMessage } from '@core/forms/utils/required-fields';
import { deepEqual } from '@shared/utils/value-comparison';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import {
  LocalizedCurrencyPipe,
  LocalizedDatePipe,
  LocalizedNumberPipe,
} from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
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
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { FormContainerComponent } from '@core/forms/components/cards/form-container/form-container.component';
import { FormHeaderComponent } from '@core/forms/components/headers/form-header/form-header.component';

import { FormActionsComponent } from '@core/forms/components/headers/form-actions/form-actions.component';
import { PendingTabsService } from '@core/pending-tabs';
import { PENDING_TABS_CONFIG } from '@core/pending-tabs/constants';
import { InvoiceApplicationService } from '@features/sales/invoices/services/application/invoice-application.service';
import { LinesItemsTableComponent } from '@shared/components/lines-items-table/lines-items-table.component';
import {
  LineItemFormData,
  isSalesLineItem,
} from '@shared/components/lines-items-table/lines-items-table.models';
import { LotType } from '@core/units/lot.models';
import { OrderItemFormData } from '@features/sales/orders/models/interfaces/order-form-data.interface';
import { CustomerList } from '@features/partners/customers/models/interfaces/customer-list.interface';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import {
  PaymentType,
  PAYMENT_TYPE_LABELS,
  getPaymentTypeLabel,
} from '@features/sales/invoices/models/enums/payment-type.enum';
import { InvoiceFormData } from '@features/sales/invoices/models/interfaces/invoice-form-data.interface';
import { INVOICE_SUCCESS_MESSAGES } from '@features/sales/invoices/messages/success-messages';
import {
  INVOICE_ERROR_MESSAGES,
  bulkInvoiceErrorDetail,
  invoiceErrorDetail,
} from '@features/sales/invoices/messages/error-messages';
import { ReceivablesApiService } from '@features/finance/treasury/receivables/services/api/receivables-api.service';
import { CreditStatusSummary } from '@features/finance/treasury/receivables/models/interfaces/credit-status.interface';
import { SingleWarehouseResolverService } from '@features/inventory/warehouses/services/application/single-warehouse-resolver.service';
import { SingleWarehouseContext } from '@features/inventory/warehouses/models/interfaces/single-warehouse.interface';
import { catchError, forkJoin, map, Observable, of, switchMap, tap } from 'rxjs';
import {
  LookupItem,
  LookupQuery,
  LookupResult,
} from '@core/layouts/models/lookup-definition.model';
import { OrderApiService } from '@features/sales/orders/services/api/order-api.service';
import { QuoteApiService } from '@features/sales/quotes/services/api/quote-api.service';
import { OrderList } from '@features/sales/orders/models/interfaces/order-list.interface';
import { QuoteList } from '@features/sales/quotes/models/interfaces/quote-list.interface';
import {
  InvoiceSourceSelection,
  orderItemsToForm,
  orderLinesToForm,
  orderLinesToLookupRows,
  orderToLookupItem,
  quoteItemsToForm,
  quoteLinesToForm,
  quoteLinesToLookupRows,
  quoteToLookupItem,
  SOURCE_DOCUMENT_COLUMNS,
  SOURCE_LINE_COLUMNS,
} from '@features/sales/invoices/models/invoice-source-lookup.mapper';
import {
  InvoiceBulkCreate,
  InvoiceCreate,
} from '@features/sales/invoices/models/interfaces/invoice-create.interface';
import { mergeOrderItems } from '@features/sales/orders/utils/merge-order-items';
import {
  findStockIssue,
  isQuoteStockInsufficient,
  quoteSelectionWouldExceedStock,
} from '@features/sales/orders/utils/quote-stock';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { PickerTriggerComponent } from '@shared/components/ui/picker-trigger/picker-trigger.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
import { BulkPaymentTypeDialogComponent } from '@features/sales/invoices/components/bulk-payment-type-dialog/bulk-payment-type-dialog.component';
import { BulkStockIssue, bulkStockIssueFor } from '@shared/utils/bulk-stock';
import {
  NoteFormDialogComponent,
  type NoteFormValue,
} from '@shared/ui/note-form-dialog/note-form-dialog.component';
import { CreditNoteApiService } from '@features/sales/invoices/services/api/credit-note-api.service';
import { DebitNoteApiService } from '@features/sales/invoices/services/api/debit-note-api.service';
@Component({
  selector: 'app-invoice-form-page',
  standalone: true,
  imports: [
    NoteFormDialogComponent,
    BulkPaymentTypeDialogComponent,
    DateInputComponent,
    PickerTriggerComponent,
    PanelCardComponent,
    TranslateOptionsPipe,
    TranslatePipe,
    LocalizedDatePipe,
    LocalizedCurrencyPipe,
    LocalizedNumberPipe,
    ReactiveFormsModule,
    ConfirmDialogModule,
    ButtonModule,
    TextareaModule,
    SelectModule,
    InputTextModule,
    FormContainerComponent,
    FormHeaderComponent,
    FormActionsComponent,
    LinesItemsTableComponent,
  ],
  templateUrl: './invoice-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoiceFormPageComponent implements OnInit, OnDestroy {
  readonly locale = inject(LanguageService).locale;

  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly invoiceService = inject(InvoiceApplicationService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly pendingTabsService = inject(PendingTabsService);
  private readonly receivablesApi = inject(ReceivablesApiService);
  private readonly singleWarehouseResolver = inject(SingleWarehouseResolverService);
  private readonly translations = inject(TranslationService);
  private readonly selection = inject(RecordSelectionService);
  private readonly orderApi = inject(OrderApiService);
  private readonly quoteApi = inject(QuoteApiService);
  private readonly creditNoteApi = inject(CreditNoteApiService);
  private readonly debitNoteApi = inject(DebitNoteApiService);
  private readonly orderFormItemsCache = new Map<string, OrderItemFormData[]>();
  private readonly quoteFormItemsCache = new Map<string, OrderItemFormData[]>();

  private autoSaveTimer: ReturnType<typeof setTimeout> | null = null;
  private isSubmitted = false;
  private tabId = '';
  readonly isEditMode = signal<boolean>(false);
  readonly invoiceId = signal<string | null>(null);
  readonly invoiceNumber = signal<string | null>(null);
  readonly isSubmitting = signal<boolean>(false);
  readonly selectedCustomer = signal<CustomerList | null>(null);
  readonly selectedCustomerLabel = signal<{ alias: string; legalName: string } | null>(null);
  readonly bulkMode = signal(false);
  readonly bulkCreationStarted = signal(false);
  readonly pendingNotes = signal<NoteFormValue[]>([]);
  readonly noteDialogVisible = signal(false);
  readonly bulkPaymentType = signal<PaymentType | null>(null);
  readonly bulkPaymentTypeDialogVisible = signal(false);
  readonly selectedCustomers = signal<CustomerList[]>([]);
  readonly sourceOrderIds = signal<string[]>([]);
  readonly sourceQuoteIds = signal<string[]>([]);
  readonly selectedCustomerId = computed(() => this.selectedCustomer()?.id ?? null);
  readonly selectedCustomerIds = computed(() =>
    this.selectedCustomers().map((customer) => customer.id),
  );
  readonly singleWarehouse = signal<SingleWarehouseContext | null>(null);
  readonly submitTooltip = signal('');

  readonly creditStatus = signal<CreditStatusSummary | null>(null);
  readonly creditStatusByCustomer = signal<Record<string, CreditStatusSummary>>({});
  readonly customerCreditDays = signal<number | null>(null);
  readonly creditDaysByCustomer = signal<Record<string, number>>({});
  readonly dueDate = signal<Date | null>(null);
  readonly dueDatesByCustomer = signal<Record<string, Date>>({});
  readonly isCreditPayment = signal(false);

  readonly creditInfo = computed(() => {
    const s = this.creditStatus();
    if (!s) return null;
    return {
      creditLimit: s.creditLimit,
      customerBalance: s.customerBalance,
      availableCredit: s.availableCredit,
    };
  });

  readonly creditWarningMessage = computed(() => {
    const status = this.creditStatus();
    const total = this.total();
    if (!status || !this.isCreditPayment() || total <= 0) return null;
    if (status.availableCredit >= total) return null;
    return this.buildCreditWarning(status, total);
  });

  creditWarningForCustomer(customerId: string) {
    const total = this.total();
    if (!this.isCreditPayment() || total <= 0) return null;
    const status = this.creditStatusByCustomer()[customerId];
    if (!status || status.availableCredit >= total) {
      return null;
    }
    return this.buildCreditWarning(status, total);
  }

  creditInfoForCustomer(customerId: string) {
    const status = this.creditStatusByCustomer()[customerId];
    if (!status) return null;
    return {
      creditLimit: status.creditLimit,
      customerBalance: status.customerBalance,
      availableCredit: status.availableCredit,
    };
  }

  private buildCreditWarning(status: CreditStatusSummary, total: number) {
    return {
      hasOverdue: status.hasOverdue,
      canCreateCreditInvoice: status.canCreateCreditInvoice,
      creditLimit: status.creditLimit,
      availableCredit: status.availableCredit,
      invoiceTotal: total,
      message: this.buildCreditWarningMessage(status, total),
    };
  }

  private buildCreditWarningMessage(status: CreditStatusSummary, total: number): string {
    if (total <= status.availableCredit) return '';
    const deficit = total - status.availableCredit;
    return this.translations.t('finance.billing.invoices.theTotalExceedsTheAvailableCreditBy', {
      deficit: deficit.toLocaleString(),
    });
  }

  private readonly FIELD_LABELS: Record<string, string> = {
    customerId: 'shared.fields.customer',
    paymentType: 'shared.fields.paymentType',
  };

  readonly paymentTypeOptions = computed(() =>
    Object.values(PaymentType).map((pt) => ({
      label: PAYMENT_TYPE_LABELS[pt],
      value: pt,
    })),
  );

  readonly hasCreditEnabled = computed(() => {
    if (this.bulkMode()) {
      return this.bulkPaymentType() === PaymentType.CREDIT;
    }
    const customer = this.selectedCustomer();
    if (customer?.paymentType) return customer.paymentType === 'CREDIT';
    return (this.creditStatus()?.creditLimit ?? 0) > 0;
  });

  readonly items = signal<OrderItemFormData[]>([]);
  private readonly initialItemsSnapshot = signal<unknown>(null);

  readonly hasExternalChanges = computed(() => {
    const baseline = this.initialItemsSnapshot();
    return baseline !== null && !deepEqual(this.itemsSnapshot(this.items()), baseline);
  });

  readonly total = computed(() =>
    this.items().reduce((sum, i) => sum + i.quantity * i.unitPrice, 0),
  );

  readonly bulkPaymentTypeLabel = computed(() => {
    const paymentType = this.bulkPaymentType();
    return paymentType ? getPaymentTypeLabel(paymentType) : '';
  });

  readonly bulkPaymentTypeHint = computed(() =>
    this.bulkPaymentType() === PaymentType.CREDIT
      ? 'finance.billing.invoices.bulkCreditPaymentHint'
      : 'finance.billing.invoices.bulkCashPaymentHint',
  );

  readonly bulkStockIssues = computed<{ item: OrderItemFormData; issue: BulkStockIssue }[]>(() => {
    const customerCount = this.selectedCustomers().length;
    if (!this.bulkMode() || customerCount < 2) return [];

    const issues: { item: OrderItemFormData; issue: BulkStockIssue }[] = [];
    for (const item of this.items()) {
      const issue = bulkStockIssueFor(item, customerCount);
      if (issue) issues.push({ item, issue });
    }
    return issues;
  });

  readonly hasBulkStockShortage = computed(() => this.bulkStockIssues().length > 0);

  readonly hasInvoiceData = computed(
    () =>
      this.items().length > 0 ||
      this.sourceOrderIds().length > 0 ||
      this.sourceQuoteIds().length > 0 ||
      this.selectedCustomer() !== null ||
      this.selectedCustomers().length > 0,
  );

  readonly showBulkPaymentTypeResetWarning = computed(
    () => this.bulkMode() && this.hasInvoiceData(),
  );

  readonly form = this.fb.group({
    customerId: ['', [Validators.required]],
    paymentType: [PaymentType.CASH, [Validators.required]],
    notes: [''],
    issueDate: [new Date(), [Validators.required]],
  });

  ngOnInit(): void {
    this.form.statusChanges.subscribe(() => this.updateSubmitTooltip());
    this.updateSubmitTooltip();
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEditMode.set(true);
      this.invoiceId.set(id);
      this.tabId = `invoices-edit-${id}`;
      this.loadInvoice(id);
    } else {
      const queryTabId = this.route.snapshot.queryParamMap.get('tabId');
      this.tabId = queryTabId || `invoices-create-${Date.now()}`;
      this.restoreFromPendingTab();
    }
    this.form.controls.notes.valueChanges.subscribe(() => this.scheduleAutoSave());
    this.form.controls.issueDate.valueChanges.subscribe(() => {
      this.recalculateDueDate();
      this.recalculateAllCustomerDueDates();
      this.scheduleAutoSave();
    });
    this.form.controls.paymentType.valueChanges.subscribe((paymentType) => {
      this.isCreditPayment.set(paymentType === PaymentType.CREDIT);
      this.recalculateDueDate();
      this.recalculateAllCustomerDueDates();
    });
  }

  ngOnDestroy(): void {
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    if (this.form.dirty && !this.isSubmitted) this.savePendingTab();
  }

  private scheduleAutoSave(): void {
    if (this.isSubmitted) return;
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = setTimeout(() => this.savePendingTab(), PENDING_TABS_CONFIG.DEBOUNCE_TIME);
  }

  private savePendingTab(): void {
    const label = this.selectedCustomerLabel();
    const formData: InvoiceFormData = {
      customerId: this.form.value.customerId ?? '',
      customerAlias: label?.alias ?? '',
      customerLegalName: label?.legalName ?? '',
      paymentType: this.form.value.paymentType ?? PaymentType.CASH,
      creditDays: this.customerCreditDays() ?? 0,
      notes: this.form.value.notes ?? '',
      issueDate: this.toIsoDate(this.form.value.issueDate),
      items: this.items(),
      orderIds: this.sourceOrderIds(),
      quoteIds: this.sourceQuoteIds(),
      pendingNotes: this.pendingNotes(),
    };
    const title = this.invoiceNumber()
      ? `Editar Factura ${this.invoiceNumber()}`
      : this.isEditMode()
        ? 'Editar Factura'
        : 'Nueva Factura';
    const route = this.isEditMode()
      ? `/facturas/${this.invoiceId()}/edit`
      : `/facturas/new?tabId=${this.tabId}`;
    this.pendingTabsService.save(
      this.tabId,
      title,
      route,
      formData,
      this.isEditMode() ? 'edit' : 'create',
      'invoices',
    );
  }

  private restoreFromPendingTab(): void {
    const tab = this.pendingTabsService.get<InvoiceFormData>(this.tabId);
    if (!tab) return;
    this.form.patchValue({
      customerId: tab.formData.customerId,
      notes: tab.formData.notes,
      paymentType: tab.formData.paymentType ?? PaymentType.CASH,
      issueDate: tab.formData.issueDate ? this.fromIsoDate(tab.formData.issueDate) : new Date(),
    });
    this.items.set(tab.formData.items);
    this.updateSubmitTooltip();
    this.sourceOrderIds.set(tab.formData.orderIds ?? []);
    this.sourceQuoteIds.set(tab.formData.quoteIds ?? []);
    this.pendingNotes.set(tab.formData.pendingNotes ?? []);
    this.isCreditPayment.set((tab.formData.paymentType ?? PaymentType.CASH) === PaymentType.CREDIT);
    if (tab.formData.customerId) {
      this.selectedCustomer.set({ id: tab.formData.customerId } as CustomerList);
      this.selectedCustomerLabel.set({
        alias: tab.formData.customerAlias,
        legalName: tab.formData.customerLegalName,
      });
      if (tab.formData.creditDays !== undefined) {
        this.customerCreditDays.set(tab.formData.creditDays);
        this.creditDaysByCustomer.update((current) => ({
          ...current,
          [tab.formData.customerId]: tab.formData.creditDays ?? 0,
        }));
        this.setCustomerDueDate(tab.formData.customerId, tab.formData.creditDays);
        this.recalculateDueDate();
      }
      this.loadCreditStatus(tab.formData.customerId);
      this.resolveSingleWarehouse(tab.formData.customerId);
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

  private loadInvoice(id: string): void {
    this.invoiceService.loadById(id).subscribe({
      next: (invoice) => {
        this.invoiceNumber.set(invoice.invoiceNumber ?? null);
        this.form.patchValue({
          notes: invoice.notes ?? '',
          paymentType: invoice.paymentType,
          issueDate: invoice.issueDate ? this.fromIsoDate(invoice.issueDate) : new Date(),
        });
        this.isCreditPayment.set(invoice.paymentType === PaymentType.CREDIT);
        this.selectedCustomerLabel.set({
          alias: invoice.customerName,
          legalName: invoice.customerName,
        });
        this.form.patchValue({ customerId: invoice.customerId });
        this.selectedCustomer.set({ id: invoice.customerId } as CustomerList);
        this.dueDate.set(invoice.dueDate ? this.fromIsoDate(invoice.dueDate) : null);
        this.loadCreditStatus(invoice.customerId);
        this.resolveSingleWarehouse(invoice.customerId);
        const loadedItems: OrderItemFormData[] = invoice.lines.map((item) => ({
          productId: item.productId,
          productCode: item.productCode,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          baseUnit: item.baseUnit,
          sellByLot: item.sellByLot,
          lotType: (item.lotType as LotType | null | undefined) ?? null,
          unitsPerLot: item.unitsPerLot ?? null,
          stock: item.warehouseAllocations.map((a) => ({
            warehouseId: a.warehouseId,
            warehouseCode: a.warehouseCode,
            warehouseName: a.warehouseName,
            quantity: a.quantity,
            reserved: a.reserved,
            available: a.available,
          })),
          warehouseAllocations: item.warehouseAllocations.map((a) => ({
            warehouseId: a.warehouseId,
            warehouseCode: a.warehouseCode,
            warehouseName: a.warehouseName,
            available: a.available,
            allocated: a.allocated,
          })),
        }));
        this.items.set(loadedItems);
        this.initialItemsSnapshot.set(this.itemsSnapshot(loadedItems));
      },
      error: () => {
        this.messageService.add(INVOICE_ERROR_MESSAGES.load);
        this.router.navigate(['/sales/invoices']);
      },
    });
  }

  private loadCreditStatus(customerId: string): void {
    this.receivablesApi.getCreditSummary(customerId).subscribe({
      next: (status) => {
        this.creditStatus.set(status);
        this.creditStatusByCustomer.update((current) => ({ ...current, [customerId]: status }));
      },
      error: () => {
        this.creditStatus.set(null);
        this.creditStatusByCustomer.update((current) => {
          const next = { ...current };
          delete next[customerId];
          return next;
        });
      },
    });
  }

  private loadCreditStatusForBulk(customers: CustomerList[]): void {
    forkJoin(
      customers.map((customer) => this.receivablesApi.getCreditSummary(customer.id)),
    ).subscribe({
      next: (statuses) => {
        const statusByCustomer = statuses.reduce<Record<string, CreditStatusSummary>>(
          (result, status) => {
            result[status.customerId] = status;
            return result;
          },
          {},
        );
        this.creditStatusByCustomer.set(statusByCustomer);
        this.creditStatus.set(statusByCustomer[customers[0].id] ?? null);
      },
      error: () => {
        this.creditStatusByCustomer.set({});
        this.creditStatus.set(null);
      },
    });
  }

  private applyCustomerCreditDays(customerId: string, creditDays: number): void {
    this.customerCreditDays.set(creditDays);
    this.creditDaysByCustomer.update((current) => ({
      ...current,
      [customerId]: creditDays,
    }));
    this.recalculateDueDate();
    this.setCustomerDueDate(customerId, creditDays);
  }

  private applyCustomerPaymentType(paymentType: string | undefined): void {
    if (this.isEditMode() || this.bulkMode()) return;
    const value = this.resolvePaymentType(paymentType);
    if (this.form.controls.paymentType.value !== value) {
      this.form.patchValue({ paymentType: value });
    }
  }

  private resolvePaymentType(paymentType: string | undefined): PaymentType {
    return paymentType === 'CREDIT' ? PaymentType.CREDIT : PaymentType.CASH;
  }

  private applyBulkCreditDays(customers: CustomerList[]): void {
    const creditDaysByCustomer = customers.reduce<Record<string, number>>((result, customer) => {
      result[customer.id] = customer.creditDays ?? 0;
      return result;
    }, {});
    this.creditDaysByCustomer.set(creditDaysByCustomer);
    this.recalculateAllCustomerDueDates();
  }

  private setCustomerDueDate(customerId: string, creditDays: number): void {
    this.dueDatesByCustomer.update((current) => ({
      ...current,
      [customerId]: this.calculateDueDate(creditDays),
    }));
  }

  private removeCustomerDueDate(customerId: string): void {
    this.dueDatesByCustomer.update((current) => {
      const next = { ...current };
      delete next[customerId];
      return next;
    });
  }

  private recalculateAllCustomerDueDates(): void {
    const creditDaysByCustomer = this.creditDaysByCustomer();
    this.dueDatesByCustomer.update(() =>
      Object.entries(creditDaysByCustomer).reduce<Record<string, Date>>(
        (result, [customerId, creditDays]) => {
          result[customerId] = this.calculateDueDate(creditDays);
          return result;
        },
        {},
      ),
    );
  }

  private calculateDueDate(creditDays: number): Date {
    const issueDate = this.form.controls.issueDate.value;
    const dueDate = issueDate instanceof Date ? new Date(issueDate) : new Date();
    dueDate.setDate(dueDate.getDate() + creditDays);
    return dueDate;
  }

  dueDateForCustomer(customerId: string): Date | null {
    return this.dueDatesByCustomer()[customerId] ?? null;
  }

  private recalculateDueDate(): void {
    const issueDate = this.form.controls.issueDate.value;
    const creditDays = this.customerCreditDays();
    if (!(issueDate instanceof Date) || Number.isNaN(issueDate.getTime()) || creditDays === null) {
      this.dueDate.set(null);
      return;
    }

    const dueDate = new Date(issueDate);
    dueDate.setDate(dueDate.getDate() + creditDays);
    this.dueDate.set(dueDate);
  }

  openPicker(): void {
    if (this.bulkMode() && !this.bulkPaymentType()) {
      this.openBulkPaymentTypeDialog();
      return;
    }
    if (this.hasInvoiceData() && (this.selectedCustomer() || this.selectedCustomers().length > 0)) {
      this.confirmSelectionChange();
      return;
    }
    this.openCustomerSelection(this.bulkMode());
  }

  private confirmSelectionChange(): void {
    this.confirmationService.confirm({
      header: 'finance.billing.invoices.changeSelectionResetTitle',
      message: 'finance.billing.invoices.changeSelectionResetMessage',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'finance.billing.invoices.changeSelectionResetAccept',
      rejectLabel: 'finance.billing.invoices.changeSelectionResetReject',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.openCustomerSelection(this.bulkMode()),
    });
  }

  toggleBulkMode(): void {
    if (this.isEditMode()) return;
    if (this.bulkMode()) {
      this.resetInvoiceForCustomerChange(true, 'mode');
      this.bulkPaymentType.set(null);
      this.bulkMode.set(false);
      return;
    }
    this.openBulkPaymentTypeDialog();
  }

  openBulkPaymentTypeDialog(): void {
    if (this.isEditMode()) return;
    this.bulkPaymentTypeDialogVisible.set(true);
  }

  onBulkPaymentTypeSelected(paymentType: PaymentType): void {
    const enteringBulk = !this.bulkMode();
    const changedType = this.bulkPaymentType() !== null && this.bulkPaymentType() !== paymentType;
    if (enteringBulk || changedType) {
      this.resetInvoiceForCustomerChange(true, enteringBulk ? 'mode' : 'paymentType');
    }
    this.bulkPaymentType.set(paymentType);
    this.bulkMode.set(true);
    this.form.patchValue({ paymentType });
    this.isCreditPayment.set(paymentType === PaymentType.CREDIT);
    this.bulkPaymentTypeDialogVisible.set(false);
    this.openCustomerSelection(true);
  }

  private openCustomerSelection(multiple: boolean): void {
    const paymentType = this.bulkPaymentType();
    const filters =
      multiple && paymentType === PaymentType.CREDIT ? { paymentType: 'CREDIT' } : undefined;
    this.selection.open('/partners/customers', {
      title: 'shared.customer',
      multiple,
      filters,
      selectedIds: multiple ? this.selectedCustomers().map((customer) => customer.id) : [],
      onConfirm: (items) => {
        const customers = items
          .map((item) => item.data)
          .filter((customer): customer is CustomerList => !!customer);
        if (multiple) this.onCustomersSelected(customers);
        else if (customers[0]) this.onCustomerSelected(customers[0]);
      },
    });
  }

  openOrdersPicker(): void {
    if (!this.selectedCustomerId() || this.bulkMode() || this.isEditMode()) return;
    this.selection.open('/sales/orders', {
      title: 'finance.billing.invoices.loadOrders',
      multiple: true,
      selectedIds: this.sourceOrderIds(),
      confirmLabel: 'finance.billing.invoices.loadSelected',
      selectedLabel: 'finance.billing.invoices.selectedDocuments',
      loader: (query) => this.loadOrderSources(query),
      columns: SOURCE_DOCUMENT_COLUMNS,
      detailColumns: SOURCE_LINE_COLUMNS,
      filterDefinitions: () => [
        { key: 'dateFrom', label: 'shared.dateFrom', kind: 'date', defaultValue: '' },
        { key: 'dateTo', label: 'shared.dateTo', kind: 'date', defaultValue: '' },
      ],
      onConfirm: (items) => this.onOrdersConfirmed(items),
    });
  }

  openQuotesPicker(): void {
    if (!this.selectedCustomerId() || this.bulkMode() || this.isEditMode()) return;
    this.selection.open('/sales/quotes', {
      title: 'finance.billing.invoices.loadQuotes',
      multiple: true,
      selectedIds: this.sourceQuoteIds(),
      confirmLabel: 'finance.billing.invoices.loadSelected',
      selectedLabel: 'finance.billing.invoices.selectedDocuments',
      loader: (query) => this.loadQuoteSources(query),
      columns: SOURCE_DOCUMENT_COLUMNS,
      detailColumns: SOURCE_LINE_COLUMNS,
      filterDefinitions: () => [
        { key: 'dateFrom', label: 'shared.dateFrom', kind: 'date', defaultValue: '' },
        { key: 'dateTo', label: 'shared.dateTo', kind: 'date', defaultValue: '' },
      ],
      isItemDisabled: (item, selected) => this.quoteWouldExceedStock(item, selected),
      onConfirm: (items) => this.onQuotesConfirmed(items),
    });
  }

  private loadOrderSources(query: LookupQuery): Observable<LookupResult> {
    const customerId = this.selectedCustomerId();
    if (!customerId) return of({ items: [], total: 0 });
    return this.orderApi
      .getAll({
        customerId,
        statuses: ['CONFIRMED'],
        dateFrom: this.textFilter(query.filters['dateFrom']),
        dateTo: this.textFilter(query.filters['dateTo']),
        search: query.search || undefined,
        includeLines: true,
        page: query.page,
        size: query.size,
        orderBy: 'createdAt',
        orderDir: 'desc',
      })
      .pipe(
        map((response) => ({
          items: response.content.map((order) =>
            orderToLookupItem(order, () => this.loadOrderDetailRows(order.id)),
          ),
          total: response.totalElements,
        })),
      );
  }

  private loadQuoteSources(query: LookupQuery): Observable<LookupResult> {
    const customerId = this.selectedCustomerId();
    if (!customerId) return of({ items: [], total: 0 });
    return this.quoteApi
      .getAll({
        customerId,
        statuses: ['DRAFT'],
        dateFrom: this.textFilter(query.filters['dateFrom']),
        dateTo: this.textFilter(query.filters['dateTo']),
        search: query.search || undefined,
        includeLines: true,
        page: query.page,
        size: query.size,
        orderBy: 'createdAt',
        orderDir: 'desc',
      })
      .pipe(
        switchMap((response) => {
          if (response.content.length === 0) {
            return of({ items: [], total: response.totalElements });
          }
          return forkJoin(response.content.map((quote) => this.ensureQuoteLines(quote))).pipe(
            map((quotes) => ({
              items: quotes.map((quote) => ({
                ...quoteToLookupItem(quote, () => this.loadQuoteDetailRows(quote.id)),
                disabled: isQuoteStockInsufficient(quote),
              })),
              total: response.totalElements,
            })),
          );
        }),
      );
  }

  private ensureQuoteLines(quote: QuoteList): Observable<QuoteList> {
    if (quote.lines?.length) return of(quote);
    return this.quoteApi.getLines(quote.id).pipe(
      catchError(() => this.quoteApi.getById(quote.id).pipe(map((detail) => detail.lines))),
      map((lines) => ({ ...quote, lines })),
      tap((quoteWithLines) =>
        this.quoteFormItemsCache.set(
          quoteWithLines.id,
          quoteLinesToForm(quoteWithLines.lines ?? []),
        ),
      ),
    );
  }

  private quoteWouldExceedStock(candidate: LookupItem, selected: readonly LookupItem[]): boolean {
    const selectedQuotes = selected
      .map((item) => item.data)
      .filter((quote): quote is QuoteList => !!quote);
    const candidateQuote = candidate.data as QuoteList | undefined;
    if (!candidateQuote) return false;
    return quoteSelectionWouldExceedStock(this.items(), candidateQuote, selectedQuotes);
  }

  private textFilter(value: string | readonly string[] | undefined): string | undefined {
    return typeof value === 'string' && value ? value : undefined;
  }

  private loadOrderFormItems(orderId: string): Observable<OrderItemFormData[]> {
    const cached = this.orderFormItemsCache.get(orderId);
    if (cached) return of(cached);
    return this.orderApi.getLines(orderId).pipe(
      catchError(() => this.orderApi.getById(orderId).pipe(map((detail) => detail.items))),
      map((lines) => orderLinesToForm(lines)),
      tap((items) => this.orderFormItemsCache.set(orderId, items)),
    );
  }

  private loadQuoteFormItems(quoteId: string): Observable<OrderItemFormData[]> {
    const cached = this.quoteFormItemsCache.get(quoteId);
    if (cached) return of(cached);
    return this.quoteApi.getLines(quoteId).pipe(
      catchError(() => this.quoteApi.getById(quoteId).pipe(map((detail) => detail.lines))),
      map((lines) => quoteLinesToForm(lines)),
      tap((items) => this.quoteFormItemsCache.set(quoteId, items)),
    );
  }

  private loadOrderDetailRows(
    orderId: string,
  ): Observable<readonly Readonly<Record<string, string | number>>[]> {
    return this.orderApi.getLines(orderId).pipe(
      catchError(() => this.orderApi.getById(orderId).pipe(map((detail) => detail.items))),
      tap((lines) => this.orderFormItemsCache.set(orderId, orderLinesToForm(lines))),
      map((lines) => orderLinesToLookupRows(lines)),
    );
  }

  private loadQuoteDetailRows(
    quoteId: string,
  ): Observable<readonly Readonly<Record<string, string | number>>[]> {
    return this.quoteApi.getLines(quoteId).pipe(
      catchError(() => this.quoteApi.getById(quoteId).pipe(map((detail) => detail.lines))),
      tap((lines) => this.quoteFormItemsCache.set(quoteId, quoteLinesToForm(lines))),
      map((lines) => quoteLinesToLookupRows(lines)),
    );
  }

  private onOrdersConfirmed(items: readonly LookupItem[]): void {
    const orders = items.map((item) => item.data).filter((order): order is OrderList => !!order);
    const newOrders = orders.filter(
      (order) => order.status === 'CONFIRMED' && !this.sourceOrderIds().includes(order.id),
    );
    if (newOrders.length === 0) return;

    const orderIds = newOrders.map((order) => order.id);
    const embedded = newOrders.filter((order) => order.lines?.length);
    const missing = newOrders.filter((order) => !order.lines?.length);
    const baseItems = embedded.flatMap(orderItemsToForm);
    if (missing.length === 0) {
      this.onSourcesSelected({ orderIds, quoteIds: [], items: baseItems });
      return;
    }

    forkJoin(missing.map((order) => this.loadOrderFormItems(order.id))).subscribe({
      next: (items) => {
        this.onSourcesSelected({
          orderIds,
          quoteIds: [],
          items: [...baseItems, ...items.flat()],
        });
      },
      error: () => this.onSourcesSelected({ orderIds, quoteIds: [], items: baseItems }),
    });
  }

  private onQuotesConfirmed(items: readonly LookupItem[]): void {
    const quotes = items.map((item) => item.data).filter((quote): quote is QuoteList => !!quote);
    const newQuotes = quotes.filter((quote) => !this.sourceQuoteIds().includes(quote.id));
    if (newQuotes.length === 0) return;

    const quoteIds = newQuotes.map((quote) => quote.id);
    const embedded = newQuotes.filter((quote) => quote.lines?.length);
    const missing = newQuotes.filter((quote) => !quote.lines?.length);
    const baseItems = embedded.flatMap(quoteItemsToForm);
    if (missing.length === 0) {
      this.applyQuoteSelection(quoteIds, baseItems);
      return;
    }

    forkJoin(missing.map((quote) => this.loadQuoteFormItems(quote.id))).subscribe({
      next: (items) => this.applyQuoteSelection(quoteIds, [...baseItems, ...items.flat()]),
      error: () => this.applyQuoteSelection(quoteIds, baseItems),
    });
  }

  private applyQuoteSelection(quoteIds: string[], items: OrderItemFormData[]): void {
    const merged = mergeOrderItems(this.items(), items);
    const issue = findStockIssue(merged);
    if (issue) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Stock insuficiente',
        detail: issue,
        life: 6000,
      });
      return;
    }
    this.onSourcesSelected({ orderIds: [], quoteIds, items });
  }

  onCustomerSelected(customer: CustomerList): void {
    this.resetInvoiceForCustomerChange(false);
    this.applyCustomerPaymentType(customer.paymentType);
    this.form.patchValue({ customerId: customer.id });
    this.selectedCustomer.set(customer);
    this.selectedCustomerLabel.set({ alias: customer.alias, legalName: customer.legalName });
    this.applyCustomerCreditDays(customer.id, customer.creditDays ?? 0);
    this.scheduleAutoSave();
    this.loadCreditStatus(customer.id);
    this.resolveSingleWarehouse(customer.id);
  }

  onCustomersSelected(customers: CustomerList[]): void {
    const batchPaymentType = this.bulkPaymentType();
    const eligible =
      batchPaymentType === PaymentType.CREDIT
        ? customers.filter((customer) => customer.paymentType === 'CREDIT')
        : customers;

    if (eligible.length !== customers.length) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Clientes filtrados',
        detail: 'Solo se pueden facturar a crédito los clientes con crédito habilitado.',
        life: 5000,
      });
    }
    if (eligible.length === 0) return;

    this.resetInvoiceForCustomerChange(false);
    const primary = eligible[0];
    if (batchPaymentType) {
      this.form.patchValue({ paymentType: batchPaymentType });
      this.isCreditPayment.set(batchPaymentType === PaymentType.CREDIT);
    } else {
      this.applyCustomerPaymentType(primary.paymentType);
    }
    this.form.patchValue({ customerId: primary.id });
    this.selectedCustomers.set(eligible);
    this.selectedCustomer.set(primary);
    this.selectedCustomerLabel.set({ alias: primary.alias, legalName: primary.legalName });
    this.applyBulkCreditDays(eligible);
    this.scheduleAutoSave();
    this.loadCreditStatusForBulk(eligible);
    this.resolveSingleWarehouseForBulk(eligible);
  }

  private resolveSingleWarehouse(customerId: string): void {
    this.singleWarehouseResolver.resolveForCustomer(customerId).subscribe({
      next: (warehouse) => this.singleWarehouse.set(warehouse),
      error: () => this.singleWarehouse.set(null),
    });
  }

  private resolveSingleWarehouseForBulk(customers: CustomerList[]): void {
    this.singleWarehouseResolver
      .resolveForCustomers(customers.map((customer) => customer.id))
      .subscribe({
        next: (warehouse) => this.singleWarehouse.set(warehouse),
        error: () => this.singleWarehouse.set(null),
      });
  }

  private resetInvoiceForCustomerChange(
    notify = true,
    reason: 'mode' | 'paymentType' | 'selection' = 'mode',
  ): void {
    const hadInvoiceData =
      this.items().length > 0 ||
      this.sourceOrderIds().length > 0 ||
      this.sourceQuoteIds().length > 0 ||
      this.selectedCustomer() !== null ||
      this.selectedCustomers().length > 0;

    this.items.set([]);
    this.pendingNotes.set([]);
    this.updateSubmitTooltip();
    this.orderFormItemsCache.clear();
    this.quoteFormItemsCache.clear();
    this.sourceOrderIds.set([]);
    this.sourceQuoteIds.set([]);
    this.selectedCustomers.set([]);
    this.selectedCustomer.set(null);
    this.selectedCustomerLabel.set(null);
    this.singleWarehouse.set(null);
    this.creditStatus.set(null);
    this.creditStatusByCustomer.set({});
    this.customerCreditDays.set(null);
    this.creditDaysByCustomer.set({});
    this.dueDate.set(null);
    this.dueDatesByCustomer.set({});
    this.isCreditPayment.set(false);
    this.form.reset({
      customerId: '',
      paymentType: PaymentType.CASH,
      notes: '',
      issueDate: this.form.controls.issueDate.value ?? new Date(),
    });

    if (notify && hadInvoiceData) {
      this.messageService.add({
        severity: 'warn',
        summary: 'finance.billing.invoices.invoiceReset',
        detail: this.resetMessageKey(reason),
        life: 5000,
      });
    }
  }

  private resetMessageKey(reason: 'mode' | 'paymentType' | 'selection'): string {
    if (reason === 'paymentType') {
      return 'finance.billing.invoices.changingThePaymentTypeClearedTheCustomerLinesAndLoadedDocuments';
    }
    if (reason === 'selection') {
      return 'finance.billing.invoices.changingTheSelectionClearedTheCustomerLinesAndLoadedDocuments';
    }
    return 'finance.billing.invoices.switchingBetweenAnIndividualInvoiceAndMultipleCustomersClearedTheCustomerLinesAndLoadedDocuments';
  }

  onSourcesSelected(selection: InvoiceSourceSelection): void {
    this.sourceOrderIds.update((ids) => [...new Set([...ids, ...selection.orderIds])]);
    this.sourceQuoteIds.update((ids) => [...new Set([...ids, ...selection.quoteIds])]);
    this.items.update((items) => mergeOrderItems(items, selection.items));
    this.scheduleAutoSave();
  }

  private hasInvalidSourceAllocation(): boolean {
    if (this.sourceOrderIds().length === 0 && this.sourceQuoteIds().length === 0) return false;
    return this.items().some((item) => {
      const allocated = item.warehouseAllocations.reduce(
        (sum, allocation) => sum + allocation.allocated,
        0,
      );
      return Math.abs(allocated - item.quantity) > 0.0001;
    });
  }

  private hasInsufficientBulkStock(): boolean {
    return this.hasBulkStockShortage();
  }

  onItemsChange(updated: LineItemFormData[]): void {
    this.items.set(updated.filter(isSalesLineItem));
    this.form.markAsDirty();
    this.updateSubmitTooltip();
    this.scheduleAutoSave();
  }

  private itemsSnapshot(items: OrderItemFormData[]): unknown {
    return items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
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
      this.messageService.add({
        severity: 'warn',
        summary: 'Formulario incompleto',
        detail: this.submitTooltip() || 'Revise los campos requeridos antes de continuar.',
        life: 5000,
      });
      return;
    }
    if (this.items().length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Debes agregar al menos un producto.',
        life: 4000,
      });
      return;
    }
    if (this.hasInvalidSourceAllocation()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Stock insuficiente',
        detail:
          'Revisa la distribución por almacén: no hay stock suficiente para cubrir todos los productos cargados.',
        life: 5000,
      });
      return;
    }
    if (this.hasInsufficientBulkStock()) {
      const customerCount = this.selectedCustomers().length;
      const firstIssue = this.bulkStockIssues()[0];
      this.messageService.add({
        severity: 'warn',
        summary: 'Stock insuficiente',
        detail: firstIssue
          ? `${firstIssue.item.productName}: se requieren ${firstIssue.issue.required} y hay ${firstIssue.issue.available} disponibles para ${customerCount} facturas.`
          : `La cantidad de cada producto se multiplica por los ${customerCount} clientes. Revisa el stock total y la distribución por almacén antes de crear las facturas.`,
        life: 6000,
      });
      return;
    }
    if (this.items().filter((i) => i.warehouseAllocations.length === 0).length > 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Todos los productos deben tener asignación de almacén.',
        life: 5000,
      });
      return;
    }

    this.isSubmitting.set(true);
    const formValue = this.form.value;
    const baseData: InvoiceCreate = {
      customerId: formValue.customerId ?? '',
      orders: this.sourceOrderIds(),
      quotes: this.sourceQuoteIds(),
      paymentType: formValue.paymentType as PaymentType,
      issueDate: this.toIsoDate(formValue.issueDate),
      notes: formValue.notes ?? '',
      lines: this.items().map((i) => ({
        productId: i.productId,
        sellByLot: i.sellByLot ?? false,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        warehouseAllocations: i.warehouseAllocations
          .filter((a) => a.allocated > 0)
          .map((a) => ({ warehouseId: a.warehouseId, allocated: a.allocated })),
      })),
    };

    if (this.bulkMode() && !this.isEditMode()) {
      const customers = this.selectedCustomers();
      if (customers.length < 2) {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'warn',
          summary: 'Advertencia',
          detail: 'Selecciona al menos dos clientes.',
          life: 4000,
        });
        return;
      }
      const batchPaymentType = this.bulkPaymentType();
      if (!batchPaymentType) {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'warn',
          summary: 'Forma de pago requerida',
          detail: 'Selecciona si el lote es a crédito o de contado.',
          life: 4000,
        });
        return;
      }
      this.bulkCreationStarted.set(true);

      const payload: InvoiceBulkCreate = {
        customerIds: customers.map((customer) => customer.id),
        paymentType: batchPaymentType,
        issueDate: baseData.issueDate,
        notes: baseData.notes,
        lines: baseData.lines,
      };

      this.invoiceService.createBulk(payload).subscribe({
        next: (response) => {
          this.isSubmitting.set(false);
          this.markAsSubmitted();
          this.messageService.add({
            severity: 'success',
            summary: 'Éxito',
            detail: `Se crearon ${response.invoices.length} facturas.`,
            life: 4000,
          });
          const firstInvoice = response.invoices[0];
          this.router.navigate(
            firstInvoice ? ['/sales/invoices', firstInvoice.id] : ['/sales/invoices'],
          );
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          this.messageService.add({
            ...INVOICE_ERROR_MESSAGES.create,
            detail: bulkInvoiceErrorDetail(err, INVOICE_ERROR_MESSAGES.create.detail),
          });
        },
      });
    } else if (this.isEditMode() && this.invoiceId()) {
      this.invoiceService
        .update(this.invoiceId()!, {
          paymentType: baseData.paymentType,
          issueDate: baseData.issueDate,
          notes: baseData.notes ?? null,
          lines: baseData.lines,
        })
        .subscribe({
          next: (inv) => {
            this.isSubmitting.set(false);
            this.markAsSubmitted();
            this.messageService.add(INVOICE_SUCCESS_MESSAGES.updated);
            this.router.navigate(['/sales/invoices', inv.id]);
          },
          error: (err: unknown) => {
            this.isSubmitting.set(false);
            this.messageService.add({
              ...INVOICE_ERROR_MESSAGES.update,
              detail: invoiceErrorDetail(err, INVOICE_ERROR_MESSAGES.update.detail),
            });
          },
        });
    } else {
      this.invoiceService.create(baseData).subscribe({
        next: (inv) => {
          this.registerPendingNotes(inv.id).subscribe(() => {
            this.isSubmitting.set(false);
            this.markAsSubmitted();
            this.messageService.add(INVOICE_SUCCESS_MESSAGES.created);
            this.router.navigate(['/sales/invoices', inv.id]);
          });
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          this.messageService.add({
            ...INVOICE_ERROR_MESSAGES.create,
            detail: invoiceErrorDetail(err, INVOICE_ERROR_MESSAGES.create.detail),
          });
        },
      });
    }
  }

  openNoteDialog(): void {
    if (this.isEditMode() || this.bulkMode()) return;
    this.noteDialogVisible.set(true);
  }

  onPendingNoteAdded(note: NoteFormValue): void {
    this.pendingNotes.update((notes) => [...notes, note]);
    this.noteDialogVisible.set(false);
    this.scheduleAutoSave();
  }

  onNoteDialogDismissed(): void {
    this.noteDialogVisible.set(false);
  }

  removePendingNote(index: number): void {
    this.pendingNotes.update((notes) => notes.filter((_, current) => current !== index));
    this.scheduleAutoSave();
  }

  private registerPendingNotes(invoiceId: string): Observable<void> {
    const notes = this.pendingNotes();
    if (!notes.length) return of(undefined);
    return forkJoin(
      notes.map((note) =>
        note.type === 'CREDIT'
          ? this.creditNoteApi.create(invoiceId, { amount: note.amount, reason: note.reason })
          : this.debitNoteApi.create(invoiceId, { amount: note.amount, reason: note.reason }),
      ),
    ).pipe(
      map(() => undefined),
      catchError(() => {
        this.messageService.add({
          severity: 'warn',
          summary: 'Advertencia',
          detail: 'La factura fue creada, pero no se pudieron registrar todas las notas.',
          life: 6000,
        });
        return of(undefined);
      }),
    );
  }

  cancel(): void {
    this.navigationHistory.back(['/sales/invoices']);
  }

  private toIsoDate(value: Date | string | null | undefined): string {
    if (!value) return new Date().toISOString().slice(0, 10);
    if (typeof value === 'string') return value;
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private fromIsoDate(value: string): Date {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day);
  }
}
