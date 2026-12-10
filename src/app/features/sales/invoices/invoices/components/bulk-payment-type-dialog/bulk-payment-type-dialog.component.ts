import { ChangeDetectionStrategy, Component, input, model, output, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { PaymentType } from '@features/sales/invoices/invoices/models/enums/payment-type.enum';

@Component({
  selector: 'app-bulk-payment-type-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonModule, TranslatePipe, ModalComponent],
  templateUrl: './bulk-payment-type-dialog.component.html',
})
export class BulkPaymentTypeDialogComponent {
  readonly visible = model<boolean>(false);
  readonly showResetWarning = input<boolean>(false);
  readonly confirmed = output<PaymentType>();

  readonly selected = signal<PaymentType | null>(null);

  readonly options = [
    {
      value: PaymentType.CREDIT,
      icon: 'pi pi-credit-card',
      titleKey: 'finance.billing.invoices.bulkPaymentTypeCreditTitle',
      descriptionKey: 'finance.billing.invoices.bulkPaymentTypeCreditDescription',
    },
    {
      value: PaymentType.CASH,
      icon: 'pi pi-wallet',
      titleKey: 'finance.billing.invoices.bulkPaymentTypeCashTitle',
      descriptionKey: 'finance.billing.invoices.bulkPaymentTypeCashDescription',
    },
  ] as const;

  select(paymentType: PaymentType): void {
    this.selected.set(paymentType);
  }

  confirm(): void {
    const paymentType = this.selected();
    if (!paymentType) return;
    this.visible.set(false);
    this.selected.set(null);
    this.confirmed.emit(paymentType);
  }

  cancel(): void {
    this.visible.set(false);
    this.selected.set(null);
  }

  onVisibleChange(visible: boolean): void {
    if (!visible) this.cancel();
  }
}
