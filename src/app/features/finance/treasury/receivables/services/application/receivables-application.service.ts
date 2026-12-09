import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import { Injectable, inject, signal, computed } from '@angular/core';
import {
  Observable,
  Subject,
  tap,
  catchError,
  finalize,
  of,
  concat,
  switchMap,
  expand,
  forkJoin,
  map,
  reduce,
  EMPTY,
  throwError,
  toArray,
} from 'rxjs';
import { MessageService } from 'primeng/api';
import { AuthService } from '@features/platform/auth/services/application/auth-application.service';
import {
  ReceivablesApiService,
  ReceivablesSearchParams,
} from '@features/finance/treasury/receivables/services/api/receivables-api.service';
import { RECEIVABLES_ERROR_MESSAGES } from '@features/finance/treasury/receivables/messages/error-messages';
import { RECEIVABLES_SUCCESS_MESSAGES } from '@features/finance/treasury/receivables/messages/success-messages';
import { GlobalDebtSummary } from '@features/finance/treasury/receivables/models/interfaces/global-debt-summary.interface';
import { CustomerDebtList } from '@features/finance/treasury/receivables/models/interfaces/customer-debt-list.interface';
import { CustomerDebtSummary } from '@features/finance/treasury/receivables/models/interfaces/customer-debt-summary.interface';
import { CustomerInvoiceDebt } from '@features/finance/treasury/receivables/models/interfaces/customer-invoice-debt.interface';
import { PendingPayment } from '@features/finance/treasury/receivables/models/interfaces/pending-payment.interface';
import {
  PaymentResult,
  BulkPaymentResult,
} from '@features/finance/treasury/receivables/models/interfaces/payment-result.interface';
import {
  CreatePaymentRequest,
  CreatedPaymentResponse,
  PayInvoiceRequest,
  PayCustomerDebtRequest,
  PayPartialDebtRequest,
} from '@features/finance/treasury/receivables/models/interfaces/payment-request.interface';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';
import { InvoiceApiService } from '@features/sales/invoices/invoices/services/api/invoice-api.service';

@Injectable({ providedIn: 'root' })
export class ReceivablesApplicationService {
  private readonly invoiceApi = inject(InvoiceApiService);
  private readonly api = inject(ReceivablesApiService);
  private readonly messageService = inject(MessageService);
  private readonly authService = inject(AuthService);

  readonly globalSummary = signal<GlobalDebtSummary | null>(null);
  readonly customers = signal<CustomerDebtList[]>([]);
  readonly currentCustomer = signal<CustomerDebtSummary | null>(null);
  readonly customerInvoices = signal<CustomerInvoiceDebt[]>([]);
  readonly pendingPayments = signal<PendingPayment[]>([]);
  readonly rejectedPayments = signal<PendingPayment[]>([]);
  readonly merchantPayments = signal<PendingPayment[]>([]);
  readonly allPayments = signal<PendingPayment[]>([]);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  readonly totalCustomers = signal(0);
  readonly totalPendingPayments = signal(0);
  readonly totalPaymentHistory = signal(0);
  readonly totalMerchantPayments = signal(0);
  readonly totalAllPayments = signal(0);
  readonly totalCustomerInvoices = signal(0);

  readonly customerDebtChange = new Subject<void>();
  readonly pendingPaymentsChange = new Subject<void>();

  readonly isAdmin = computed(() =>
    this.authService.hasPermission(BusinessModule.FINANCE_RECEIVABLES, 'EXECUTE'),
  );
  readonly isMerchant = computed(() => !this.isAdmin());

  loadGlobalSummary(): Observable<GlobalDebtSummary | null> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getGlobalSummary().pipe(
      tap({
        next: (summary) => {
          this.globalSummary.set({
            ...summary,
            overdueDebt: summary.overdueDebt ?? 0,
            overdueInvoicesCount: summary.overdueInvoicesCount ?? 0,
            overdueCustomersCount: summary.overdueCustomersCount ?? 0,
            currentDebt: summary.currentDebt ?? 0,
            currentInvoicesCount: summary.currentInvoicesCount ?? 0,
            currentCustomersCount: summary.currentCustomersCount ?? 0,
          });
          this.loadDueBreakdown();
        },
        error: () => {
          this.error.set(RECEIVABLES_ERROR_MESSAGES.LOAD_GLOBAL_SUMMARY_FAILED);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: RECEIVABLES_ERROR_MESSAGES.LOAD_GLOBAL_SUMMARY_FAILED,
            life: 5000,
          });
        },
      }),
      catchError(() => of(null)),
      finalize(() => this.loading.set(false)),
    );
  }

  private loadDueBreakdown(): void {
    forkJoin({
      overdue: this.loadInvoiceDueTotals('OVERDUE'),
      current: this.loadInvoiceDueTotals('CURRENT'),
    })
      .pipe(catchError(() => of(null)))
      .subscribe((result) => {
        if (!result) return;
        this.globalSummary.update((summary) =>
          summary
            ? {
                ...summary,
                overdueDebt: result.overdue.amount,
                overdueInvoicesCount: result.overdue.count,
                overdueCustomersCount: result.overdue.customers,
                currentDebt: result.current.amount,
                currentInvoicesCount: result.current.count,
                currentCustomersCount: result.current.customers,
              }
            : summary,
        );
      });
  }

  private loadInvoiceDueTotals(
    dueStatus: 'OVERDUE' | 'CURRENT',
  ): Observable<{ amount: number; count: number; customers: number }> {
    return this.invoiceApi
      .getAll({ dueStatus, page: 0, size: 100 })
      .pipe(
        expand((page) =>
          page.number + 1 < page.totalPages
            ? this.invoiceApi.getAll({ dueStatus, page: page.number + 1, size: 100 })
            : EMPTY,
        ),
        reduce(
          (acc, page) => {
            for (const invoice of page.content) {
              const balance = Math.max(
                0,
                invoice.total - invoice.paidAmount - invoice.creditApplied - invoice.debitApplied,
              );
              acc.amount += balance;
              acc.customerIds.add(invoice.customerId);
            }
            acc.count = page.totalElements;
            return acc;
          },
          { amount: 0, count: 0, customerIds: new Set<string>() },
        ),
        map(({ amount, count, customerIds }) => ({
          amount,
          count,
          customers: customerIds.size,
        })),
      );
  }

  searchCustomersWithDebt(
    params?: ReceivablesSearchParams,
  ): Observable<PagedResponse<CustomerDebtList> | null> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.searchCustomersWithDebt(params).pipe(
      tap({
        next: (res) => {
          this.customers.set(res.content ?? []);
          this.totalCustomers.set(res.totalElements ?? 0);
        },
        error: () => {
          this.error.set(RECEIVABLES_ERROR_MESSAGES.SEARCH_CUSTOMERS_FAILED);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: RECEIVABLES_ERROR_MESSAGES.SEARCH_CUSTOMERS_FAILED,
            life: 5000,
          });
        },
      }),
      catchError(() => of(null)),
      finalize(() => this.loading.set(false)),
    );
  }

  loadCustomerDebt(customerId: string): Observable<CustomerDebtSummary | null> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getCustomerDebt(customerId).pipe(
      tap({
        next: (summary) => this.currentCustomer.set(summary),
        error: () => {
          this.error.set(RECEIVABLES_ERROR_MESSAGES.LOAD_CUSTOMER_DEBT_FAILED);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: RECEIVABLES_ERROR_MESSAGES.LOAD_CUSTOMER_DEBT_FAILED,
            life: 5000,
          });
        },
      }),
      catchError(() => of(null)),
      finalize(() => this.loading.set(false)),
    );
  }

  loadCustomerInvoices(
    customerId: string,
    params?: ReceivablesSearchParams,
  ): Observable<PagedResponse<CustomerInvoiceDebt> | null> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getCustomerInvoices(customerId, params).pipe(
      tap({
        next: (res) => {
          this.customerInvoices.set(res.content ?? []);
          this.totalCustomerInvoices.set(res.totalElements ?? 0);
        },
        error: () => {
          this.error.set(RECEIVABLES_ERROR_MESSAGES.LOAD_CUSTOMER_INVOICES_FAILED);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: RECEIVABLES_ERROR_MESSAGES.LOAD_CUSTOMER_INVOICES_FAILED,
            life: 5000,
          });
        },
      }),
      catchError(() => of(null)),
      finalize(() => this.loading.set(false)),
    );
  }

  payInvoice(invoiceId: string, request: PayInvoiceRequest): Observable<PaymentResult | null> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.payInvoice(invoiceId, request).pipe(
      tap({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Éxito',
            detail: 'Factura pagada exitosamente',
            life: 3000,
          });
        },
        error: () => {
          this.error.set(RECEIVABLES_ERROR_MESSAGES.PAY_INVOICE_FAILED);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: RECEIVABLES_ERROR_MESSAGES.PAY_INVOICE_FAILED,
            life: 5000,
          });
        },
      }),
      catchError(() => of(null)),
      finalize(() => this.loading.set(false)),
    );
  }

  payAllCustomerDebt(
    customerId: string,
    request: PayCustomerDebtRequest,
  ): Observable<BulkPaymentResult | null> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.payAllCustomerDebt(customerId, request).pipe(
      tap({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Éxito',
            detail: 'Deuda total pagada exitosamente',
            life: 3000,
          });
        },
        error: () => {
          this.error.set(RECEIVABLES_ERROR_MESSAGES.PAY_ALL_DEBT_FAILED);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: RECEIVABLES_ERROR_MESSAGES.PAY_ALL_DEBT_FAILED,
            life: 5000,
          });
        },
      }),
      catchError(() => of(null)),
      finalize(() => this.loading.set(false)),
    );
  }

  payPartialDebt(
    customerId: string,
    request: PayPartialDebtRequest,
  ): Observable<BulkPaymentResult | null> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.payPartialDebt(customerId, request).pipe(
      tap({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Éxito',
            detail: 'Pago parcial procesado exitosamente',
            life: 3000,
          });
        },
        error: () => {
          this.error.set(RECEIVABLES_ERROR_MESSAGES.PAY_PARTIAL_DEBT_FAILED);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: RECEIVABLES_ERROR_MESSAGES.PAY_PARTIAL_DEBT_FAILED,
            life: 5000,
          });
        },
      }),
      catchError(() => of(null)),
      finalize(() => this.loading.set(false)),
    );
  }

  createPayment(request: CreatePaymentRequest): Observable<CreatedPaymentResponse | null> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.createPayment(request).pipe(
      tap({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Éxito',
            detail: RECEIVABLES_SUCCESS_MESSAGES.PAYMENT_REGISTERED_FOR_VALIDATION,
            life: 4000,
          });
          this.pendingPaymentsChange.next();
          this.customerDebtChange.next();
        },
        error: () => {
          this.error.set(RECEIVABLES_ERROR_MESSAGES.CREATE_PAYMENT_FAILED);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: RECEIVABLES_ERROR_MESSAGES.CREATE_PAYMENT_FAILED,
            life: 5000,
          });
        },
      }),
      catchError(() => of(null)),
      finalize(() => this.loading.set(false)),
    );
  }

  createValidationPayment(
    customerId: string,
    request: PayInvoiceRequest,
  ): Observable<CreatedPaymentResponse[] | null> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getCustomerInvoices(customerId, { page: 0, size: 100 }).pipe(
      switchMap((response) => {
        const plans = this.planValidationPayments(response.content ?? [], request.amount ?? 0);
        if (plans.length === 0) {
          return throwError(() => new Error(RECEIVABLES_ERROR_MESSAGES.CREATE_PAYMENT_FAILED));
        }
        return concat(
          ...plans.map((plan) =>
            this.api.createPayment({
              customerId,
              targetInvoiceId: plan.invoiceId,
              status: 'PENDING',
              amount: plan.amount,
              paymentMethodId: request.paymentMethodId,
              ...(request.referenceNumber ? { referenceNumber: request.referenceNumber } : {}),
              paymentDate: request.paymentDate,
            }),
          ),
        ).pipe(toArray());
      }),
      tap({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Éxito',
            detail: RECEIVABLES_SUCCESS_MESSAGES.PAYMENT_REGISTERED_FOR_VALIDATION,
            life: 4000,
          });
          this.pendingPaymentsChange.next();
          this.customerDebtChange.next();
        },
        error: () => {
          this.error.set(RECEIVABLES_ERROR_MESSAGES.CREATE_PAYMENT_FAILED);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: RECEIVABLES_ERROR_MESSAGES.CREATE_PAYMENT_FAILED,
            life: 5000,
          });
        },
      }),
      catchError(() => of(null)),
      finalize(() => this.loading.set(false)),
    );
  }

  private planValidationPayments(
    invoices: CustomerInvoiceDebt[],
    amount: number,
  ): { invoiceId: string; amount: number }[] {
    const ordered = [...invoices]
      .filter((invoice) => invoice.realBalance > 0)
      .sort((a, b) => (a.dueDate ?? a.invoiceDate).localeCompare(b.dueDate ?? b.invoiceDate));

    const plans: { invoiceId: string; amount: number }[] = [];
    let remaining = amount;

    for (const invoice of ordered) {
      if (remaining <= 0) break;
      const allocated = Math.min(remaining, invoice.realBalance);
      plans.push({
        invoiceId: invoice.invoiceId,
        amount: Number(allocated.toFixed(2)),
      });
      remaining -= allocated;
    }

    return plans;
  }

  loadPendingPayments(
    params?: ReceivablesSearchParams,
  ): Observable<PagedResponse<PendingPayment> | null> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getPendingPayments(params).pipe(
      tap({
        next: (res) => {
          this.pendingPayments.set(res.content ?? []);
          this.totalPendingPayments.set(res.totalElements ?? 0);
        },
        error: () => {
          this.error.set(RECEIVABLES_ERROR_MESSAGES.LOAD_PENDING_PAYMENTS_FAILED);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: RECEIVABLES_ERROR_MESSAGES.LOAD_PENDING_PAYMENTS_FAILED,
            life: 5000,
          });
        },
      }),
      catchError(() => of(null)),
      finalize(() => this.loading.set(false)),
    );
  }

  loadRejectedPayments(
    params?: ReceivablesSearchParams,
  ): Observable<PagedResponse<PendingPayment> | null> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getPaymentHistory(params).pipe(
      tap({
        next: (res) => {
          this.rejectedPayments.set(res.content ?? []);
        },
        error: () => {
          this.error.set(RECEIVABLES_ERROR_MESSAGES.LOAD_PAYMENT_HISTORY_FAILED);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: RECEIVABLES_ERROR_MESSAGES.LOAD_PAYMENT_HISTORY_FAILED,
            life: 5000,
          });
        },
      }),
      catchError(() => of(null)),
      finalize(() => this.loading.set(false)),
    );
  }

  loadMerchantPayments(
    params?: ReceivablesSearchParams,
  ): Observable<PagedResponse<PendingPayment> | null> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getPaymentHistory(params).pipe(
      tap({
        next: (res) => {
          this.merchantPayments.set(res.content ?? []);
          this.totalMerchantPayments.set(res.totalElements ?? 0);
        },
        error: () => {
          this.error.set(RECEIVABLES_ERROR_MESSAGES.LOAD_MERCHANT_PAYMENTS_FAILED);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: RECEIVABLES_ERROR_MESSAGES.LOAD_MERCHANT_PAYMENTS_FAILED,
            life: 5000,
          });
        },
      }),
      catchError(() => of(null)),
      finalize(() => this.loading.set(false)),
    );
  }

  loadAllPayments(
    params?: ReceivablesSearchParams,
  ): Observable<PagedResponse<PendingPayment> | null> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getPaymentHistory(params).pipe(
      tap({
        next: (res) => {
          this.allPayments.set(res.content ?? []);
          this.totalAllPayments.set(res.totalElements ?? 0);
        },
        error: () => {
          this.error.set(RECEIVABLES_ERROR_MESSAGES.LOAD_ALL_PAYMENTS_FAILED);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: RECEIVABLES_ERROR_MESSAGES.LOAD_ALL_PAYMENTS_FAILED,
            life: 5000,
          });
        },
      }),
      catchError(() => of(null)),
      finalize(() => this.loading.set(false)),
    );
  }

  clearCurrentCustomer(): void {
    this.currentCustomer.set(null);
    this.customerInvoices.set([]);
    this.totalCustomerInvoices.set(0);
  }

  clearError(): void {
    this.error.set(null);
  }
}
