import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { LocalizedCurrencyPipe, LocalizedDatePipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { ButtonModule } from 'primeng/button';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { PendingPayment } from '@features/finance/treasury/receivables/models/interfaces/pending-payment.interface';

@Component({
  selector: 'app-pending-payment-detail-dialog',
  standalone: true,
  imports: [TranslatePipe, LocalizedDatePipe, LocalizedCurrencyPipe, ButtonModule, ModalComponent],
  templateUrl: './pending-payment-detail-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PendingPaymentDetailDialogComponent {
  readonly visible = model(false);
  readonly payment = input<PendingPayment | null>(null);
  readonly voucherRequested = output<string>();

  protected splitVoucherUrl(split: { voucherUrl?: string | null }): string | null {
    return split.voucherUrl ?? null;
  }

  protected statusTranslationKey(status: string): string {
    const keys: Record<string, string> = {
      PENDING: 'finance.treasury.receivables.statusPending',
      APPROVED: 'finance.treasury.receivables.statusApproved',
      APPLIED: 'finance.treasury.receivables.statusApplied',
      REJECTED: 'finance.treasury.receivables.statusRejected',
      CANCELLED: 'finance.treasury.receivables.statusCancelled',
    };
    return keys[status] ?? status;
  }
}
