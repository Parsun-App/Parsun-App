import { PayablePermission } from '@features/finance/treasury/payables/permissions';
import { StatusVariant } from '@shared/models/status-variant';
import { LanguageService } from '@core/i18n/language.service';
import { UserPreferencesService } from '@core/preferences/user-preferences.service';
import {
  PayableTone,
  payableAmountClass,
  purchaseStatusTranslationKey,
  purchaseStatusVariant,
  isPurchaseOverdue,
} from '@features/finance/treasury/payables/components/payables-presentation';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { LocalizedDatePipe, LocalizedCurrencyPipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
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
import {
  FormsModule,
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
} from '@angular/forms';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TextBadgeComponent } from '@shared/components/ui/text-badge/text-badge.component';
import { SelectModule } from 'primeng/select';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';
import { FilterFieldComponent } from '@shared/components/ui/filter-field/filter-field.component';
import { ListFilterComponent } from '@shared/components/list/list-filter/list-filter.component';
import { MultiSelectComponent } from '@shared/components/ui/selection/multi-select/multi-select.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
import { SelectComponent } from '@shared/components/ui/selection/select/select.component';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { MessageService } from 'primeng/api';
import { of, catchError } from 'rxjs';
import { PaymentMethodApiService } from '@features/finance/treasury/payment-methods/services/api/payment-method-api.service';
import { SupplierBalanceApiService } from '@features/partners/suppliers/services/api/supplier-balance-api.service';
import { SupplierBalanceTransactionResponse } from '@features/partners/suppliers/models/interfaces/supplier-balance-transaction.interface';
import { PayablesApplicationService } from '@features/finance/treasury/payables/services/application/payables-application.service';
import { PayablesSearchParams } from '@features/finance/treasury/payables/services/api/payables-api.service';
import { SupplierPurchaseDebt } from '@features/finance/treasury/payables/models/interfaces/supplier-purchase-debt.interface';
import { PurchaseApiService } from '@features/procurement/purchases/services/api/purchase-api.service';
import { PurchaseDetails } from '@features/procurement/purchases/models/interfaces/purchase-details.interface';
import { PurchaseReturnFormDialogComponent } from '@features/procurement/purchases/components/purchase-return-form-dialog/purchase-return-form-dialog.component';
import { PurchaseReturnPermission } from '@features/procurement/purchases/permissions';
import {
  isPurchaseReturnable,
  PurchaseStatus,
} from '@features/procurement/purchases/models/enums/purchase-status.enum';
import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { listAction } from '@shared/components/list/list-action-builders';
import { PaginatorComponent } from '@shared/components/ui/paginator/paginator.component';
import {
  BalanceMovementDialogComponent,
  BalanceMovementSubmit,
} from '@shared/components/ui/balance-movement-dialog/balance-movement-dialog.component';

type PurchaseStatusFilter =
  | 'ALL'
  | 'CONFIRMED'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'OVERDUE'
  | 'CANCELLED';

interface StatusFilterOption {
  label: string;
  value: PurchaseStatusFilter;
}

@Component({
  selector: 'app-supplier-debt-dialog',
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
    SelectModule,
    SearchFieldComponent,
    FilterFieldComponent,
    ListFilterComponent,
    MultiSelectComponent,
    DateInputComponent,
    SelectComponent,
    InputNumberModule,
    TextareaModule,
    FormsModule,
    ReactiveFormsModule,
    BalanceMovementDialogComponent,
    PurchaseReturnFormDialogComponent,
  ],
  templateUrl: './supplier-debt-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupplierDebtDialogComponent {
  protected readonly PayablePermission = PayablePermission;

  readonly locale = inject(LanguageService).locale;
  private readonly preferences = inject(UserPreferencesService);
  private readonly fb = inject(FormBuilder);
  private readonly messages = inject(MessageService);
  private readonly paymentMethodApi = inject(PaymentMethodApiService);
  private readonly balanceApi = inject(SupplierBalanceApiService);
  private readonly purchaseApi = inject(PurchaseApiService);
  protected readonly service = inject(PayablesApplicationService);

  readonly visible = input.required<boolean>();
  readonly supplierId = input.required<string>();

  readonly close = output<void>();
  readonly payPurchase = output<SupplierPurchaseDebt>();
  readonly payAll = output<void>();
  readonly payPartial = output<void>();
  readonly viewPurchasePaymentHistory = output<SupplierPurchaseDebt>();
  readonly balanceChanged = output<void>();

  protected readonly supplier = computed(() => this.service.currentSupplier());
  protected readonly purchases = computed(() => this.service.supplierPurchases());
  protected readonly loading = computed(() => this.service.loading());

  protected readonly allDebtPendingValidation = computed(() => {
    const supplier = this.supplier();
    return (
      !!supplier &&
      supplier.pendingPaymentsAmount > 0 &&
      supplier.pendingPaymentsAmount >= supplier.totalDebt - 0.01
    );
  });

  protected readonly hasPendingValidation = computed(() => {
    const supplier = this.supplier();
    return (
      (supplier?.pendingPaymentsCount ?? 0) > 0 ||
      (supplier?.pendingPaymentsAmount ?? 0) > 0 ||
      this.purchases().some((purchase) => purchase.pendingPaymentId !== null)
    );
  });

  protected readonly initialLoadComplete = signal(false);
  protected readonly loadingPurchases = signal(false);
  protected readonly selectedStatusFilters = signal<PurchaseStatusFilter[]>([]);
  protected readonly purchaseSearch = signal('');
  protected readonly filterPaymentType = signal('');
  protected readonly filterDueStatus = signal('');
  protected readonly filterReturnStatus = signal('');
  protected readonly filterDateFrom = signal<Date | null>(null);
  protected readonly filterDateTo = signal<Date | null>(null);
  protected readonly todayDate = new Date().toISOString().slice(0, 10);

  protected readonly showAdvanceDialog = signal(false);
  protected readonly showRefundDialog = signal(false);
  protected readonly showReturnDialog = signal(false);
  protected readonly returnPurchase = signal<PurchaseDetails | null>(null);
  protected readonly loadingReturn = signal(false);
  protected readonly creatingAdvance = signal(false);
  protected readonly creatingRefund = signal(false);
  protected readonly paymentMethods = signal<{ label: string; value: string }[]>([]);
  protected readonly currentBalance = signal<number>(0);
  protected readonly allBalanceTransactions = signal<SupplierBalanceTransactionResponse[]>([]);
  protected readonly loadingBalance = signal(false);
  protected readonly balanceFilterTypes = signal<string[]>([]);
  protected readonly balanceFirst = signal(0);
  protected readonly balanceRows = signal(10);

  protected readonly balanceFilterOptions = [
    { label: 'partners.suppliers.balanceAdvanced', value: 'ADVANCED' },
    { label: 'partners.suppliers.balanceReturns', value: 'RETURNS' },
    { label: 'partners.suppliers.balancePayments', value: 'PAYMENTS' },
    { label: 'partners.suppliers.balancePurchases', value: 'INVOICES' },
    { label: 'partners.suppliers.balanceRefund', value: 'REFUND' },
    { label: 'partners.suppliers.balanceCreditNote', value: 'CREDIT_NOTE' },
    { label: 'partners.suppliers.balanceDebitNote', value: 'DEBIT_NOTE' },
  ];

  protected readonly balanceTotalRecords = signal(0);

  protected readonly balanceTransactions = computed(() => this.allBalanceTransactions());

  protected readonly advanceForm: FormGroup = this.fb.group({
    amount: [null, [Validators.required, Validators.min(0.01)]],
    paymentMethodId: [null, Validators.required],
    notes: [''],
  });

  protected readonly refundForm: FormGroup = this.fb.group({
    amount: [null, [Validators.required, Validators.min(0.01)]],
    paymentMethodId: [null, Validators.required],
    notes: [''],
  });

  protected readonly purchaseFirst = signal(0);
  protected readonly purchaseRows = signal(10);
  protected readonly purchaseTotalRecords = signal(0);

  protected readonly activeTab = signal<'purchases' | 'balance'>('purchases');
  protected readonly balanceTabLoaded = signal(false);

  protected readonly statusFilterOptions: StatusFilterOption[] = [
    { label: 'finance.treasury.payables.statusConfirmed', value: 'CONFIRMED' },
    { label: 'finance.treasury.payables.statusPartiallyPaid', value: 'PARTIALLY_PAID' },
    { label: 'finance.treasury.payables.statusPaid', value: 'PAID' },
    { label: 'finance.treasury.payables.statusOverdue', value: 'OVERDUE' },
    { label: 'finance.treasury.payables.statusCancelled', value: 'CANCELLED' },
  ];

  constructor() {
    effect(() => {
      const isVisible = this.visible();
      const id = this.supplierId();
      if (!isVisible) return;
      untracked(() => {
        if (id) {
          this.initialLoadComplete.set(false);
          this.activeTab.set('purchases');
          this.balanceTabLoaded.set(false);
          this.purchaseFirst.set(0);
          this.balanceFirst.set(0);
          this.allBalanceTransactions.set([]);
          this.balanceTotalRecords.set(0);
          this.balanceFilterTypes.set([]);
          this.loadSummary(id);
          this.loadPurchases(id, [], true);
        }
      });
    });
  }

  protected onClose(): void {
    this.service.clearCurrentSupplier();
    this.close.emit();
  }

  protected onVisibleChange(isVisible: boolean): void {
    if (!isVisible) {
      this.onClose();
    }
  }

  refreshVisibleDetails(): void {
    const id = this.supplierId();
    if (!this.visible() || !id) return;
    this.loadSummary(id);
    this.loadPurchases(id, this.selectedStatusFilters());
    if (this.balanceTabLoaded()) {
      this.loadTransactions();
    }
  }

  protected selectTab(tab: 'purchases' | 'balance'): void {
    this.activeTab.set(tab);
    if (tab === 'balance' && !this.balanceTabLoaded()) {
      this.balanceTabLoaded.set(true);
      this.loadTransactions();
    }
  }

  openBalanceAction(action: 'advance' | 'refund', currentBalance = 0): void {
    this.currentBalance.set(currentBalance);
    this.ensurePaymentMethods();
    if (action === 'advance') this.onCreateAdvance();
    else this.onCreateRefund();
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

  protected onCreateRefund(): void {
    this.ensurePaymentMethods();
    const maxRefund = Math.max(this.currentBalance() || this.supplier()?.supplierBalance || 0, 0);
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

  protected purchaseActions(purchase: SupplierPurchaseDebt): ListAction[] {
    const actions: ListAction[] = [];
    if (purchase.balance > 0 && !purchase.pendingPaymentId && !this.hasPendingValidation()) {
      actions.push(
        listAction('Registrar pago', 'EXECUTE', 'dollar', () => this.onPayPurchase(purchase)),
      );
    }
    if (isPurchaseReturnable(purchase.status as PurchaseStatus)) {
      actions.push({
        label: 'Devolución',
        icon: 'pi pi-undo',
        requiredPermissionCode: PurchaseReturnPermission.CREATE,
        disabled: this.loadingReturn(),
        command: () => this.onPurchaseReturn(purchase),
      });
    }
    actions.push(
      listAction('Ver historial de pagos', 'READ', 'history', () =>
        this.onViewPurchasePaymentHistory(purchase),
      ),
    );
    return actions;
  }

  protected onPurchaseReturn(purchase: SupplierPurchaseDebt): void {
    this.loadingReturn.set(true);
    this.purchaseApi.getById(purchase.purchaseId).subscribe({
      next: (details) => {
        this.loadingReturn.set(false);
        this.returnPurchase.set(details);
        this.showReturnDialog.set(true);
      },
      error: () => {
        this.loadingReturn.set(false);
        this.messages.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo cargar la compra para registrar la devolución.',
          life: 5000,
        });
      },
    });
  }

  protected onReturnDialogConfirmed(): void {
    this.showReturnDialog.set(false);
    this.returnPurchase.set(null);
    this.refreshVisibleDetails();
  }

  protected onReturnDialogDismissed(): void {
    this.showReturnDialog.set(false);
    this.returnPurchase.set(null);
  }

  protected onPayPurchase(purchase: SupplierPurchaseDebt): void {
    this.payPurchase.emit(purchase);
  }

  protected onPayAll(): void {
    this.payAll.emit();
  }

  protected onPayPartial(): void {
    this.payPartial.emit();
  }

  protected onViewPurchasePaymentHistory(purchase: SupplierPurchaseDebt): void {
    this.viewPurchasePaymentHistory.emit(purchase);
  }

  protected onStatusFilterChange(filters: PurchaseStatusFilter[] | null): void {
    this.selectedStatusFilters.set(filters ?? []);
  }

  protected applyPurchaseFilters(): void {
    this.purchaseFirst.set(0);
    this.loadPurchasesForCurrentFilter();
  }

  protected readonly paymentTypeOptions = [
    { label: 'Todos los tipos', value: '' },
    { label: 'Contado', value: 'CASH' },
    { label: 'Crédito', value: 'CREDIT' },
  ];

  protected readonly dueStatusOptions = [
    { label: 'Todas las fechas', value: '' },
    { label: 'Vencidas', value: 'OVERDUE' },
    { label: 'Al día', value: 'CURRENT' },
  ];

  protected readonly returnStatusOptions = [
    { label: 'Todas', value: '' },
    { label: 'Sin devolución', value: 'NONE' },
    { label: 'Parcialmente devuelta', value: 'PARTIAL' },
    { label: 'Totalmente devuelta', value: 'FULL' },
  ];

  protected readonly purchaseActiveFilterCount = computed(
    () =>
      (this.selectedStatusFilters().length > 0 ? 1 : 0) +
      (this.filterPaymentType() ? 1 : 0) +
      (this.filterDueStatus() ? 1 : 0) +
      (this.filterReturnStatus() ? 1 : 0) +
      (this.filterDateFrom() ? 1 : 0) +
      (this.filterDateTo() ? 1 : 0),
  );

  protected clearPurchaseFilters(): void {
    this.selectedStatusFilters.set([]);
    this.filterPaymentType.set('');
    this.filterDueStatus.set('');
    this.filterReturnStatus.set('');
    this.filterDateFrom.set(null);
    this.filterDateTo.set(null);
    this.purchaseFirst.set(0);
    this.loadPurchasesForCurrentFilter();
  }

  protected onPurchaseSearch(value: string): void {
    this.purchaseSearch.set(value.trim());
    this.purchaseFirst.set(0);
    this.loadPurchasesForCurrentFilter();
  }

  protected onPurchasePageChange(event: { first?: number; rows?: number }): void {
    this.purchaseFirst.set(event.first ?? 0);
    this.purchaseRows.set(event.rows ?? 10);
    this.loadPurchasesForCurrentFilter();
  }

  protected getStatusLabel(status: string): string {
    return purchaseStatusTranslationKey(status);
  }

  protected getStatusVariant(status: string): StatusVariant {
    return purchaseStatusVariant(status);
  }

  protected amountColor(tone: PayableTone): string {
    return payableAmountClass(this.preferences.colorMode() === 'informative', tone);
  }

  protected isOverdue(purchase: SupplierPurchaseDebt): boolean {
    return isPurchaseOverdue(purchase, this.todayDate);
  }

  protected onCancelAdvance(): void {
    this.showAdvanceDialog.set(false);
    this.advanceForm.reset();
  }

  protected onCancelRefund(): void {
    this.showRefundDialog.set(false);
    this.refundForm.reset();
  }

  protected onAdvanceVisibleChange(visible: boolean): void {
    this.showAdvanceDialog.set(visible);
    if (!visible) this.advanceForm.reset();
  }

  protected onRefundVisibleChange(visible: boolean): void {
    this.showRefundDialog.set(visible);
    if (!visible) this.refundForm.reset();
  }

  protected onAdvanceSubmitted(event: BalanceMovementSubmit): void {
    this.creatingAdvance.set(true);
    this.balanceApi
      .createAdvance(this.supplierId(), {
        amount: event.amount,
        paymentMethodId: event.paymentMethodId,
        notes: event.notes,
      })
      .subscribe({
        next: () => {
          this.showAdvanceDialog.set(false);
          this.creatingAdvance.set(false);
          this.messages.add({
            severity: 'success',
            summary: 'finance.treasury.payables.advanceRecorded',
            detail: `Se agregaron $${Number(event.amount).toFixed(2)} al saldo a favor del proveedor`,
            life: 8000,
          });
          this.refreshAfterBalanceAction();
        },
        error: () => {
          this.creatingAdvance.set(false);
          this.messages.add({
            severity: 'error',
            summary: 'Error',
            detail: 'finance.treasury.payables.advanceFailed',
            life: 8000,
          });
        },
      });
  }

  protected legacySubmitAdvance(): void {
    if (this.advanceForm.invalid) {
      this.advanceForm.markAllAsTouched();
      this.messages.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Complete el monto y el método de pago para registrar el anticipo',
        life: 8000,
      });
      return;
    }
    const value = this.advanceForm.getRawValue();
    this.creatingAdvance.set(true);
    this.balanceApi
      .createAdvance(this.supplierId(), {
        amount: value.amount,
        paymentMethodId: value.paymentMethodId,
        notes: value.notes || undefined,
      })
      .subscribe({
        next: () => {
          this.showAdvanceDialog.set(false);
          this.creatingAdvance.set(false);
          this.messages.add({
            severity: 'success',
            summary: 'Anticipo registrado',
            detail: `Se agregaron ${this.formatMoney(value.amount)} al saldo a favor del proveedor`,
          });
          this.refreshAfterBalanceAction();
        },
        error: () => {
          this.creatingAdvance.set(false);
          this.messages.add({
            severity: 'error',
            summary: 'Error',
            detail: 'No se pudo registrar el anticipo',
          });
        },
      });
  }

  protected onRefundSubmitted(event: BalanceMovementSubmit): void {
    this.creatingRefund.set(true);
    this.balanceApi
      .createRefund(this.supplierId(), {
        amount: event.amount,
        paymentMethodId: event.paymentMethodId,
        notes: event.notes,
      })
      .subscribe({
        next: () => {
          this.showRefundDialog.set(false);
          this.creatingRefund.set(false);
          this.messages.add({
            severity: 'success',
            summary: 'finance.treasury.payables.refundRecorded',
            detail: `Se reintegraron $${Number(event.amount).toFixed(2)} del saldo a favor`,
            life: 8000,
          });
          this.refreshAfterBalanceAction();
        },
        error: () => {
          this.creatingRefund.set(false);
          this.messages.add({
            severity: 'error',
            summary: 'Error',
            detail: 'finance.treasury.payables.refundFailed',
            life: 8000,
          });
        },
      });
  }

  protected legacySubmitRefund(): void {
    if (this.refundForm.invalid) {
      this.refundForm.markAllAsTouched();
      this.messages.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Complete el monto y el método de pago para realizar el reintegro',
        life: 8000,
      });
      return;
    }
    const value = this.refundForm.getRawValue();
    if (value.amount > this.currentBalance()) return;
    this.creatingRefund.set(true);
    this.balanceApi
      .createRefund(this.supplierId(), {
        amount: value.amount,
        paymentMethodId: value.paymentMethodId,
        notes: value.notes || undefined,
      })
      .subscribe({
        next: () => {
          this.showRefundDialog.set(false);
          this.creatingRefund.set(false);
          this.messages.add({
            severity: 'success',
            summary: 'Reintegro realizado',
            detail: `Se reintegraron ${this.formatMoney(value.amount)} del saldo a favor`,
          });
          this.refreshAfterBalanceAction();
        },
        error: () => {
          this.creatingRefund.set(false);
          this.messages.add({
            severity: 'error',
            summary: 'Error',
            detail: 'No se pudo realizar el reintegro',
          });
        },
      });
  }

  private refreshAfterBalanceAction(): void {
    this.refreshVisibleDetails();
    this.service.supplierDebtChange.next();
    this.balanceChanged.emit();
  }

  private ensurePaymentMethods(): void {
    if (this.paymentMethods().length > 0) return;
    this.loadPaymentMethods();
  }

  private loadSummary(supplierId: string): void {
    this.service.loadSupplierDebt(supplierId).subscribe({
      next: () => this.currentBalance.set(this.service.currentSupplier()?.supplierBalance ?? 0),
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

  private formatMoney(value: number): string {
    return `$${Number(value).toFixed(2)}`;
  }

  protected onBalanceFilterChange(filters: string[] | null): void {
    this.balanceFilterTypes.set(filters ?? []);
    this.balanceFirst.set(0);
    this.loadTransactions();
  }

  protected onBalancePageChange(event: { first: number; rows: number }): void {
    this.balanceRows.set(event.rows ?? 10);
    this.balanceFirst.set(Math.floor((event.first ?? 0) / (event.rows ?? 10)));
    this.loadTransactions();
  }

  protected getBalanceTypeLabel(type: string): string {
    const keys: Record<string, string> = {
      ADVANCED: 'partners.suppliers.balanceAdvanced',
      RETURNS: 'partners.suppliers.balanceReturns',
      PAYMENTS: 'partners.suppliers.balancePayments',
      INVOICES: 'partners.suppliers.balancePurchases',
      REFUND: 'partners.suppliers.balanceRefund',
      CREDIT_NOTE: 'partners.suppliers.balanceCreditNote',
      DEBIT_NOTE: 'partners.suppliers.balanceDebitNote',
    };
    return keys[type] ?? type;
  }

  protected isPositiveBalance(type: string): boolean {
    return ['ADVANCED', 'RETURNS', 'PAYMENTS', 'CREDIT_NOTE'].includes(type);
  }

  private loadTransactions(): void {
    const supplierId = this.supplierId();
    if (!supplierId) return;

    this.loadingBalance.set(true);
    const first = this.balanceFirst();
    const rows = this.balanceRows();

    this.balanceApi
      .getTransactions(supplierId, Math.floor(first / rows), rows, this.balanceFilterTypes())
      .subscribe({
        next: (response) => {
          this.allBalanceTransactions.set(response.content ?? []);
          this.balanceTotalRecords.set(response.totalElements ?? 0);
          this.loadingBalance.set(false);
        },
        error: () => {
          this.allBalanceTransactions.set([]);
          this.balanceTotalRecords.set(0);
          this.loadingBalance.set(false);
        },
      });
  }

  private loadPurchasesForCurrentFilter(): void {
    const id = this.supplierId();
    if (id) {
      this.loadPurchases(id, this.selectedStatusFilters());
    }
  }

  private loadPurchases(
    supplierId: string,
    statuses: PurchaseStatusFilter[],
    isInitialLoad = false,
  ): void {
    this.loadingPurchases.set(true);
    const first = this.purchaseFirst();
    const rows = this.purchaseRows();

    const params: PayablesSearchParams = {
      page: Math.floor(first / rows),
      size: rows,
      includeNonDebt: false,
    };
    if (statuses.length > 0) {
      params.statuses = statuses;
    }
    if (this.purchaseSearch()) {
      params.search = this.purchaseSearch();
    }
    if (this.filterPaymentType()) params.paymentType = this.filterPaymentType();
    if (this.filterDueStatus()) params.dueStatus = this.filterDueStatus();
    if (this.filterReturnStatus()) params.returnStatus = this.filterReturnStatus();
    if (this.filterDateFrom()) params.dateFrom = this.toDateParameter(this.filterDateFrom()!);
    if (this.filterDateTo()) params.dateTo = this.toDateParameter(this.filterDateTo()!);

    this.service.loadSupplierPurchases(supplierId, params).subscribe({
      next: () => {
        this.purchaseTotalRecords.set(this.service.totalSupplierPurchases());
        this.loadingPurchases.set(false);
        if (isInitialLoad) {
          this.initialLoadComplete.set(true);
        }
      },
      error: () => {
        this.loadingPurchases.set(false);
        if (isInitialLoad) {
          this.initialLoadComplete.set(true);
        }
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
