import {
  AdvancePaymentDialogComponent,
  AdvancePaymentSubmission,
} from '@features/finance/treasury/receivables/components/advance-payment-dialog/advance-payment-dialog.component';
import { ReceivablePermission } from '@features/finance/treasury/receivables/permissions';
import type { ReceivablesSearchParams } from '@features/finance/treasury/receivables/services/api/receivables-api.service';
import { StatusVariant } from '@shared/models/status-variant';
import { invoiceStatusVariant } from '@features/sales/invoices/models/invoice-status.presentation';
import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import { LanguageService } from '@core/i18n/language.service';
import { ViewportService } from '@core/layouts/services/viewport.service';
import { UserPreferencesService } from '@core/preferences/user-preferences.service';
import {
  ReceivableTone,
  receivableAmountClass,
  invoiceStatusTranslationKey,
  isInvoiceOverdue,
} from '@features/finance/treasury/receivables/components/receivables-presentation';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { LocalizedDatePipe, LocalizedCurrencyPipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import {
  CreditNotePermission,
  DebitNotePermission,
  ReturnPermission,
} from '@features/sales/invoices/permissions';
import {
  ListActionButtonsComponent,
  ListAction,
} from '@shared/components/list/list-action-buttons/list-action-buttons.component';
import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  inject,
  signal,
  computed,
  effect,
  untracked,
} from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { PaginatorModule } from 'primeng/paginator';
import { TextBadgeComponent } from '@shared/components/ui/text-badge/text-badge.component';
import { TooltipModule } from 'primeng/tooltip';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';
import { FilterFieldComponent } from '@shared/components/ui/filter-field/filter-field.component';
import { ListFilterComponent } from '@shared/components/list/list-filter/list-filter.component';
import { MultiSelectComponent } from '@shared/components/ui/selection/multi-select/multi-select.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
import { SelectComponent } from '@shared/components/ui/selection/select/select.component';
import { FormsModule } from '@angular/forms';

import { ReceivablesApplicationService } from '@features/finance/treasury/receivables/services/application/receivables-application.service';
import { sameStatusSet } from '@shared/utils/status-filter';
import {
  CustomerInvoiceDebt,
  DEFAULT_DEBT_INVOICE_STATUSES,
} from '@features/finance/treasury/receivables/models/interfaces/customer-invoice-debt.interface';
import { CustomerBalanceApiService } from '@features/partners/customers/services/api/customer-balance-api.service';
import { CustomerPermission } from '@features/partners/customers/permissions';
import {
  AddBalanceDialogComponent,
  AddBalanceSubmission,
} from '@shared/components/ui/add-balance-dialog/add-balance-dialog.component';
import { BalanceTransactionResponse } from '@features/partners/customers/models/interfaces/balance-transaction.interface';
import { MessageService } from 'primeng/api';
import { InvoiceApiService } from '@features/sales/invoices/services/api/invoice-api.service';
import { InvoiceDetails } from '@features/sales/invoices/models/interfaces/invoice-details.interface';
import { PaymentMethodApiService } from '@features/finance/treasury/payment-methods/services/api/payment-method-api.service';
import { catchError, of } from 'rxjs';

type BalanceFilter = 'ALL' | 'CREDITS' | 'USES' | 'MANUAL';

interface BalanceFilterOption {
  label: string;
  value: BalanceFilter;
}

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { listAction } from '@shared/components/list/list-action-builders';
import { PaginatorComponent } from '@shared/components/ui/paginator/paginator.component';
import {
  BalanceMovementDialogComponent,
  BalanceMovementSubmit,
} from '@shared/components/ui/balance-movement-dialog/balance-movement-dialog.component';
import { ReturnFormDialogComponent } from '@features/sales/invoices/components/return-form-dialog/return-form-dialog.component';
import {
  InvoiceStatus,
  INVOICE_STATUS_LABELS,
  canAddInvoiceNote,
  canAddInvoiceReturn,
} from '@features/sales/invoices/models/enums/invoice-status.enum';
import {
  PaymentType,
  PAYMENT_TYPE_LABELS,
} from '@features/sales/invoices/models/enums/payment-type.enum';
import {
  NoteFormDialogComponent,
  NoteInvoice,
} from '@shared/ui/note-form-dialog/note-form-dialog.component';
@Component({
  selector: 'app-customer-debt-dialog',
  standalone: true,
  imports: [
    PaginatorComponent,
    PanelCardComponent,
    TranslateOptionsPipe,
    TranslatePipe,
    LocalizedDatePipe,
    LocalizedCurrencyPipe,
    TextBadgeComponent,
    PermissionDirective,
    ListActionButtonsComponent,
    ModalComponent,
    ButtonModule,
    TableModule,
    PaginatorModule,
    TooltipModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    SearchFieldComponent,
    FilterFieldComponent,
    ListFilterComponent,
    MultiSelectComponent,
    DateInputComponent,
    SelectComponent,
    FormsModule,
    ReactiveFormsModule,
    AdvancePaymentDialogComponent,
    BalanceMovementDialogComponent,
    AddBalanceDialogComponent,
    ReturnFormDialogComponent,
    NoteFormDialogComponent,
  ],
  templateUrl: './customer-debt-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerDebtDialogComponent {
  protected readonly ReceivablePermission = ReceivablePermission;
  protected readonly CustomerPermission = CustomerPermission;

  readonly locale = inject(LanguageService).locale;
  protected readonly viewport = inject(ViewportService);
  private readonly preferences = inject(UserPreferencesService);

  protected service = inject(ReceivablesApplicationService);
  private balanceApi = inject(CustomerBalanceApiService);
  private messageService = inject(MessageService);
  private fb = inject(FormBuilder);
  private invoiceApi = inject(InvoiceApiService);
  private paymentMethodApi = inject(PaymentMethodApiService);
  private readonly authorization = inject(AuthorizationService);

  readonly visible = input.required<boolean>();
  readonly customerId = input.required<string>();

  readonly close = output<void>();
  readonly payInvoice = output<CustomerInvoiceDebt>();
  readonly payDebt = output<void>();
  readonly viewInvoicePaymentHistory = output<CustomerInvoiceDebt>();
  readonly viewInvoicePdf = output<CustomerInvoiceDebt>();

  protected customer = computed(() => this.service.currentCustomer());
  protected invoices = computed(() => this.service.customerInvoices());
  protected loading = computed(() => this.service.loading());

  protected initialLoadComplete = signal(false);
  protected loadingInvoices = signal(false);
  protected selectedStatusFilters = signal<string[]>([...DEFAULT_DEBT_INVOICE_STATUSES]);
  protected invoiceSearch = signal('');
  protected filterPaymentType = signal('');
  protected filterDueStatus = signal('');
  protected selectedReturnStatuses = signal<string[]>([]);
  protected filterDateFrom = signal<Date | null>(null);
  protected filterDateTo = signal<Date | null>(null);
  protected readonly todayDate = new Date().toISOString().slice(0, 10);

  protected invoiceFirst = signal(0);
  protected invoiceRows = signal(10);
  protected invoiceTotalRecords = signal(0);
  protected invoiceSortField = signal('');
  protected invoiceSortOrder = signal(0);

  protected readonly activeTab = signal<'invoices' | 'balance'>('invoices');
  protected readonly balanceTabLoaded = signal(false);

  protected readonly allDebtPendingValidation = computed(() => {
    const customer = this.customer();
    return (
      !!customer &&
      customer.pendingPaymentsAmount > 0 &&
      customer.pendingPaymentsAmount >= customer.totalDebt - 0.01
    );
  });

  protected readonly remainingDebt = computed(() => {
    const customer = this.customer();
    if (!customer) return 0;
    const total = Number(customer.totalDebt ?? 0);
    const pending = Number(customer.pendingPaymentsAmount ?? 0);
    return Math.max(total - pending, 0);
  });

  protected invoiceAvailableBalance(invoice: CustomerInvoiceDebt | null | undefined): number {
    const raw = Number(invoice?.realBalance ?? invoice?.balance ?? 0);
    return Number.isFinite(raw) ? Math.max(raw, 0) : 0;
  }

  protected readonly hasPendingValidation = computed(() => {
    const customer = this.customer();
    return (
      (customer?.pendingPaymentsCount ?? 0) > 0 ||
      (customer?.pendingPaymentsAmount ?? 0) > 0 ||
      this.invoices().some((invoice) => invoice.pendingPayment !== null)
    );
  });

  protected allInvoicesFullyBlocked = computed(
    () =>
      this.invoices().length > 0 && this.invoices().every((inv) => this.isInvoiceFullyBlocked(inv)),
  );

  protected readonly statusOptions = Object.values(InvoiceStatus).map((status) => ({
    label: INVOICE_STATUS_LABELS[status],
    value: status,
  }));

  protected balance = signal<number>(0);
  protected transactions = signal<BalanceTransactionResponse[]>([]);
  protected loadingBalance = signal(false);
  protected loadingTransactions = signal(false);
  protected balanceFirst = signal(0);
  protected balanceRows = signal(10);
  protected balanceTotalRecords = signal(0);
  protected selectedBalanceFilters = signal<BalanceFilter[]>([]);

  protected readonly balanceFilterOptions: BalanceFilterOption[] = [
    { label: 'Créditos', value: 'CREDITS' },
    { label: 'Usados', value: 'USES' },
    { label: 'Saldo agregado', value: 'MANUAL' },
  ];

  protected showAddBalanceDialog = signal(false);
  protected addingBalance = signal(false);
  protected showAdvanceDialog = signal(false);
  protected creatingAdvance = signal(false);
  protected paymentMethods = signal<{ label: string; value: string }[]>([]);
  protected advanceForm: FormGroup = this.fb.group({
    amount: [null, [Validators.required, Validators.min(0.01)]],
    paymentMethodId: [null, Validators.required],
    notes: [''],
  });

  protected showRefundDialog = signal(false);
  protected creatingRefund = signal(false);
  protected refundForm: FormGroup = this.fb.group({
    amount: [null, [Validators.required, Validators.min(0.01)]],
    paymentMethodId: [null, Validators.required],
    notes: [''],
  });

  protected showReturnDialog = signal(false);
  protected showNoteDialog = signal(false);
  protected selectedInvoiceDetails = signal<InvoiceDetails | null>(null);
  protected selectedNoteInvoice = signal<NoteInvoice | null>(null);
  protected loadingReturnInvoice = signal(false);

  constructor() {
    effect(() => {
      const isVisible = this.visible();
      const id = this.customerId();
      if (!isVisible) return;
      untracked(() => {
        if (id) {
          this.initialLoadComplete.set(false);
          this.activeTab.set('invoices');
          this.balanceTabLoaded.set(false);
          this.invoiceFirst.set(0);
          this.balanceFirst.set(0);
          this.transactions.set([]);
          this.balanceTotalRecords.set(0);
          this.selectedBalanceFilters.set([]);
          if (this.service.customerInvoicesCustomerId() !== id) {
            this.service.customerInvoices.set([]);
          }
          this.loadSummary(id);
          this.loadInvoices(id, this.selectedStatusFilters(), true);
        }
      });
    });
  }

  protected onClose(): void {
    this.service.clearCurrentCustomer();
    this.close.emit();
  }

  protected onVisibleChange(isVisible: boolean): void {
    if (!isVisible) {
      this.onClose();
    }
  }

  refreshVisibleDetails(): void {
    const id = this.customerId();
    if (!this.visible() || !id) return;
    this.loadSummary(id);
    this.loadInvoices(id, this.selectedStatusFilters());
    if (this.balanceTabLoaded()) {
      this.loadTransactionsForCurrentFilter();
    }
  }

  protected selectTab(tab: 'invoices' | 'balance'): void {
    this.activeTab.set(tab);
    if (tab === 'balance' && !this.balanceTabLoaded()) {
      this.balanceTabLoaded.set(true);
      this.loadTransactionsForCurrentFilter();
    }
  }

  openBalanceAction(action: 'refund' | 'advance', currentBalance = 0): void {
    this.balance.set(currentBalance);
    this.ensurePaymentMethods();
    if (action === 'refund') this.onCreateRefund();
    else this.onCreateAdvance();
  }

  protected readonly invoiceActionsById = computed(() => {
    const loadingReturns = this.loadingReturnInvoice();
    return new Map(
      this.invoices().map((invoice) => [
        invoice.invoiceId,
        this.buildInvoiceActions(invoice, loadingReturns),
      ]),
    );
  });

  private buildInvoiceActions(invoice: CustomerInvoiceDebt, loadingReturns: boolean): ListAction[] {
    const actions: ListAction[] = [
      listAction('Ver factura', 'READ', 'file-pdf', () => this.onViewInvoicePdf(invoice)),
    ];
    if (this.invoiceAvailableBalance(invoice) > 0.01 && !this.isInvoiceFullyBlocked(invoice)) {
      actions.push(
        listAction('Registrar pago', 'EXECUTE', 'dollar', () => this.onPayInvoice(invoice)),
      );
    }
    if (this.canNoteInvoice(invoice)) {
      actions.push(
        listAction('Nota', 'CREATE', 'file-edit', () => this.onViewInvoiceNotes(invoice), {
          requiredAnyPermissionCodes: [CreditNotePermission.CREATE, DebitNotePermission.CREATE],
        }),
      );
    }
    if (this.canReturnInvoice(invoice)) {
      actions.push(
        listAction('Devolución', 'CREATE', 'undo', () => this.onViewInvoiceReturns(invoice), {
          module: BusinessModule.SALES_INVOICES_RETURNS,
          requiredPermissionCode: ReturnPermission.CREATE,
          disabled: loadingReturns,
        }),
      );
    }
    actions.push(
      listAction('Ver historial de pagos', 'READ', 'history', () =>
        this.onViewInvoicePaymentHistory(invoice),
      ),
    );
    return actions;
  }

  protected onPayInvoice(invoice: CustomerInvoiceDebt): void {
    this.payInvoice.emit(invoice);
  }

  protected onPayDebt(): void {
    this.payDebt.emit();
  }

  protected onViewInvoicePaymentHistory(invoice: CustomerInvoiceDebt): void {
    this.viewInvoicePaymentHistory.emit(invoice);
  }

  protected onViewInvoicePdf(invoice: CustomerInvoiceDebt): void {
    this.viewInvoicePdf.emit(invoice);
  }

  protected onStatusFilterChange(filters: string[] | null): void {
    this.selectedStatusFilters.set(filters ?? []);
  }

  protected applyInvoiceFilters(): void {
    this.invoiceFirst.set(0);
    this.loadInvoicesForCurrentFilter();
  }

  protected readonly paymentTypeOptions = [
    { label: 'Todos los tipos', value: '' },
    ...Object.values(PaymentType).map((type) => ({
      label: PAYMENT_TYPE_LABELS[type],
      value: type,
    })),
  ];

  protected readonly dueStatusOptions = [
    { label: 'Todas las fechas', value: '' },
    { label: 'Vencidas', value: 'OVERDUE' },
    { label: 'Al día', value: 'CURRENT' },
  ];

  protected readonly returnStatusOptions = [
    { label: 'Sin devolución', value: 'NONE' },
    { label: 'Parcialmente Devuelta', value: 'PARTIAL' },
    { label: 'Totalmente Devuelta', value: 'FULL' },
  ];

  protected readonly invoiceActiveFilterCount = computed(
    () =>
      (this.selectedStatusFilters().length > 0 &&
      !sameStatusSet(this.selectedStatusFilters(), DEFAULT_DEBT_INVOICE_STATUSES)
        ? 1
        : 0) +
      (this.filterPaymentType() ? 1 : 0) +
      (this.filterDueStatus() ? 1 : 0) +
      (this.selectedReturnStatuses().length > 0 ? 1 : 0) +
      (this.filterDateFrom() ? 1 : 0) +
      (this.filterDateTo() ? 1 : 0),
  );

  protected clearInvoiceFilters(): void {
    this.selectedStatusFilters.set([...DEFAULT_DEBT_INVOICE_STATUSES]);
    this.filterPaymentType.set('');
    this.filterDueStatus.set('');
    this.selectedReturnStatuses.set([]);
    this.filterDateFrom.set(null);
    this.filterDateTo.set(null);
    this.invoiceFirst.set(0);
    this.loadInvoicesForCurrentFilter();
  }

  protected onInvoiceSearch(value: string): void {
    this.invoiceSearch.set(value.trim());
    this.invoiceFirst.set(0);
    this.loadInvoicesForCurrentFilter();
  }

  protected onInvoicePageChange(event: { first?: number; rows?: number }): void {
    this.invoiceFirst.set(event.first ?? 0);
    this.invoiceRows.set(event.rows ?? 10);
    this.loadInvoicesForCurrentFilter();
  }

  protected toggleInvoiceSort(field: string): void {
    if (this.invoiceSortField() === field) {
      const nextOrder = this.invoiceSortOrder() === 0 ? 1 : this.invoiceSortOrder() === 1 ? -1 : 0;
      this.invoiceSortOrder.set(nextOrder);
      if (nextOrder === 0) this.invoiceSortField.set('');
    } else {
      this.invoiceSortField.set(field);
      this.invoiceSortOrder.set(1);
    }
    this.invoiceFirst.set(0);
    this.loadInvoicesForCurrentFilter();
  }

  protected invoiceSortIcon(field: string): string {
    if (this.invoiceSortField() !== field) return 'pi pi-fw pi-sort-alt text-surface-400';
    return this.invoiceSortOrder() === 1
      ? 'pi pi-fw pi-sort-up font-bold text-surface-900 dark:text-surface-0'
      : 'pi pi-fw pi-sort-down font-bold text-surface-900 dark:text-surface-0';
  }

  protected getStatusLabel(status: string): string {
    return invoiceStatusTranslationKey(status);
  }

  protected getStatusVariant(status: string): StatusVariant {
    return invoiceStatusVariant(status);
  }

  protected amountColor(tone: ReceivableTone): string {
    return receivableAmountClass(this.preferences.colorMode() === 'informative', tone);
  }

  protected isOverdue(invoice: CustomerInvoiceDebt): boolean {
    return isInvoiceOverdue(invoice, this.todayDate);
  }

  protected isInvoiceFullyBlocked(invoice: CustomerInvoiceDebt): boolean {
    const available = this.invoiceAvailableBalance(invoice);
    return (
      invoice.displayStatus === 'PENDING_APPROVAL' ||
      (invoice.pendingPayment !== null && available <= 0.01)
    );
  }

  protected isInvoicePartiallyBlocked(invoice: CustomerInvoiceDebt): boolean {
    return invoice.pendingPayment !== null && this.invoiceAvailableBalance(invoice) > 0.01;
  }

  protected getPayTooltip(_invoice: CustomerInvoiceDebt): string {
    return 'Registrar pago';
  }

  protected canReturnInvoice(invoice: CustomerInvoiceDebt): boolean {
    return canAddInvoiceReturn(invoice.status) && this.authorization.can(ReturnPermission.CREATE);
  }

  protected canNoteInvoice(invoice: CustomerInvoiceDebt): boolean {
    return (
      canAddInvoiceNote(invoice.status) &&
      (this.authorization.can(CreditNotePermission.CREATE) ||
        this.authorization.can(DebitNotePermission.CREATE))
    );
  }

  protected canCreateCreditNote(): boolean {
    return this.authorization.can(CreditNotePermission.CREATE);
  }

  protected canCreateDebitNote(): boolean {
    return this.authorization.can(DebitNotePermission.CREATE);
  }

  protected onViewInvoiceReturns(invoice: CustomerInvoiceDebt): void {
    this.loadingReturnInvoice.set(true);
    this.invoiceApi.getById(invoice.invoiceId).subscribe({
      next: (details) => {
        this.selectedInvoiceDetails.set(details);
        this.showReturnDialog.set(true);
        this.loadingReturnInvoice.set(false);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cargar los detalles de la factura',
        });
        this.loadingReturnInvoice.set(false);
      },
    });
  }

  protected onReturnDialogConfirmed(): void {
    this.showReturnDialog.set(false);
    this.selectedInvoiceDetails.set(null);
    const customerId = this.customerId();
    if (customerId) {
      this.loadInvoicesForCurrentFilter();
    }
  }

  protected onReturnDialogDismissed(): void {
    this.showReturnDialog.set(false);
    this.selectedInvoiceDetails.set(null);
  }

  protected onViewInvoiceNotes(invoice: CustomerInvoiceDebt): void {
    this.selectedNoteInvoice.set({
      id: invoice.invoiceId,
      invoiceNumber: invoice.invoiceNumber,
    });
    this.showNoteDialog.set(true);
  }

  protected onNoteDialogConfirmed(): void {
    this.showNoteDialog.set(false);
    this.selectedNoteInvoice.set(null);
    const customerId = this.customerId();
    if (customerId) {
      this.loadInvoicesForCurrentFilter();
    }
  }

  protected onNoteDialogDismissed(): void {
    this.showNoteDialog.set(false);
    this.selectedNoteInvoice.set(null);
  }

  protected getBalanceTypeLabel(type: string): string {
    switch (type) {
      case 'ADVANCED':
        return 'Anticipo';
      case 'RETURNS':
        return 'Devolución';
      case 'PAYMENTS':
        return 'Pago';
      case 'INVOICES':
        return 'Factura';
      case 'REFUND':
        return 'Reintegro';
      case 'CREDIT_NOTE':
        return 'Nota de Crédito';
      case 'DEBIT_NOTE':
        return 'Nota de Débito';
      case 'MANUAL':
        return 'Saldo agregado';
      default:
        return type;
    }
  }

  protected getBalanceTypeVariant(
    type: string,
  ): 'success' | 'warning' | 'danger' | 'info' | 'label' {
    switch (type) {
      case 'ADVANCED':
        return 'info';
      case 'RETURNS':
        return 'warning';
      case 'PAYMENTS':
        return 'success';
      case 'INVOICES':
        return 'label';
      case 'REFUND':
        return 'danger';
      case 'CREDIT_NOTE':
        return 'info';
      case 'DEBIT_NOTE':
        return 'warning';
      case 'MANUAL':
        return 'info';
      default:
        return 'info';
    }
  }

  protected isPositive(type: string): boolean {
    return (
      type === 'ADVANCED' ||
      type === 'RETURNS' ||
      type === 'PAYMENTS' ||
      type === 'CREDIT_NOTE' ||
      type === 'MANUAL'
    );
  }

  protected isNegative(type: string): boolean {
    return type === 'INVOICES' || type === 'REFUND';
  }

  protected onBalanceFilterChange(filters: BalanceFilter[] | null): void {
    this.selectedBalanceFilters.set(filters ?? []);
    this.balanceFirst.set(0);
    this.loadTransactionsForCurrentFilter();
  }

  protected onBalancePageChange(event: { first?: number; rows?: number }): void {
    this.balanceFirst.set(event.first ?? 0);
    this.balanceRows.set(event.rows ?? 10);
    this.loadTransactionsForCurrentFilter();
  }

  protected onCreateAddBalance(): void {
    this.showAddBalanceDialog.set(true);
  }

  protected onAddBalanceVisibleChange(visible: boolean): void {
    this.showAddBalanceDialog.set(visible);
    if (!visible) this.addingBalance.set(false);
  }

  protected onAddBalanceSubmitted(event: AddBalanceSubmission): void {
    const customerId = this.customerId();
    if (!customerId) return;
    this.addingBalance.set(true);
    this.balanceApi
      .addBalance(customerId, {
        amount: event.amount,
        notes: event.notes,
        ...(event.reference ? { reference: event.reference } : {}),
      })
      .subscribe({
        next: (response) => {
          this.balance.set(response.totalBalance);
          this.showAddBalanceDialog.set(false);
          this.addingBalance.set(false);
          this.service.loadCustomerDebt(customerId).subscribe();
          this.service.customerDebtChange.next();
          this.messageService.add({
            severity: 'success',
            summary: 'Éxito',
            detail: `Se agregaron $${Number(event.amount).toFixed(2)} al saldo del cliente`,
            life: 8000,
          });
          this.loadTransactionsForCurrentFilter();
        },
        error: () => {
          this.addingBalance.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Error al agregar el saldo del cliente. Por favor, intente nuevamente.',
            life: 8000,
          });
        },
      });
  }

  protected onCreateAdvance(): void {
    this.ensurePaymentMethods();
    this.advanceForm.reset({
      amount: null,
      paymentMethodId: this.defaultPaymentMethod(),
      notes: '',
    });
    this.showAdvanceDialog.set(true);
  }

  protected onCancelAdvance(): void {
    this.showAdvanceDialog.set(false);
    this.advanceForm.reset();
  }

  protected onAdvanceVisibleChange(visible: boolean): void {
    this.showAdvanceDialog.set(visible);
    if (!visible) {
      this.advanceForm.reset();
    }
  }

  protected onAdvanceSubmitted(event: AdvancePaymentSubmission): void {
    const customerId = this.customerId();
    if (!customerId) return;

    this.creatingAdvance.set(true);
    this.balanceApi
      .createAdvance(customerId, {
        amount: event.amount,
        paymentSplits: event.paymentSplits,
        paymentDate: event.paymentDate,
        notes: event.notes,
      })
      .subscribe({
        next: (response) => {
          this.balance.set(response.totalBalance);
          this.showAdvanceDialog.set(false);
          this.service.loadCustomerDebt(customerId).subscribe();
          this.service.customerDebtChange.next();
          this.messageService.add({
            severity: 'success',
            summary: 'finance.treasury.receivables.advanceRecorded',
            detail: `Se agregaron $${Number(event.amount).toFixed(2)} al balance del cliente`,
            life: 8000,
          });
          this.loadTransactionsForCurrentFilter();
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'finance.treasury.receivables.couldNotRecordTheAdvance',
            life: 8000,
          });
          this.creatingAdvance.set(false);
        },
        complete: () => this.creatingAdvance.set(false),
      });
  }

  protected legacySubmitAdvance(): void {
    if (this.advanceForm.invalid) {
      this.advanceForm.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Complete el monto y el método de pago para registrar el anticipo',
        life: 8000,
      });
      return;
    }
    const amount = this.advanceForm.get('amount')?.value;
    const notes = this.advanceForm.get('notes')?.value;
    const paymentMethodId = this.advanceForm.get('paymentMethodId')?.value;
    const customerId = this.customerId();
    if (!amount || amount <= 0 || !customerId || !paymentMethodId) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Complete el monto y el método de pago para registrar el anticipo',
        life: 8000,
      });
      return;
    }

    this.creatingAdvance.set(true);
    this.balanceApi
      .createAdvance(customerId, {
        amount,
        paymentMethodId,
        notes: notes || undefined,
      })
      .subscribe({
        next: (response) => {
          this.balance.set(response.totalBalance);
          this.showAdvanceDialog.set(false);
          this.service.loadCustomerDebt(customerId).subscribe();
          this.service.customerDebtChange.next();
          this.messageService.add({
            severity: 'success',
            summary: 'Anticipo registrado',
            detail: `Se agregaron $${amount.toFixed(2)} al balance del cliente`,
          });
          this.loadTransactionsForCurrentFilter();
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'No se pudo registrar el anticipo',
          });
          this.creatingAdvance.set(false);
        },
        complete: () => this.creatingAdvance.set(false),
      });
  }

  protected onCreateRefund(): void {
    this.ensurePaymentMethods();
    const maxRefund = Math.max(
      this.balance() || this.service.currentCustomer()?.customerBalance || 0,
      0,
    );
    const amountControl = this.refundForm.get('amount');
    amountControl?.setValidators([
      Validators.required,
      Validators.min(0.01),
      Validators.max(maxRefund),
    ]);
    amountControl?.updateValueAndValidity();
    this.refundForm.reset({
      amount: maxRefund > 0 ? maxRefund : null,
      paymentMethodId: this.defaultPaymentMethod(),
      notes: '',
    });
    this.showRefundDialog.set(true);
  }

  protected onCancelRefund(): void {
    this.showRefundDialog.set(false);
    this.refundForm.reset();
  }

  protected onRefundVisibleChange(visible: boolean): void {
    this.showRefundDialog.set(visible);
    if (!visible) {
      this.refundForm.reset();
    }
  }

  protected onRefundSubmitted(event: BalanceMovementSubmit): void {
    const customerId = this.customerId();
    if (!customerId) return;

    this.creatingRefund.set(true);
    this.balanceApi
      .createRefund(customerId, {
        amount: event.amount,
        paymentMethodId: event.paymentMethodId,
        notes: event.notes,
      })
      .subscribe({
        next: (response) => {
          this.balance.set(response.totalBalance);
          this.showRefundDialog.set(false);
          this.service.loadCustomerDebt(customerId).subscribe();
          this.service.customerDebtChange.next();
          this.messageService.add({
            severity: 'success',
            summary: 'finance.treasury.receivables.refundCompleted',
            detail: `Se reintegraron $${Number(event.amount).toFixed(2)} al cliente`,
            life: 8000,
          });
          this.loadTransactionsForCurrentFilter();
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'finance.treasury.receivables.couldNotCompleteTheRefund',
            life: 8000,
          });
          this.creatingRefund.set(false);
        },
        complete: () => this.creatingRefund.set(false),
      });
  }

  protected legacySubmitRefund(): void {
    if (this.refundForm.invalid) {
      this.refundForm.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Complete el monto y el método de pago para realizar el reintegro',
        life: 8000,
      });
      return;
    }
    const amount = this.refundForm.get('amount')?.value;
    const paymentMethodId = this.refundForm.get('paymentMethodId')?.value;
    const notes = this.refundForm.get('notes')?.value;
    const customerId = this.customerId();
    if (!amount || amount <= 0 || amount > this.balance() || !customerId || !paymentMethodId) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'El monto debe ser mayor a cero y no puede exceder el saldo a favor',
        life: 8000,
      });
      return;
    }

    this.creatingRefund.set(true);
    this.balanceApi
      .createRefund(customerId, { amount, paymentMethodId, notes: notes || undefined })
      .subscribe({
        next: (response) => {
          this.balance.set(response.totalBalance);
          this.showRefundDialog.set(false);
          this.service.loadCustomerDebt(customerId).subscribe();
          this.service.customerDebtChange.next();
          this.messageService.add({
            severity: 'success',
            summary: 'Reintegro realizado',
            detail: `Se reintegraron $${amount.toFixed(2)} al cliente`,
          });
          this.loadTransactionsForCurrentFilter();
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'No se pudo realizar el reintegro',
          });
          this.creatingRefund.set(false);
        },
        complete: () => this.creatingRefund.set(false),
      });
  }

  private loadPaymentMethods(): void {
    this.paymentMethodApi
      .getActiveOptions()
      .pipe(catchError(() => of([])))
      .subscribe((methods) => {
        this.paymentMethods.set(
          methods.map((method) => ({ label: method.name, value: method.id })),
        );
      });
  }

  private defaultPaymentMethod(): string | null {
    return this.paymentMethods()[0]?.value ?? null;
  }

  private ensurePaymentMethods(): void {
    if (this.paymentMethods().length > 0) return;
    this.loadPaymentMethods();
  }

  private loadSummary(customerId: string): void {
    this.service.loadCustomerDebt(customerId).subscribe({
      next: () => this.balance.set(this.service.currentCustomer()?.customerBalance ?? 0),
    });
  }

  private loadInvoicesForCurrentFilter(): void {
    const id = this.customerId();
    if (id) {
      this.loadInvoices(id, this.selectedStatusFilters());
    }
  }

  private loadInvoices(customerId: string, statuses: string[], isInitialLoad = false): void {
    this.loadingInvoices.set(this.invoices().length === 0);
    const first = this.invoiceFirst();
    const rows = this.invoiceRows();

    const params: ReceivablesSearchParams = {
      page: Math.floor(first / rows),
      size: rows,
    };
    if (statuses.length > 0) {
      params.statuses = statuses;
    }
    if (this.invoiceSearch()) {
      params.search = this.invoiceSearch();
    }
    if (this.filterPaymentType()) params.paymentType = this.filterPaymentType();
    if (this.filterDueStatus()) params.dueStatus = this.filterDueStatus();
    if (this.selectedReturnStatuses().length > 0) {
      params.returnStatus = this.selectedReturnStatuses();
    }
    if (this.filterDateFrom()) params.dateFrom = this.toDateParameter(this.filterDateFrom()!);
    if (this.filterDateTo()) params.dateTo = this.toDateParameter(this.filterDateTo()!);
    if (this.invoiceSortField() && this.invoiceSortOrder() !== 0) {
      params.sort = `${this.invoiceSortField()},${this.invoiceSortOrder() === 1 ? 'asc' : 'desc'}`;
    }

    this.service.loadCustomerInvoices(customerId, params).subscribe({
      next: () => {
        this.invoiceTotalRecords.set(this.service.totalCustomerInvoices());
        this.loadingInvoices.set(false);
        if (isInitialLoad) {
          this.initialLoadComplete.set(true);
        }
      },
      error: () => {
        this.loadingInvoices.set(false);
        if (isInitialLoad) {
          this.initialLoadComplete.set(true);
        }
      },
    });
  }

  private loadTransactionsForCurrentFilter(): void {
    const customerId = this.customerId();
    if (!customerId) return;

    this.loadingTransactions.set(true);
    const first = this.balanceFirst();
    const rows = this.balanceRows();
    const filter = this.selectedBalanceFilters();

    this.balanceApi.getTransactions(customerId, Math.floor(first / rows), rows, filter).subscribe({
      next: (response) => {
        this.transactions.set(response.content ?? []);
        this.balanceTotalRecords.set(response.totalElements ?? 0);
        this.loadingTransactions.set(false);
      },
      error: () => {
        this.transactions.set([]);
        this.balanceTotalRecords.set(0);
        this.loadingTransactions.set(false);
      },
    });
  }

  private toDateParameter(value: Date): string {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
