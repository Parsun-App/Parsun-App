import { ViewportService } from '@core/layouts/services/viewport.service';
import { LocalizedCurrencyPipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  ListActionButtonsComponent,
  ListAction,
} from '@shared/components/list/list-action-buttons/list-action-buttons.component';
import {
  Component,
  viewChild,
  inject,
  OnInit,
  OnDestroy,
  signal,
  computed,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, takeUntil, finalize } from 'rxjs';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TooltipModule } from 'primeng/tooltip';
import { PaginatorModule } from 'primeng/paginator';
import { PdfViewerService, PdfViewerConfig } from '@core/pdf-viewer';
import { ReceivablesApplicationService } from '@features/finance/treasury/receivables/services/application/receivables-application.service';
import { ReceivablesSearchParams } from '@features/finance/treasury/receivables/services/api/receivables-api.service';
import { CustomerDebtList } from '@features/finance/treasury/receivables/models/interfaces/customer-debt-list.interface';
import { CustomerInvoiceDebt } from '@features/finance/treasury/receivables/models/interfaces/customer-invoice-debt.interface';
import { CustomerDebtDialogComponent } from '@features/finance/treasury/receivables/components/customer-debt-dialog/customer-debt-dialog.component';
import { PaymentFormDialogComponent } from '@features/finance/treasury/receivables/components/payment-form-dialog/payment-form-dialog.component';
import { PaymentHistoryDialogComponent } from '@features/finance/treasury/receivables/components/payment-history-dialog/payment-history-dialog.component';
import { PendingPaymentsTabComponent } from '@features/finance/treasury/receivables/components/pending-payments-tab/pending-payments-tab.component';
import { PaymentSubmitEvent } from '@features/finance/treasury/receivables/components/payment-form-dialog/payment-form-dialog.component';
import { PayPartialDebtRequest } from '@features/finance/treasury/receivables/models/interfaces/payment-request.interface';
import { ActivatedRoute, Router } from '@angular/router';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';
import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { listAction } from '@shared/components/list/list-action-builders';
import { MetricCardComponent } from '@shared/components/ui/metric-card/metric-card.component';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { PaginatorComponent } from '@shared/components/ui/paginator/paginator.component';
@Component({
  selector: 'app-receivables-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LoadingSpinnerComponent,
    PaginatorComponent,
    PageHeaderComponent,
    MetricCardComponent,
    PanelCardComponent,
    TranslatePipe,
    LocalizedCurrencyPipe,
    ListActionButtonsComponent,
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    IconFieldModule,
    InputIconModule,
    TooltipModule,
    PaginatorModule,
    CustomerDebtDialogComponent,
    PaymentFormDialogComponent,
    PaymentHistoryDialogComponent,
    PendingPaymentsTabComponent,
    SearchFieldComponent,
  ],
  templateUrl: './receivables-page.component.html',
})
export class ReceivablesPageComponent implements OnInit, OnDestroy {
  protected readonly viewport = inject(ViewportService);
  readonly service = inject(ReceivablesApplicationService);
  private readonly pdfViewerService = inject(PdfViewerService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly destroy$ = new Subject<void>();
  readonly searchTerm = signal('');
  readonly first = signal(0);
  readonly rows = signal(10);
  readonly sortField = signal<string>('');
  readonly sortOrder = signal<number>(0);
  readonly todayDate = new Date().toISOString().slice(0, 10);

  readonly customerDebtVisible = signal(false);
  readonly selectedCustomer = signal<CustomerDebtList | null>(null);

  readonly paymentFormVisible = signal(false);
  readonly paymentFormMode = signal<'single' | 'all' | 'partial' | 'validation'>('single');
  readonly paymentInvoice = signal<CustomerInvoiceDebt | null>(null);
  readonly paymentCustomerName = signal('');
  readonly paymentTotalDebt = signal(0);
  readonly paymentSubmitting = signal(false);

  readonly activeTab = signal<string>('customers');
  readonly focusPaymentId = signal<string | null>(null);

  readonly paymentHistoryVisible = signal(false);
  readonly paymentHistoryCustomerId = signal('');
  readonly paymentHistoryInvoiceId = signal<string | null>(null);

  readonly showInitialLoading = computed(
    () => this.service.loading() && this.service.customers().length === 0,
  );

  readonly isEmpty = computed(
    () => !this.service.loading() && this.service.totalCustomers() === 0 && !this.searchTerm(),
  );

  readonly hasFilteredResults = computed(
    () => !this.service.loading() && this.service.totalCustomers() === 0 && !!this.searchTerm(),
  );

  ngOnInit(): void {
    this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      const requestedTab = params.get('tab');
      const focusPaymentId = params.get('focus');
      if (requestedTab === 'pending' || focusPaymentId) {
        this.activeTab.set('pending');
      }
      this.focusPaymentId.set(focusPaymentId);
    });

    this.service.loadGlobalSummary().pipe(takeUntil(this.destroy$)).subscribe();
    this.loadCustomers();

    this.service.customerDebtChange.pipe(takeUntil(this.destroy$)).subscribe(() => {
      this.service.loadGlobalSummary().pipe(takeUntil(this.destroy$)).subscribe();
      this.loadCustomers();
    });
  }

  onPaymentFocusHandled(paymentId: string): void {
    if (this.focusPaymentId() !== paymentId) return;
    this.focusPaymentId.set(null);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { focus: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  onPaymentValidated(): void {
    this.service.customerDebtChange.next();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onSearch(value: string): void {
    this.searchTerm.set(value);
    this.first.set(0);
    this.loadCustomers();
  }

  onPageChange(event: { first: number; rows: number }): void {
    this.first.set(event.first ?? 0);
    this.rows.set(event.rows ?? 10);
    this.loadCustomers();
  }

  toggleSort(field: string): void {
    if (this.sortField() === field) {
      const nextOrder = this.sortOrder() === 0 ? 1 : this.sortOrder() === 1 ? -1 : 0;
      this.sortOrder.set(nextOrder);
      if (nextOrder === 0) this.sortField.set('');
    } else {
      this.sortField.set(field);
      this.sortOrder.set(1);
    }
    this.first.set(0);
    this.loadCustomers();
  }

  sortIcon(field: string): string {
    if (this.sortField() !== field) return 'pi pi-fw pi-sort-alt text-surface-400';
    return this.sortOrder() === 1
      ? 'pi pi-fw pi-sort-up font-bold text-surface-900 dark:text-surface-0'
      : 'pi pi-fw pi-sort-down font-bold text-surface-900 dark:text-surface-0';
  }

  private readonly debtDialog = viewChild.required(CustomerDebtDialogComponent);

  isOverdue(customer: CustomerDebtList): boolean {
    return !!customer.oldestInvoiceDate && customer.oldestInvoiceDate < this.todayDate;
  }

  isFullyPendingValidation(customer: CustomerDebtList): boolean {
    return (
      customer.pendingPaymentsAmount > 0 &&
      customer.pendingPaymentsAmount >= customer.totalDebt - 0.01
    );
  }

  private remainingDebt(customer: { totalDebt: number; pendingPaymentsAmount: number }): number {
    const total = Number(customer.totalDebt ?? 0);
    const pending = Number(customer.pendingPaymentsAmount ?? 0);
    return Math.max(total - pending, 0);
  }

  private selectedCustomerRemainingDebt(): number {
    const detail = this.service.currentCustomer();
    const selected = this.selectedCustomer();
    if (detail) {
      return this.remainingDebt({
        totalDebt: detail.totalDebt,
        pendingPaymentsAmount: detail.pendingPaymentsAmount,
      });
    }
    return selected ? this.remainingDebt(selected) : 0;
  }

  private readonly actionsCache = new WeakMap<CustomerDebtList, ListAction[]>();

  customerActions(customer: CustomerDebtList): ListAction[] {
    const cached = this.actionsCache.get(customer);
    if (cached) return cached;
    const actions: ListAction[] = [
      listAction('Ver deuda', 'READ', 'eye', () => this.onViewCustomerDebt(customer)),
    ];
    if (this.remainingDebt(customer) > 0.01) {
      actions.push(
        listAction('Pagar todo', 'EXECUTE', 'check-circle', () =>
          this.openCustomerPayment(customer, 'all'),
        ),
        listAction('Pago parcial', 'EXECUTE', 'percentage', () =>
          this.openCustomerPayment(customer, 'partial'),
        ),
        listAction('Pagar con validación', 'PAY_WITH_VALIDATION', 'shield', () =>
          this.openCustomerPayment(customer, 'validation'),
        ),
      );
    }
    actions.push(
      listAction('Reintegro', 'EXECUTE', 'undo', () => this.openBalanceAction(customer, 'refund'), {
        disabled: customer.customerBalance <= 0,
      }),
      listAction('Generar anticipo', 'EXECUTE', 'plus-circle', () =>
        this.openBalanceAction(customer, 'advance'),
      ),
    );
    this.actionsCache.set(customer, actions);
    return actions;
  }

  private openCustomerPayment(
    customer: CustomerDebtList,
    mode: 'all' | 'partial' | 'validation',
  ): void {
    if (this.remainingDebt(customer) <= 0.01) return;
    this.selectedCustomer.set(customer);
    if (mode === 'all') this.onCustomerDebtPayAll();
    else if (mode === 'partial') this.onCustomerDebtPayPartial();
    else this.onCustomerDebtPayWithValidation();
  }

  private openBalanceAction(customer: CustomerDebtList, action: 'refund' | 'advance'): void {
    this.selectedCustomer.set(customer);
    this.customerDebtVisible.set(false);
    this.debtDialog().openBalanceAction(action, customer.customerBalance);
  }

  onViewCustomerDebt(customer: CustomerDebtList): void {
    this.selectedCustomer.set(customer);
    this.customerDebtVisible.set(true);
  }

  onCloseCustomerDebtDialog(): void {
    this.customerDebtVisible.set(false);
    this.selectedCustomer.set(null);
    this.service.clearCurrentCustomer();
  }

  onCustomerDebtPayInvoice(invoice: CustomerInvoiceDebt): void {
    this.paymentInvoice.set(invoice);
    this.paymentFormMode.set('single');
    this.paymentCustomerName.set(this.selectedCustomer()?.customerName ?? '');
    const invoiceBalance = Number(invoice.realBalance ?? invoice.balance ?? 0);
    this.paymentTotalDebt.set(Number.isFinite(invoiceBalance) ? Math.max(invoiceBalance, 0) : 0);
    this.paymentFormVisible.set(true);
  }

  onCustomerDebtPayAll(): void {
    const customer = this.selectedCustomer();
    if (!customer) return;
    const remaining = this.selectedCustomerRemainingDebt();
    if (remaining <= 0.01) return;
    this.paymentFormMode.set('all');
    this.paymentCustomerName.set(customer.customerName);
    this.paymentTotalDebt.set(remaining);
    this.paymentFormVisible.set(true);
  }

  onCustomerDebtPayPartial(): void {
    const customer = this.selectedCustomer();
    if (!customer) return;
    const remaining = this.selectedCustomerRemainingDebt();
    if (remaining <= 0.01) return;
    this.paymentFormMode.set('partial');
    this.paymentCustomerName.set(customer.customerName);
    this.paymentTotalDebt.set(remaining);
    this.paymentFormVisible.set(true);
  }

  onCustomerDebtPayWithValidation(): void {
    const customer = this.selectedCustomer();
    if (!customer) return;
    const remaining = this.selectedCustomerRemainingDebt();
    if (remaining <= 0.01) return;
    this.paymentFormMode.set('validation');
    this.paymentCustomerName.set(customer.customerName);
    this.paymentTotalDebt.set(remaining);
    this.paymentFormVisible.set(true);
  }

  onClosePaymentFormDialog(): void {
    this.paymentFormVisible.set(false);
    this.paymentInvoice.set(null);
    this.paymentCustomerName.set('');
    this.paymentTotalDebt.set(0);
  }

  onSubmitPayment(event: PaymentSubmitEvent): void {
    const customer = this.selectedCustomer();
    if (!customer) return;

    this.paymentSubmitting.set(true);

    if (this.paymentFormMode() === 'single' && this.paymentInvoice()) {
      this.service
        .payInvoice(this.paymentInvoice()!.invoiceId, event.request)
        .pipe(
          finalize(() => this.paymentSubmitting.set(false)),
          takeUntil(this.destroy$),
        )
        .subscribe({
          next: () => {
            this.onClosePaymentFormDialog();
            this.service.customerDebtChange.next();
            this.debtDialog().refreshVisibleDetails();
          },
        });
    } else if (this.paymentFormMode() === 'all') {
      this.service
        .payAllCustomerDebt(customer.customerId, event.request)
        .pipe(
          finalize(() => this.paymentSubmitting.set(false)),
          takeUntil(this.destroy$),
        )
        .subscribe({
          next: () => {
            this.onClosePaymentFormDialog();
            this.service.customerDebtChange.next();
            this.debtDialog().refreshVisibleDetails();
          },
        });
    } else if (this.paymentFormMode() === 'partial') {
      this.service
        .payPartialDebt(customer.customerId, event.request as PayPartialDebtRequest)
        .pipe(
          finalize(() => this.paymentSubmitting.set(false)),
          takeUntil(this.destroy$),
        )
        .subscribe({
          next: () => {
            this.onClosePaymentFormDialog();
            this.service.customerDebtChange.next();
            this.debtDialog().refreshVisibleDetails();
          },
        });
    } else if (this.paymentFormMode() === 'validation') {
      this.service
        .createValidationPayment(customer.customerId, event.request)
        .pipe(
          finalize(() => this.paymentSubmitting.set(false)),
          takeUntil(this.destroy$),
        )
        .subscribe({
          next: () => {
            this.onClosePaymentFormDialog();
            this.debtDialog().refreshVisibleDetails();
          },
        });
    }
  }

  onViewInvoicePaymentHistory(invoice: CustomerInvoiceDebt): void {
    const customer = this.selectedCustomer();
    this.paymentHistoryCustomerId.set(customer?.customerId ?? '');
    this.paymentHistoryInvoiceId.set(invoice.invoiceId);
    this.paymentHistoryVisible.set(true);
  }

  onClosePaymentHistoryDialog(): void {
    this.paymentHistoryVisible.set(false);
    this.paymentHistoryCustomerId.set('');
    this.paymentHistoryInvoiceId.set(null);
  }

  onViewInvoicePdf(invoice: CustomerInvoiceDebt): void {
    const config: PdfViewerConfig = {
      url: `/api/reports/invoices/${invoice.invoiceId}/pdf`,
      title: `Factura #${invoice.invoiceNumber}`,
      fileName: `factura-${invoice.invoiceNumber}.pdf`,
    };
    this.pdfViewerService.open(config);
  }

  private loadCustomers(): void {
    const params: ReceivablesSearchParams = {
      page: Math.floor(this.first() / this.rows()),
      size: this.rows(),
    };
    if (this.searchTerm()) {
      params.search = this.searchTerm();
    }
    if (this.sortField() && this.sortOrder() !== 0) {
      params.sort = `${this.sortField()},${this.sortOrder() === 1 ? 'asc' : 'desc'}`;
    }
    this.service.searchCustomersWithDebt(params).pipe(takeUntil(this.destroy$)).subscribe();
  }
}
