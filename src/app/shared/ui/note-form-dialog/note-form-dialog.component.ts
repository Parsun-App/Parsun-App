import { inject as i18nInject } from '@angular/core';
import { LanguageService as I18nLanguageService } from '@core/i18n/language.service';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { InputNumberModule } from 'primeng/inputnumber';
import { MessageService } from 'primeng/api';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { CreditNoteApiService } from '@features/sales/invoices/services/api/credit-note-api.service';
import { DebitNoteApiService } from '@features/sales/invoices/services/api/debit-note-api.service';

type NoteType = 'CREDIT' | 'DEBIT';

export interface NoteInvoice {
  id: string;
  invoiceNumber: string;
}

export interface NoteFormValue {
  type: NoteType;
  amount: number;
  reason: string;
}

import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
import { SubmitButtonComponent } from '@shared/components/ui/submit-button/submit-button.component';
@Component({
  selector: 'app-note-form-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    SubmitButtonComponent,
    CancelButtonComponent,
    TranslateOptionsPipe,
    TranslatePipe,
    FormsModule,
    ButtonModule,
    TextareaModule,
    InputNumberModule,
    SelectModule,
    ModalComponent,
  ],
  templateUrl: './note-form-dialog.component.html',
})
export class NoteFormDialogComponent {
  readonly i18nLanguage = i18nInject(I18nLanguageService);
  private readonly creditNoteApi = inject(CreditNoteApiService);
  private readonly debitNoteApi = inject(DebitNoteApiService);
  private readonly messageService = inject(MessageService);

  readonly visible = input(false);
  readonly invoice = input<NoteInvoice | null>(null);
  readonly localMode = input(false);
  readonly canCreateCreditNote = input(true);
  readonly canCreateDebitNote = input(true);

  readonly confirmed = output<void>();
  readonly noteAdded = output<NoteFormValue>();
  readonly cancelled = output<void>();

  readonly noteType = signal<NoteType>('CREDIT');
  readonly amount = signal(0);
  readonly reason = signal('');
  readonly isSubmitting = signal(false);
  readonly formAttempted = signal(false);

  readonly noteTypeOptions = computed(() => [
    ...(this.canCreateCreditNote()
      ? [{ label: 'Nota de Crédito', value: 'CREDIT' as NoteType }]
      : []),
    ...(this.canCreateDebitNote() ? [{ label: 'Nota de Débito', value: 'DEBIT' as NoteType }] : []),
  ]);

  readonly headerLabel = computed(() => {
    const invoiceNumber = this.invoice()?.invoiceNumber;
    const base = this.noteType() === 'CREDIT' ? 'Nueva Nota de Crédito' : 'Nueva Nota de Débito';
    return invoiceNumber ? `${base} — #${invoiceNumber}` : base;
  });

  readonly submitLabel = computed(() =>
    this.noteType() === 'CREDIT' ? 'Guardar Nota de Crédito' : 'Guardar Nota de Débito',
  );

  readonly canSubmit = computed(
    () =>
      this.amount() > 0 &&
      this.reason().trim().length > 0 &&
      this.noteTypeOptions().some((option) => option.value === this.noteType()),
  );

  readonly submitDisabled = computed(() => this.isSubmitting() || !this.canSubmit());

  readonly submitTooltip = computed(() => {
    if (this.canSubmit()) return '';
    if (!this.noteTypeOptions().some((option) => option.value === this.noteType())) {
      return 'No tiene permiso para crear este tipo de nota';
    }
    if (this.amount() <= 0) return 'Ingrese un monto mayor a cero';
    if (!this.reason().trim()) return 'Ingrese el motivo de la nota';
    return 'Complete los campos requeridos';
  });

  constructor() {
    effect(() => {
      const options = this.noteTypeOptions();
      if (options.length > 0 && !options.some((option) => option.value === this.noteType())) {
        this.noteType.set(options[0].value);
      }
    });
  }

  submit(): void {
    this.formAttempted.set(true);
    if (!this.canSubmit()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Formulario incompleto',
        detail: 'Ingrese un monto mayor a cero y el motivo de la nota.',
        life: 5000,
      });
      return;
    }

    if (this.localMode()) {
      this.noteAdded.emit({
        type: this.noteType(),
        amount: this.amount(),
        reason: this.reason().trim(),
      });
      this.resetForm();
      this.cancelled.emit();
      return;
    }

    this.isSubmitting.set(true);
    const invoice = this.invoice();
    if (!invoice) {
      this.isSubmitting.set(false);
      return;
    }
    const request = {
      amount: this.amount(),
      reason: this.reason().trim(),
    };

    const creation$ =
      this.noteType() === 'CREDIT'
        ? this.creditNoteApi.create(invoice.id, request)
        : this.debitNoteApi.create(invoice.id, request);

    const isCredit = this.noteType() === 'CREDIT';

    creation$.subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'shared.notes.noteRegistered',
          detail: isCredit
            ? 'shared.notes.creditNoteCreatedSuccessfully'
            : 'shared.notes.debitNoteCreatedSuccessfully',
          life: 4000,
        });
        this.confirmed.emit();
      },
      error: (error: { error?: { message?: string } }) => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'shared.notes.unableToRegisterTheNote',
          detail:
            error.error?.message ||
            (isCredit
              ? 'shared.notes.unableToCreateTheCreditNote'
              : 'shared.notes.unableToCreateTheDebitNote'),
          life: 6000,
        });
      },
    });
  }

  onCancel(): void {
    this.resetForm();
    this.cancelled.emit();
  }

  private resetForm(): void {
    this.noteType.set('CREDIT');
    this.amount.set(0);
    this.reason.set('');
    this.formAttempted.set(false);
  }
}
