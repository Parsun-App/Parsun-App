import { LanguageService } from '@core/i18n/language.service';
import { TranslationService } from '@core/i18n/translation.service';

import { LocalizedCurrencyPipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  OnInit,
  inject,
  computed,
  effect,
  signal,
  untracked,
} from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
  FormsModule,
} from '@angular/forms';

import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { RadioButtonModule } from 'primeng/radiobutton';
import { FileUploadModule, FileSelectEvent } from 'primeng/fileupload';
import { of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { PaymentMethodApiService } from '@features/finance/treasury/payment-methods/services/api/payment-method-api.service';
import { ReceivablePermission } from '@features/finance/treasury/receivables/permissions';
import { CustomerInvoiceDebt } from '@features/finance/treasury/receivables/models/interfaces/customer-invoice-debt.interface';
import { PayInvoiceRequest } from '@features/finance/treasury/receivables/models/interfaces/payment-request.interface';

export type PaymentFormMode = 'single' | 'all' | 'partial' | 'validation';

export interface PaymentSubmitEvent {
  request: PayInvoiceRequest;
}

export interface PaymentMethodOption {
  label: string;
  value: string;
}

import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
import { SubmitButtonComponent } from '@shared/components/ui/submit-button/submit-button.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
import { referenceOrProofValidator } from '@shared/validators/reference-or-proof.validator';
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-payment-form-dialog',
  standalone: true,
  imports: [
    DateInputComponent,
    SubmitButtonComponent,
    CancelButtonComponent,
    TranslatePipe,
    LocalizedCurrencyPipe,
    ModalComponent,
    ButtonModule,
    InputNumberModule,
    SelectModule,
    InputTextModule,
    RadioButtonModule,
    FileUploadModule,
    FormsModule,
    ReactiveFormsModule,
  ],
  templateUrl: './payment-form-dialog.component.html',
  styles: [
    `
      ::ng-deep .payment-form-dialog .p-select,
      ::ng-deep .payment-form-dialog .p-inputnumber {
        width: 100% !important;
      }
      ::ng-deep .payment-form-dialog .p-select .p-select-label,
      ::ng-deep .payment-form-dialog .p-inputnumber .p-inputnumber-input {
        width: 100% !important;
      }
    `,
  ],
})
export class PaymentFormDialogComponent implements OnInit {
  readonly locale = inject(LanguageService).locale;

  private fb = inject(FormBuilder);
  private paymentMethodApi = inject(PaymentMethodApiService);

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

  protected loading = signal(false);
  protected paymentMethods = signal<PaymentMethodOption[]>([]);
  protected useBalance = signal(false);
  protected readonly justificanteFile = signal<File | null>(null);

  protected form!: FormGroup;
  protected maxDate = new Date();

  private readonly translations = inject(TranslationService);

  protected title = computed(() => {
    switch (this.mode()) {
      case 'single':
        return this.translations.t('finance.treasury.receivables.paymentForInvoice', {
          number: this.invoice()?.invoiceNumber || '',
        });
      case 'all':
        return this.translations.t('finance.treasury.receivables.payCustomerDebt', {
          customer: this.customerName(),
        });
      case 'partial':
        return this.translations.t('finance.treasury.receivables.partialPaymentForCustomer', {
          customer: this.customerName(),
        });
      case 'validation':
        return this.translations.t(
          'finance.treasury.receivables.paymentWithValidationForCustomer',
          {
            customer: this.customerName(),
          },
        );
      default:
        return 'Registrar Pago';
    }
  });

  protected invoiceAvailableBalance(invoice: CustomerInvoiceDebt | null | undefined): number {
    const raw = Number(invoice?.realBalance ?? invoice?.balance ?? 0);
    return Number.isFinite(raw) ? Math.max(raw, 0) : 0;
  }

  protected balanceApplied = computed(() => {
    if (!this.useBalance()) return 0;
    const balance = this.customerBalance();
    const total =
      this.mode() === 'single' ? this.invoiceAvailableBalance(this.invoice()) : this.totalDebt();
    return Math.min(balance, total);
  });

  protected remainingAfterBalance = computed(() => {
    const total =
      this.mode() === 'single' ? this.invoiceAvailableBalance(this.invoice()) : this.totalDebt();
    return Math.max(0, total - this.balanceApplied());
  });

  protected isFullyCoveredByBalance = computed(() => {
    return this.useBalance() && this.remainingAfterBalance() === 0;
  });

  protected maxAmount = computed(() => {
    if (this.useBalance()) {
      return this.remainingAfterBalance();
    }
    switch (this.mode()) {
      case 'single':
        return this.invoiceAvailableBalance(this.invoice());
      case 'all':
        return this.totalDebt();
      case 'partial':
      case 'validation':
        return this.totalDebt();
      default:
        return 0;
    }
  });

  protected onBalanceChange(value: boolean): void {
    this.useBalance.set(value);
  }

  protected showAmountField = computed(() => {
    return this.mode() === 'single' || this.mode() === 'partial' || this.mode() === 'validation';
  });

  protected balanceAllowed = computed(() => this.mode() !== 'validation');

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
      untracked(() => this.loadPaymentMethods());
      if (this.form) {
        const currentMode = this.mode();
        const inv = this.invoice();
        const defaultAmount =
          currentMode === 'single'
            ? this.invoiceAvailableBalance(inv)
            : currentMode === 'partial' || currentMode === 'validation'
              ? this.totalDebt()
              : 0;
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const patch: Record<string, unknown> = {
          amount: defaultAmount,
          paymentDate: today,
          referenceNumber: '',
          notes: '',
          justificante: null,
          useBalance: false,
        };
        this.justificanteFile.set(null);
        const pm = this.form.get('paymentMethodId')?.value;
        if (!pm) {
          const methods = this.paymentMethods();
          if (methods.length > 0) {
            patch['paymentMethodId'] = methods[0].value;
          }
        }
        this.form.patchValue(patch);
        this.loading.set(false);
      }
    });

    effect(() => {
      if (!this.form) return;
      const isLoading = this.loading();
      const fullyCovered = this.isFullyCoveredByBalance();
      const controls = [
        'amount',
        'paymentDate',
        'paymentMethodId',
        'referenceNumber',
        'notes',
        'justificante',
      ];
      controls.forEach((name) => {
        const ctrl = this.form.get(name);
        if (!ctrl) return;
        if (isLoading) {
          ctrl.disable({ emitEvent: false });
        } else {
          if (name === 'amount' && this.mode() === 'all') {
            ctrl.disable({ emitEvent: false });
            return;
          }
          if (fullyCovered && (name === 'amount' || name === 'paymentMethodId')) {
            ctrl.disable({ emitEvent: false });
            return;
          }
          ctrl.enable({ emitEvent: false });
        }
      });
    });

    effect(() => {
      if (!this.form) return;
      const useBal = this.useBalance();
      const amountCtrl = this.form.get('amount');
      const paymentMethodCtrl = this.form.get('paymentMethodId');
      if (!amountCtrl) return;

      if (useBal) {
        const remaining = this.remainingAfterBalance();
        amountCtrl.patchValue(remaining, { emitEvent: false });
      } else {
        const currentMode = this.mode();
        const inv = this.invoice();
        const defaultAmount =
          currentMode === 'single'
            ? this.invoiceAvailableBalance(inv)
            : currentMode === 'partial' || currentMode === 'validation'
              ? this.totalDebt()
              : 0;
        amountCtrl.patchValue(defaultAmount, { emitEvent: false });
      }
    });
  }

  ngOnInit(): void {
    this.initForm();
    this.setupAmountClamp();
  }

  private loadPaymentMethods(): void {
    this.paymentMethodApi
      .getActiveOptions()
      .pipe(catchError(() => of([])))
      .subscribe((activeMethods) => {
        const methods = activeMethods.map((pm) => ({ label: pm.name, value: pm.id }));
        this.paymentMethods.set(methods);
        if (methods.length > 0 && !this.form.get('paymentMethodId')?.value) {
          this.form.patchValue({ paymentMethodId: methods[0].value });
        }
      });
  }

  protected onSubmit(): void {
    if (this.form.valid && !this.loading()) {
      this.loading.set(true);
      this.submitting.emit(true);

      const formValue = this.form.getRawValue();

      const request: PayInvoiceRequest = {
        paymentMethodId: formValue.paymentMethodId,
        referenceNumber: formValue.referenceNumber || undefined,
        paymentDate: this.formatDate(formValue.paymentDate),
        notes: formValue.notes?.trim() || undefined,
        justificante: formValue.justificante || undefined,
        useBalance: this.mode() === 'validation' ? false : this.useBalance(),
        balanceAmount: this.balanceApplied(),
      };

      if (this.mode() === 'single' || this.mode() === 'partial' || this.mode() === 'validation') {
        const totalBeforeBalance =
          this.mode() === 'single'
            ? this.invoiceAvailableBalance(this.invoice())
            : this.totalDebt();
        request.amount = this.useBalance() ? totalBeforeBalance : formValue.amount;
      }

      this.submit.emit({
        request,
      });
    }
  }

  protected onCancel(): void {
    if (!this.loading()) {
      this.form.patchValue({ referenceNumber: '', notes: '', justificante: null });
      this.justificanteFile.set(null);
      this.loading.set(false);
      this.submitting.emit(false);
      this.close.emit();
    }
  }

  protected onVisibleChange(isVisible: boolean): void {
    if (!isVisible && !this.loading()) {
      this.onCancel();
    }
  }

  protected onJustificanteSelect(event: FileSelectEvent): void {
    this.setJustificante(event.files[0] ?? null);
  }

  protected removeJustificante(): void {
    this.setJustificante(null);
  }

  private setJustificante(file: File | null): void {
    const control = this.form.get('justificante');
    control?.markAsDirty();
    control?.setValue(file);
    control?.markAsTouched();
    control?.updateValueAndValidity();
    this.justificanteFile.set(file);
  }

  private initForm(): void {
    const inv = this.invoice();
    const defaultAmount =
      this.mode() === 'single'
        ? this.invoiceAvailableBalance(inv)
        : this.mode() === 'partial' || this.mode() === 'validation'
          ? this.maxAmount()
          : 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    this.form = this.fb.group(
      {
        amount: [defaultAmount, [Validators.required, Validators.min(0.01)]],
        paymentDate: [today, [Validators.required]],
        paymentMethodId: ['', Validators.required],
        referenceNumber: ['', [Validators.maxLength(100)]],
        notes: [''],
        justificante: [null as File | null],
      },
      { validators: referenceOrProofValidator },
    );

    if (this.mode() === 'all') {
      this.form.get('amount')?.disable();
    }
  }

  private setupAmountClamp(): void {
    const amountCtrl = this.form.get('amount');
    if (!amountCtrl) return;

    amountCtrl.valueChanges.subscribe((value) => {
      if (!this.showAmountField()) return;
      const max = this.maxAmount();
      if (value != null && max > 0 && value > max) {
        amountCtrl.patchValue(max, { emitEvent: false });
      }
    });
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
