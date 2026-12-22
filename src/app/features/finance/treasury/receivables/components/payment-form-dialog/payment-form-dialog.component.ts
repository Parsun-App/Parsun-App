import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { DatePickerModule } from 'primeng/datepicker';
import { FileUploadModule, FileSelectEvent } from 'primeng/fileupload';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
import { SubmitButtonComponent } from '@shared/components/ui/submit-button/submit-button.component';
import { LanguageService } from '@core/i18n/language.service';
import { TranslationService } from '@core/i18n/translation.service';
import { LocalizedCurrencyPipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PaymentMethodApiService } from '@features/finance/treasury/payment-methods/services/api/payment-method-api.service';
import { ReceivablePermission } from '@features/finance/treasury/receivables/permissions';
import { CustomerInvoiceDebt } from '@features/finance/treasury/receivables/models/interfaces/customer-invoice-debt.interface';
import {
  PayCustomerDebtRequest,
  PayInvoiceRequest,
  PayPartialDebtRequest,
  PaymentSplitRequest,
} from '@features/finance/treasury/receivables/models/interfaces/payment-request.interface';

export type PaymentFormMode = 'single' | 'all' | 'partial' | 'validation';

export interface PaymentSubmitEvent {
  request: PayInvoiceRequest | PayCustomerDebtRequest | PayPartialDebtRequest;
}

export interface PaymentMethodOption {
  label: string;
  value: string;
}

interface MethodSplitDraft {
  key: number;
  paymentMethodId: string | null;
  amount: number;
  reference: string;
  file: File | null;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-payment-form-dialog',
  standalone: true,
  imports: [
    SubmitButtonComponent,
    CancelButtonComponent,
    TranslatePipe,
    LocalizedCurrencyPipe,
    ModalComponent,
    ButtonModule,
    InputNumberModule,
    SelectModule,
    InputTextModule,
    DatePickerModule,
    FileUploadModule,
    FormsModule,
    ToggleSwitchModule,
  ],
  templateUrl: './payment-form-dialog.component.html',
})
export class PaymentFormDialogComponent implements OnInit {
  readonly locale = inject(LanguageService).locale;

  private paymentMethodApi = inject(PaymentMethodApiService);
  private translations = inject(TranslationService);

  readonly visible = input.required<boolean>();
  readonly mode = input.required<PaymentFormMode>();
  readonly invoice = input<CustomerInvoiceDebt | null>(null);
  readonly customerId = input<string>('');
  readonly customerName = input<string>('');
  readonly totalDebt = input<number>(0);
  readonly customerBalance = input<number>(0);

  readonly close = output<void>();
  readonly submit = output<PaymentSubmitEvent>();
  readonly submitting = output<boolean>();

  protected readonly loading = signal(false);
  protected readonly paymentMethods = signal<PaymentMethodOption[]>([]);
  protected readonly paymentDate = signal<Date | null>(new Date());
  protected readonly notes = signal('');
  protected readonly useBalance = signal(false);
  protected readonly balanceAmount = signal(0);
  protected readonly methodSplits = signal<MethodSplitDraft[]>([]);
  protected readonly nextKey = signal(1);
  protected readonly maxDate = new Date();

  protected readonly title = computed(() => {
    switch (this.mode()) {
      case 'single':
        return this.translations.t('finance.treasury.receivables.paymentForInvoice', {
          number: this.invoice()?.invoiceNumber || '',
        });
      case 'all':
        return this.translations.t('finance.treasury.receivables.payCustomerDebt');
      case 'partial':
        return this.translations.t('finance.treasury.receivables.partialPaymentForCustomer');
      case 'validation':
        return this.translations.t('finance.treasury.receivables.paymentWithValidationForCustomer');
      default:
        return 'Registrar Pago';
    }
  });

  protected readonly debtTotal = computed(() => {
    if (this.mode() === 'single') {
      return this.invoiceAvailableBalance(this.invoice());
    }
    return this.totalDebt();
  });

  protected readonly totalAssigned = computed(
    () =>
      Math.round(
        this.methodSplits()
          .filter((split) => split.amount > 0)
          .reduce((sum, split) => sum + split.amount, 0) * 100,
      ) / 100,
  );

  protected readonly totalPayment = computed(
    () =>
      Math.round((this.totalAssigned() + (this.useBalance() ? this.balanceAmount() : 0)) * 100) /
      100,
  );

  protected readonly amountToPay = computed(() =>
    Math.max(
      0,
      Math.round((this.debtTotal() - (this.useBalance() ? this.balanceAmount() : 0)) * 100) / 100,
    ),
  );

  protected readonly fullyCoveredByBalance = computed(
    () =>
      this.useBalance() && this.debtTotal() > 0 && this.balanceAmount() >= this.debtTotal() - 0.005,
  );

  protected readonly maxBalance = computed(() =>
    Math.min(Math.max(this.customerBalance(), 0), Math.max(this.debtTotal(), 0)),
  );

  protected readonly canAddMethodSplit = computed(
    () => !this.fullyCoveredByBalance() && this.totalPayment() < this.debtTotal() - 0.005,
  );

  protected readonly missingRequirements = computed<string[]>(() => {
    const missing: string[] = [];
    const total = this.totalPayment();
    if (!Number.isFinite(total) || total <= 0) {
      missing.push('Indica un monto a pagar mayor a 0');
    } else if (total > this.debtTotal() + 0.005) {
      missing.push('El monto no puede superar el saldo pendiente');
    }
    if (!this.paymentDate()) missing.push('Selecciona la fecha de pago');
    if (this.useBalance() && this.balanceAmount() > this.customerBalance() + 0.005) {
      missing.push('El saldo a favor aplicado supera el disponible');
    }
    const methodSplits = this.methodSplits().filter((split) => split.amount > 0);
    for (const split of methodSplits) {
      if (!split.paymentMethodId) {
        missing.push('Selecciona un método de pago en cada forma de pago');
        break;
      }
    }
    for (const split of methodSplits) {
      if (!split.reference.trim() && !split.file) {
        missing.push('Indica una referencia o adjunta el comprobante en cada forma de pago');
        break;
      }
    }
    if (
      total > 0.005 &&
      methodSplits.length === 0 &&
      !this.fullyCoveredByBalance() &&
      (!this.useBalance() || this.balanceAmount() <= 0.005)
    ) {
      missing.push('Selecciona un método de pago');
    }
    return missing;
  });

  protected readonly valid = computed(
    () => this.missingRequirements().length === 0 && !this.loading(),
  );

  protected readonly submitPermissionCode = computed<ReceivablePermission>(() => {
    switch (this.mode()) {
      case 'single':
        return ReceivablePermission.PAY_DIRECT;
      case 'all':
        return ReceivablePermission.PAY_ALL;
      case 'partial':
        return ReceivablePermission.PARTIAL_PAYMENT;
      case 'validation':
        return ReceivablePermission.PAY_WITH_VALIDATION;
    }
  });

  constructor() {
    effect(() => {
      const isVisible = this.visible();
      if (!isVisible) return;
      untracked(() => this.initialize());
    });
  }

  ngOnInit(): void {
    this.loadPaymentMethods();
  }

  protected invoiceAvailableBalance(invoice: CustomerInvoiceDebt | null | undefined): number {
    const raw = Number(invoice?.realBalance ?? invoice?.balance ?? 0);
    return Number.isFinite(raw) ? Math.max(raw, 0) : 0;
  }

  private initialize(): void {
    this.loadPaymentMethods();
    const total = this.mode() === 'all' ? this.totalDebt() : this.debtTotal();
    this.paymentDate.set(new Date());
    this.notes.set('');
    this.useBalance.set(false);
    this.balanceAmount.set(0);
    this.nextKey.set(2);
    this.methodSplits.set(
      total > 0
        ? [
            {
              key: 1,
              paymentMethodId: null,
              amount: 0,
              reference: '',
              file: null,
            },
          ]
        : [],
    );
  }

  private loadPaymentMethods(): void {
    this.paymentMethodApi
      .getActiveOptions()
      .pipe(catchError(() => of([])))
      .subscribe((activeMethods) => {
        const methods = activeMethods.map((pm) => ({ label: pm.name, value: pm.id }));
        this.paymentMethods.set(methods);
      });
  }

  protected onUseBalanceChange(active: boolean): void {
    this.useBalance.set(active);
    if (active) {
      const balance = Math.min(Math.max(this.customerBalance(), 0), Math.max(this.debtTotal(), 0));
      this.balanceAmount.set(balance);
      this.reduceMethodSplitsForBalance();
    } else {
      this.balanceAmount.set(0);
      this.ensureMethodRow();
    }
  }

  protected onBalanceChange(value: number | null): void {
    const balance = Math.max(0, Math.min(value ?? 0, this.maxBalance()));
    this.balanceAmount.set(balance);
    this.reduceMethodSplitsForBalance();
  }

  private reduceMethodSplitsForBalance(): void {
    if (this.fullyCoveredByBalance()) {
      this.methodSplits.set([]);
      return;
    }
    const allowance = Math.max(
      0,
      Math.round((this.debtTotal() - this.balanceAmount()) * 100) / 100,
    );
    let remaining = allowance;
    const next: MethodSplitDraft[] = [];
    for (const split of this.methodSplits()) {
      if (split.amount <= 0) {
        next.push(split);
        continue;
      }
      const kept = Math.min(split.amount, remaining);
      remaining = Math.max(0, Math.round((remaining - kept) * 100) / 100);
      if (kept > 0.005) {
        next.push({ ...split, amount: kept });
      }
    }
    this.methodSplits.set(next);
    if (!this.fullyCoveredByBalance()) {
      this.ensureMethodRow();
    }
  }

  private ensureMethodRow(): void {
    if (this.fullyCoveredByBalance() || this.methodSplits().length > 0) return;
    const key = this.nextKey();
    this.nextKey.set(key + 1);
    this.methodSplits.set([
      {
        key,
        paymentMethodId: null,
        amount: 0,
        reference: '',
        file: null,
      },
    ]);
  }

  protected maxSplitAmount(key: number): number {
    const othersTotal = this.methodSplits()
      .filter((split) => split.key !== key && split.amount > 0)
      .reduce((sum, split) => sum + split.amount, 0);
    const usedBalance = this.useBalance() ? this.balanceAmount() : 0;
    return Math.max(0, Math.round((this.debtTotal() - usedBalance - othersTotal) * 100) / 100);
  }

  protected addMethodSplit(): void {
    if (!this.canAddMethodSplit()) return;
    const key = this.nextKey();
    this.nextKey.set(key + 1);
    this.methodSplits.update((splits) => [
      ...splits,
      {
        key,
        paymentMethodId: null,
        amount: 0,
        reference: '',
        file: null,
      },
    ]);
  }

  protected removeMethodSplit(key: number): void {
    this.methodSplits.update((splits) => splits.filter((split) => split.key !== key));
  }

  protected updateSplitField(
    key: number,
    patch: Partial<Pick<MethodSplitDraft, 'paymentMethodId' | 'amount' | 'reference'>>,
  ): void {
    const normalized =
      patch.amount !== undefined
        ? { ...patch, amount: Math.min(Math.max(patch.amount, 0), this.maxSplitAmount(key)) }
        : patch;
    this.methodSplits.update((splits) =>
      splits.map((split) => (split.key === key ? { ...split, ...normalized } : split)),
    );
  }

  protected onSplitFileSelect(key: number, event: FileSelectEvent): void {
    const file = event.files[0] ?? null;
    this.methodSplits.update((splits) =>
      splits.map((split) => (split.key === key ? { ...split, file } : split)),
    );
  }

  protected removeSplitFile(key: number): void {
    this.methodSplits.update((splits) =>
      splits.map((split) => (split.key === key ? { ...split, file: null } : split)),
    );
  }

  protected onSubmit(): void {
    if (!this.valid()) return;
    const files: File[] = [];
    const paymentSplits: PaymentSplitRequest[] = [];
    const balance = this.useBalance() ? Math.round(this.balanceAmount() * 100) / 100 : 0;
    if (balance > 0) {
      paymentSplits.push({
        paymentMethodId: null,
        amount: balance,
      });
    }
    let firstMethodId: string | undefined;
    let firstReference: string | undefined;
    for (const split of this.methodSplits()) {
      if (split.amount <= 0) continue;
      const reference = split.reference.trim() || undefined;
      if (!firstMethodId && split.paymentMethodId) firstMethodId = split.paymentMethodId;
      if (!firstReference && reference) firstReference = reference;
      let voucherIndex: number | undefined;
      if (split.file) {
        voucherIndex = files.length;
        files.push(split.file);
      }
      paymentSplits.push({
        paymentMethodId: split.paymentMethodId,
        amount: Math.round(split.amount * 100) / 100,
        referenceNumber: reference,
        voucherIndex,
        file: split.file,
      });
    }
    const date = this.paymentDate();
    if (!date) return;
    const total = Math.round(this.totalPayment() * 100) / 100;
    const base = {
      paymentDate: this.formatDate(date),
      paymentMethodId: firstMethodId,
      referenceNumber: firstReference,
      useBalance: balance > 0,
      balanceAmount: balance > 0 ? balance : 0,
      notes: this.notes().trim() || undefined,
      paymentSplits,
    };
    this.loading.set(true);
    this.submitting.emit(true);
    if (this.mode() === 'all') {
      this.submit.emit({
        request: { ...base, amount: total } as PayCustomerDebtRequest,
      });
      return;
    }
    this.submit.emit({
      request: { ...base, amount: total } as PayInvoiceRequest,
    });
  }

  protected onCancel(): void {
    if (!this.loading()) {
      this.resetLoading();
      this.close.emit();
    }
  }

  protected onVisibleChange(isVisible: boolean): void {
    if (!isVisible && !this.loading()) {
      this.onCancel();
    }
  }

  private resetLoading(): void {
    this.loading.set(false);
    this.submitting.emit(false);
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
