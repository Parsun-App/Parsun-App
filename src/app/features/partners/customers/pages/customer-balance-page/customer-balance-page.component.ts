import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { NavigationHistoryService } from '@core/navigation/navigation-history.service';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CustomerList } from '@features/partners/customers/models/interfaces/customer-list.interface';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { PopoverModule } from 'primeng/popover';
import { MultiSelectComponent } from '@shared/components/ui/selection/multi-select/multi-select.component';
import { TooltipModule } from 'primeng/tooltip';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { CustomerBalanceApiService } from '@features/partners/customers/services/api/customer-balance-api.service';
import { CustomerApiService } from '@features/partners/customers/services/api/customer-api.service';
import { CustomerBalanceResponse } from '@features/partners/customers/models/interfaces/customer-balance.interface';
import { CustomerPermission } from '@features/partners/customers/permissions';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import {
  AddBalanceDialogComponent,
  AddBalanceSubmission,
} from '@shared/components/ui/add-balance-dialog/add-balance-dialog.component';
import { BalanceTransactionResponse } from '@features/partners/customers/models/interfaces/balance-transaction.interface';
import { BalanceSummaryCardComponent } from '@features/partners/customers/components/balance-summary-card/balance-summary-card.component';
import { BalanceTransactionsTableComponent } from '@features/partners/customers/components/balance-transactions-table/balance-transactions-table.component';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';
import { InvoiceApiService } from '@features/sales/invoices/services/api/invoice-api.service';
import { InvoiceList } from '@features/sales/invoices/models/interfaces/invoice-list.interface';
import { InvoiceDetails } from '@features/sales/invoices/models/interfaces/invoice-details.interface';
import { ReceivablesApiService } from '@features/finance/treasury/receivables/services/api/receivables-api.service';
import { PendingPayment } from '@features/finance/treasury/receivables/models/interfaces/pending-payment.interface';
import { InvoiceStatus } from '@features/sales/invoices/models/enums/invoice-status.enum';
import {
  catchError,
  distinctUntilChanged,
  forkJoin,
  map,
  of,
  shareReplay,
  Subscription,
  switchMap,
} from 'rxjs';

interface BalanceTransactionFilters {
  dateFrom: Date | null;
  dateTo: Date | null;
  types: string[];
  number: string;
  reference: string;
  amount: number | null;
}

const EMPTY_FILTERS: BalanceTransactionFilters = {
  dateFrom: null,
  dateTo: null,
  types: [],
  number: '',
  reference: '',
  amount: null,
};

import { ListFilterComponent } from '@shared/components/list/list-filter/list-filter.component';
import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { BackButtonComponent } from '@shared/components/ui/back-button/back-button.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
@Component({
  selector: 'app-customer-balance-page',
  standalone: true,
  imports: [
    DateInputComponent,
    BackButtonComponent,
    PanelCardComponent,
    ListFilterComponent,
    TranslateOptionsPipe,
    TranslatePipe,
    CommonModule,
    FormsModule,
    PageHeaderComponent,
    ButtonModule,
    InputNumberModule,
    InputTextModule,
    PopoverModule,
    MultiSelectComponent,
    TooltipModule,
    BalanceSummaryCardComponent,
    BalanceTransactionsTableComponent,
    AddBalanceDialogComponent,
    PermissionDirective,
  ],
  templateUrl: './customer-balance-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerBalancePageComponent implements OnInit {
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly selection = inject(RecordSelectionService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private customerRequests = new Subscription();
  private readonly customerId = signal<string | null>(null);
  private readonly router = inject(Router);
  private readonly balanceApi = inject(CustomerBalanceApiService);
  private readonly customerApi = inject(CustomerApiService);
  private readonly invoiceApi = inject(InvoiceApiService);
  private readonly receivablesApi = inject(ReceivablesApiService);
  private readonly messageService = inject(MessageService);
  protected readonly CustomerPermission = CustomerPermission;

  readonly customerName = signal('');
  readonly customerAlias = signal('');
  readonly balance = signal<CustomerBalanceResponse | null>(null);
  readonly pendingBalance = signal(0);
  readonly exceededCredit = signal(0);
  private readonly allTransactions = signal<BalanceTransactionResponse[]>([]);
  readonly transactionsLoading = signal(false);
  readonly showAddBalanceDialog = signal(false);
  readonly addingBalance = signal(false);
  readonly page = signal(0);
  readonly pageSize = signal(10);
  readonly filterDateFrom = signal<Date | null>(null);
  readonly filterDateTo = signal<Date | null>(null);
  readonly filterTypes = signal<string[]>([]);
  readonly filterNumber = signal('');
  readonly filterReference = signal('');
  readonly filterAmount = signal<number | null>(null);
  private readonly appliedFilters = signal<BalanceTransactionFilters>({ ...EMPTY_FILTERS });
  readonly transactionTypeOptions = [
    { label: 'partners.customers.advancePayment', value: 'ADVANCED' },
    { label: 'partners.customers.return', value: 'RETURNS' },
    { label: 'partners.customers.payment', value: 'PAYMENTS' },
    { label: 'partners.customers.invoice', value: 'INVOICES' },
    { label: 'partners.customers.refund', value: 'REFUND' },
    { label: 'partners.customers.creditNote', value: 'CREDIT_NOTE' },
    { label: 'partners.customers.debitNote', value: 'DEBIT_NOTE' },
    { label: 'partners.customers.addedBalance', value: 'MANUAL' },
  ];
  readonly activeFilterCount = computed(() => {
    const filters = this.appliedFilters();
    let count = 0;
    if (filters.dateFrom) count++;
    if (filters.dateTo) count++;
    if (filters.types.length > 0) count++;
    if (filters.number) count++;
    if (filters.reference) count++;
    if (filters.amount !== null) count++;
    return count;
  });
  private readonly filteredTransactions = computed(() => {
    const filters = this.appliedFilters();
    const number = filters.number.trim().toLocaleLowerCase();
    const reference = filters.reference.trim().toLocaleLowerCase();
    const dateFrom = filters.dateFrom ? this.startOfDay(filters.dateFrom) : null;
    const dateTo = filters.dateTo ? this.endOfDay(filters.dateTo) : null;

    return this.allTransactions().filter((transaction) => {
      const transactionDate = new Date(transaction.createdAt).getTime();
      const matchesDateFrom = dateFrom === null || transactionDate >= dateFrom;
      const matchesDateTo = dateTo === null || transactionDate <= dateTo;
      const matchesType = filters.types.length === 0 || filters.types.includes(transaction.type);
      const matchesNumber =
        !number || (transaction.number ?? '').toLocaleLowerCase().includes(number);
      const matchesReference =
        !reference || (transaction.referenceNumber ?? '').toLocaleLowerCase().includes(reference);
      const matchesAmount =
        filters.amount === null ||
        Math.abs(Math.abs(transaction.amount) - Math.abs(filters.amount)) < 0.005;

      return (
        matchesDateFrom &&
        matchesDateTo &&
        matchesType &&
        matchesNumber &&
        matchesReference &&
        matchesAmount
      );
    });
  });
  readonly totalRecords = computed(() => this.filteredTransactions().length);
  readonly transactions = computed(() => {
    const first = this.page() * this.pageSize();
    return this.filteredTransactions().slice(first, first + this.pageSize());
  });

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.customerRequests.unsubscribe());
    this.route.paramMap
      .pipe(
        map((params) => params.get('id')),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((customerId) => {
        this.customerRequests.unsubscribe();
        this.customerRequests = new Subscription();
        this.customerId.set(customerId);
        this.customerName.set('');
        this.customerAlias.set('');
        this.balance.set(null);
        this.pendingBalance.set(0);
        this.exceededCredit.set(0);
        this.allTransactions.set([]);
        this.clearFilters();
        if (!customerId) {
          void this.router.navigate(['/partners/customers']);
          return;
        }
        this.customerRequests.add(this.loadCustomerInfo(customerId));
        this.customerRequests.add(this.loadAccountStatement(customerId));
        this.customerRequests.add(this.loadCreditStatus(customerId));
      });
  }

  openCustomerPicker(): void {
    this.selection.open('/partners/customers', {
      title: 'shared.customer',
      onConfirm: (items) => {
        const customer = items[0]?.data as CustomerList | undefined;
        if (customer) this.onCustomerSelected(customer);
      },
    });
  }

  onCustomerSelected(customer: CustomerList): void {
    void this.router.navigate(['/partners/customers', customer.id, 'balance']);
  }

  private loadCreditStatus(id: string): Subscription {
    return this.receivablesApi.getCreditStatus(id).subscribe({
      next: (status) => {
        const pending = Number(status.pendingBalance ?? 0);
        const balance = Number(status.customerBalance ?? 0);
        const exceeded = Math.max(0, Number((pending - status.creditLimit - balance).toFixed(2)));
        this.exceededCredit.set(exceeded);
      },
      error: () => this.exceededCredit.set(0),
    });
  }

  private loadCustomerInfo(id: string): Subscription {
    return this.customerApi.getById(id).subscribe({
      next: (customer) => {
        this.customerName.set(customer.legalName);
        this.customerAlias.set(customer.alias ?? '');
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cargar la información del cliente.',
          life: 5000,
        });
      },
    });
  }

  private loadAccountStatement(id: string): Subscription {
    this.transactionsLoading.set(true);
    const invoices$ = this.invoiceApi.getAll({ customerId: id, page: 0, size: 100 }).pipe(
      map((response) => response.content),
      catchError(() => of([])),
      shareReplay(1),
    );
    const invoiceDetails$ = invoices$.pipe(
      switchMap((invoices) =>
        invoices.length
          ? forkJoin(
              invoices.map((invoice) =>
                this.invoiceApi.getById(invoice.id).pipe(
                  map((details) => ({ invoice, details })),
                  catchError(() => of(null)),
                ),
              ),
            )
          : of([]),
      ),
      map((items) =>
        items.filter(
          (item): item is { invoice: InvoiceList; details: InvoiceDetails } => item !== null,
        ),
      ),
    );
    return forkJoin({
      balance: this.balanceApi.getBalance(id).pipe(catchError(() => of(null))),
      balanceTransactions: this.balanceApi
        .getTransactions(id, 0, 100)
        .pipe(catchError(() => of(this.emptyPage<BalanceTransactionResponse>()))),
      invoices: invoices$,
      invoiceDetails: invoiceDetails$,
      payments: this.receivablesApi
        .getCustomerPaymentHistory(id, { page: 0, size: 100 })
        .pipe(catchError(() => of(this.emptyPage<PendingPayment>()))),
    }).subscribe({
      next: ({ balance, balanceTransactions, invoices, invoiceDetails, payments }) => {
        this.balance.set(balance);
        this.pendingBalance.set(
          invoices
            .filter(
              (invoice) =>
                invoice.status === InvoiceStatus.PENDING_PAYMENT ||
                invoice.status === InvoiceStatus.PARTIALLY_PAID,
            )
            .reduce((total, invoice) => total + Math.max(0, invoice.total - invoice.paidAmount), 0),
        );

        const invoiceMovements: BalanceTransactionResponse[] = invoices
          .filter(
            (invoice) =>
              invoice.status !== InvoiceStatus.DRAFT && invoice.status !== InvoiceStatus.CANCELLED,
          )
          .map((invoice) => ({
            id: invoice.id,
            customerId: id,
            type: 'INVOICES',
            amount: invoice.subtotal,
            referenceType: 'INVOICES',
            referenceId: invoice.id,
            number: invoice.invoiceNumber,
            referenceNumber: invoice.statusLabel,
            createdBy: '',
            createdAt: invoice.createdAt,
          }));

        const paymentMovements: BalanceTransactionResponse[] = payments.content
          .filter((payment) => payment.status === 'APPLIED')
          .map((payment) => ({
            id: payment.id,
            customerId: id,
            type: 'PAYMENTS',
            amount: -Math.abs(payment.amount),
            referenceType: 'PAYMENTS',
            referenceId: payment.id,
            number: payment.paymentNumber,
            referenceNumber: payment.invoiceNumber,
            createdBy: '',
            createdAt: payment.createdAt,
          }));

        const flatNotes = invoiceDetails.flatMap(({ invoice, details }) =>
          (details.notesList ?? [])
            .filter((note) => note.type === 'CREDIT' || note.type === 'DEBIT')
            .map((note) => ({ note, invoiceNumber: invoice.invoiceNumber })),
        );

        const creditNoteMovements: BalanceTransactionResponse[] = flatNotes
          .filter(({ note }) => note.type === 'CREDIT')
          .map(({ note, invoiceNumber }) => ({
            id: note.id,
            customerId: id,
            type: 'CREDIT_NOTE',
            amount: -Math.abs(note.amount),
            referenceType: 'CREDIT_NOTE',
            referenceId: note.id,
            number: note.noteNumber,
            referenceNumber: invoiceNumber,
            createdBy: '',
            createdAt: note.applicationDate,
          }));

        const debitNoteMovements: BalanceTransactionResponse[] = flatNotes
          .filter(({ note }) => note.type === 'DEBIT')
          .map(({ note, invoiceNumber }) => ({
            id: note.id,
            customerId: id,
            type: 'DEBIT_NOTE',
            amount: Math.abs(note.amount),
            referenceType: 'DEBIT_NOTE',
            referenceId: note.id,
            number: note.noteNumber,
            referenceNumber: invoiceNumber,
            createdBy: '',
            createdAt: note.applicationDate,
          }));

        const returnMovements: BalanceTransactionResponse[] = invoiceDetails.flatMap(
          ({ invoice, details }) =>
            (details.returns ?? []).map((customerReturn) => ({
              id: customerReturn.id,
              customerId: id,
              type: 'RETURNS',
              amount: -Math.abs(customerReturn.total),
              referenceType: 'RETURNS',
              referenceId: customerReturn.id,
              number: customerReturn.returnNumber,
              referenceNumber: invoice.invoiceNumber,
              createdBy: '',
              createdAt: customerReturn.createdAt,
            })),
        );

        const independentBalanceMovements = balanceTransactions.content.filter(
          (transaction) =>
            transaction.type === 'ADVANCED' ||
            transaction.type === 'REFUND' ||
            transaction.type === 'MANUAL',
        );

        this.allTransactions.set(
          [
            ...invoiceMovements,
            ...paymentMovements,
            ...creditNoteMovements,
            ...debitNoteMovements,
            ...returnMovements,
            ...independentBalanceMovements,
          ].sort(
            (left, right) =>
              new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
          ),
        );
        this.page.set(0);
        this.transactionsLoading.set(false);
      },
      error: () => {
        this.transactionsLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cargar el estado de cuenta del cliente.',
          life: 5000,
        });
      },
    });
  }

  private emptyPage<T>(): PagedResponse<T> {
    return {
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: 0,
      number: 0,
      first: true,
      last: true,
      empty: true,
    };
  }

  onPageChange(event: { first: number; rows: number }): void {
    this.page.set(Math.floor(event.first / event.rows));
    this.pageSize.set(event.rows);
  }

  applyFilters(): void {
    this.appliedFilters.set({
      dateFrom: this.filterDateFrom(),
      dateTo: this.filterDateTo(),
      types: this.filterTypes(),
      number: this.filterNumber(),
      reference: this.filterReference(),
      amount: this.filterAmount(),
    });
    this.page.set(0);
  }

  clearFilters(): void {
    this.filterDateFrom.set(null);
    this.filterDateTo.set(null);
    this.filterTypes.set([]);
    this.filterNumber.set('');
    this.filterReference.set('');
    this.filterAmount.set(null);
    this.appliedFilters.set({ ...EMPTY_FILTERS });
    this.page.set(0);
  }

  private startOfDay(date: Date): number {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  }

  private endOfDay(date: Date): number {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999).getTime();
  }

  onAddBalance(): void {
    this.showAddBalanceDialog.set(true);
  }

  onAddBalanceVisibleChange(visible: boolean): void {
    this.showAddBalanceDialog.set(visible);
    if (!visible) this.addingBalance.set(false);
  }

  onAddBalanceSubmitted(event: AddBalanceSubmission): void {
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
          this.balance.set(response);
          this.showAddBalanceDialog.set(false);
          this.addingBalance.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Éxito',
            detail: `Se agregaron $${Number(event.amount).toFixed(2)} al saldo del cliente`,
            life: 5000,
          });
          this.loadAccountStatement(customerId);
        },
        error: () => {
          this.addingBalance.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Error al agregar el saldo del cliente. Por favor, intente nuevamente.',
            life: 5000,
          });
        },
      });
  }

  onBack(): void {
    const customerId = this.customerId();
    if (customerId) {
      this.navigationHistory.back(['/partners/customers', customerId]);
    } else {
      this.navigationHistory.back(['/partners/customers']);
    }
  }
}
