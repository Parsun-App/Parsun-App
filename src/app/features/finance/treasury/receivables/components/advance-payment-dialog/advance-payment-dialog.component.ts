import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { DatePickerModule } from 'primeng/datepicker';
import { FileUploadModule, FileSelectEvent } from 'primeng/fileupload';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { LocalizedCurrencyPipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { LanguageService } from '@core/i18n/language.service';
import { PaymentMethodApiService } from '@features/finance/treasury/payment-methods/services/api/payment-method-api.service';
import { ReceivablePermission } from '@features/finance/treasury/receivables/permissions';
import { AdvancePaymentSplitRequest } from '@features/partners/customers/services/api/customer-balance-api.service';
import { SubmitButtonComponent } from '@shared/components/ui/submit-button/submit-button.component';
import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';

interface SplitRow {
  key: number;
  paymentMethodId: string | null;
  amount: number;
  reference: string;
  file: File | null;
}

export interface AdvancePaymentSubmission {
  amount: number;
  paymentDate: string;
  paymentSplits: AdvancePaymentSplitRequest[];
  notes?: string;
}

@Component({
  selector: 'app-advance-payment-dialog',
  standalone: true,
  imports: [
    ButtonModule,
    CancelButtonComponent,
    DatePickerModule,
    FileUploadModule,
    FormsModule,
    InputNumberModule,
    InputTextModule,
    LocalizedCurrencyPipe,
    ModalComponent,
    SelectModule,
    SubmitButtonComponent,
    TranslatePipe,
  ],
  templateUrl: './advance-payment-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdvancePaymentDialogComponent {
  readonly locale = inject(LanguageService).locale;
  private readonly paymentMethodApi = inject(PaymentMethodApiService);

  readonly visible = model(false);
  readonly balance = input(0);
  readonly loading = input(false);
  readonly submitted = output<AdvancePaymentSubmission>();

  protected readonly paymentMethods = signal<{ label: string; value: string }[]>([]);
  protected readonly rows = signal<SplitRow[]>([]);
  protected readonly paymentDate = signal<Date | null>(new Date());
  protected readonly notes = signal('');
  private readonly nextKey = signal(1);
  protected readonly submitPermissionCode = ReceivablePermission.ADVANCE;
  protected readonly maxDate = new Date();

  protected readonly total = computed(() =>
    this.rows().reduce((sum, row) => sum + (row.amount || 0), 0),
  );

  protected readonly missingRequirements = computed<string[]>(() => {
    const rows = this.rows();
    const missing: string[] = [];
    if (rows.length === 0) missing.push('Agrega al menos una forma de pago');
    if (!this.paymentDate()) missing.push('Selecciona la fecha del anticipo');
    if (rows.some((row) => !row.paymentMethodId)) {
      missing.push('Selecciona un método de pago en cada forma de pago');
    }
    if (rows.some((row) => row.amount <= 0)) {
      missing.push('El monto de cada forma de pago debe ser mayor a cero');
    }
    if (rows.some((row) => !row.reference.trim() && !row.file)) {
      missing.push('Indica una referencia o adjunta el comprobante en cada forma de pago');
    }
    return missing;
  });

  protected readonly valid = computed(
    () => this.missingRequirements().length === 0 && !this.loading(),
  );

  constructor() {
    effect(() => {
      if (!this.visible()) return;
      untracked(() => this.initialize());
    });
  }

  private initialize(): void {
    this.loadPaymentMethods();
    this.paymentDate.set(new Date());
    this.notes.set('');
    const key = this.nextKey();
    this.nextKey.set(key + 1);
    this.rows.set([
      { key, paymentMethodId: null, amount: 0, reference: '', file: null },
    ]);
  }

  private loadPaymentMethods(): void {
    this.paymentMethodApi
      .getActiveOptions()
      .pipe(catchError(() => of([])))
      .subscribe((methods) => {
        this.paymentMethods.set(methods.map((method) => ({ label: method.name, value: method.id })));
      });
  }

  protected addRow(): void {
    const key = this.nextKey();
    this.nextKey.set(key + 1);
    this.rows.update((rows) => [
      ...rows,
      { key, paymentMethodId: null, amount: 0, reference: '', file: null },
    ]);
  }

  protected removeRow(key: number): void {
    this.rows.update((rows) => rows.filter((row) => row.key !== key));
  }

  protected updateRow(
    key: number,
    patch: Partial<Pick<SplitRow, 'paymentMethodId' | 'amount' | 'reference'>>,
  ): void {
    this.rows.update((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  protected onFileSelect(key: number, event: FileSelectEvent): void {
    const file = event.files[0] ?? null;
    this.rows.update((rows) =>
      rows.map((row) => (row.key === key ? { ...row, file } : row)),
    );
  }

  protected removeFile(key: number): void {
    this.rows.update((rows) =>
      rows.map((row) => (row.key === key ? { ...row, file: null } : row)),
    );
  }

  protected onSubmit(): void {
    if (!this.valid()) return;
    const date = this.paymentDate();
    if (!date) return;
    const paymentSplits: AdvancePaymentSplitRequest[] = this.rows().map((row) => ({
      paymentMethodId: row.paymentMethodId!,
      amount: Math.round(row.amount * 100) / 100,
      referenceNumber: row.reference.trim() || undefined,
      file: row.file,
    }));
    this.submitted.emit({
      amount: Math.round(this.total() * 100) / 100,
      paymentDate: this.formatDate(date),
      paymentSplits,
      notes: this.notes().trim() || undefined,
    });
  }

  protected onCancel(): void {
    if (!this.loading()) this.visible.set(false);
  }

  protected onVisibleChange(visible: boolean): void {
    if (!visible && !this.loading()) this.visible.set(false);
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
