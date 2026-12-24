import { LanguageService } from '@core/i18n/language.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  model,
  output,
  untracked,
} from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { notBlankValidator } from '@shared/validators/not-blank.validator';

export interface AddBalanceSubmission {
  amount: number;
  notes: string;
  reference?: string;
}

@Component({
  selector: 'app-add-balance-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    ReactiveFormsModule,
    ButtonModule,
    InputNumberModule,
    InputTextModule,
    TextareaModule,
    ModalComponent,
    CancelButtonComponent,
  ],
  templateUrl: './add-balance-dialog.component.html',
})
export class AddBalanceDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly messages = inject(MessageService);
  readonly locale = inject(LanguageService).locale;

  readonly visible = model(false);
  readonly titleKey = input.required<string>();
  readonly submitLabelKey = input.required<string>();
  readonly notesPlaceholderKey = input('shared.noteDescriptionPlaceholder');
  readonly submitIcon = input('pi pi-plus-circle');
  readonly loading = input(false);

  readonly submitted = output<AddBalanceSubmission>();
  readonly cancelled = output<void>();

  readonly form: FormGroup = this.fb.group({
    amount: [null, [Validators.required, Validators.min(0.01)]],
    notes: ['', [Validators.required, Validators.maxLength(100), notBlankValidator()]],
    reference: ['', [Validators.maxLength(100)]],
  });

  constructor() {
    effect(() => {
      if (!this.visible()) return;
      untracked(() => this.form.reset({ amount: null, notes: '', reference: '' }));
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.messages.add({
        severity: 'warn',
        summary: 'shared.warning',
        detail: 'shared.completeAmountAndNote',
        life: 4000,
      });
      return;
    }
    const value = this.form.getRawValue() as {
      amount: number;
      notes: string;
      reference: string;
    };
    const reference = value.reference.trim();
    this.submitted.emit({
      amount: value.amount,
      notes: value.notes.trim(),
      ...(reference ? { reference } : {}),
    });
  }

  cancel(): void {
    this.visible.set(false);
    this.form.reset();
    this.cancelled.emit();
  }

  onVisibleChange(visible: boolean): void {
    if (!visible) {
      this.form.reset();
      this.cancelled.emit();
    }
  }
}
