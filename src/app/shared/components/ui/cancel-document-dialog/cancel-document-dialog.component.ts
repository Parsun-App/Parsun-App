import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { PasswordModule } from 'primeng/password';
import { TextareaModule } from 'primeng/textarea';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { AppPermission } from '@features/platform/auth/permissions/app-permission';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import { AuthApiService } from '@features/platform/auth/services/api/auth-api.service';
import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';

export interface CancelDocumentConfirmation {
  reason: string;
  confirmationPassword: string;
}

@Component({
  selector: 'app-cancel-document-dialog',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    TranslatePipe,
    PermissionDirective,
    ModalComponent,
    ButtonModule,
    PasswordModule,
    TextareaModule,
    CancelButtonComponent,
  ],
  templateUrl: './cancel-document-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CancelDocumentDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authApi = inject(AuthApiService);
  private readonly messages = inject(MessageService);

  readonly visible = input.required<boolean>();
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input('Cancelar');
  readonly requiredPermission = input.required<AppPermission>();

  readonly confirmed = output<CancelDocumentConfirmation>();
  readonly cancelled = output<void>();

  readonly verifying = signal(false);
  readonly password = signal('');

  readonly form = this.fb.nonNullable.group({
    reason: ['', [Validators.required, Validators.maxLength(500)]],
  });

  get reasonInvalid(): boolean {
    const control = this.form.controls.reason;
    return control.invalid && control.touched;
  }

  get reasonTooLong(): boolean {
    return this.form.controls.reason.hasError('maxlength');
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const password = this.password().trim();
    if (!password) {
      this.messages.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Debe ingresar su contraseña.',
        life: 4000,
      });
      return;
    }
    this.verifying.set(true);
    this.authApi.verifyPassword(password).subscribe({
      next: () => {
        this.verifying.set(false);
        this.confirmed.emit({
          reason: this.form.controls.reason.value.trim(),
          confirmationPassword: password,
        });
        this.reset();
      },
      error: (error: { error?: { message?: string } }) => {
        this.verifying.set(false);
        this.messages.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.message ?? 'Contraseña incorrecta',
          life: 4000,
        });
      },
    });
  }

  cancel(): void {
    this.reset();
    this.cancelled.emit();
  }

  private reset(): void {
    this.form.reset();
    this.password.set('');
    this.verifying.set(false);
  }
}
