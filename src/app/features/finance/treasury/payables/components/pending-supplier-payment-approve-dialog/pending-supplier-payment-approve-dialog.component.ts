import { PayablePermission } from '@features/finance/treasury/payables/permissions';
import { LocalizedDatePipe, LocalizedCurrencyPipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { TextareaModule } from 'primeng/textarea';
import { MessageService } from 'primeng/api';
import { finalize } from 'rxjs';
import { PayablesApiService } from '@features/finance/treasury/payables/services/api/payables-api.service';
import { SupplierPayment } from '@features/finance/treasury/payables/models/interfaces/supplier-payment.interface';
import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';

@Component({
  selector: 'app-pending-supplier-payment-approve-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CancelButtonComponent,
    TranslatePipe,
    LocalizedDatePipe,
    LocalizedCurrencyPipe,
    PermissionDirective,
    FormsModule,
    ButtonModule,
    ModalComponent,
    TextareaModule,
  ],
  templateUrl: './pending-supplier-payment-approve-dialog.component.html',
})
export class PendingSupplierPaymentApproveDialogComponent {
  protected readonly PayablePermission = PayablePermission;

  private readonly api = inject(PayablesApiService);
  private readonly messages = inject(MessageService);

  readonly visible = model(false);
  readonly payment = input<SupplierPayment | null>(null);
  readonly completed = output<void>();

  readonly reason = signal('');
  readonly submitting = signal(false);

  constructor() {
    effect(() => {
      if (!this.visible()) return;
      this.reason.set('');
    });
  }

  submit(): void {
    const payment = this.payment();
    const reason = this.reason().trim();
    if (!payment || !reason) return;

    this.submitting.set(true);
    this.api
      .approvePayment(payment.id, reason)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          this.visible.set(false);
          this.messages.add({
            severity: 'success',
            summary: 'Pago aprobado',
            detail: 'El pago ha sido verificado y aprobado.',
          });
          this.completed.emit();
        },
        error: () => {
          this.messages.add({
            severity: 'error',
            summary: 'Error',
            detail: 'No se pudo aprobar el pago.',
          });
        },
      });
  }
}
