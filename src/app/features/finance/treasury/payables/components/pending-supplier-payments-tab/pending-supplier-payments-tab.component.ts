import { ViewportService } from '@core/layouts/services/viewport.service';
import { LocalizedDatePipe, LocalizedCurrencyPipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  Component,
  inject,
  signal,
  ChangeDetectionStrategy,
  OnInit,
  OnDestroy,
  effect,
  input,
  output,
  untracked,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { Subject, takeUntil } from 'rxjs';
import { PayablesApiService } from '@features/finance/treasury/payables/services/api/payables-api.service';
import { PayablesApplicationService } from '@features/finance/treasury/payables/services/application/payables-application.service';
import { SupplierPayment } from '@features/finance/treasury/payables/models/interfaces/supplier-payment.interface';
import { PendingSupplierPaymentApproveDialogComponent } from '@features/finance/treasury/payables/components/pending-supplier-payment-approve-dialog/pending-supplier-payment-approve-dialog.component';
import { PendingSupplierPaymentRejectDialogComponent } from '@features/finance/treasury/payables/components/pending-supplier-payment-reject-dialog/pending-supplier-payment-reject-dialog.component';
import { ImageViewerDialogComponent } from '@shared/components/ui/image-viewer-dialog/image-viewer-dialog.component';

const IMAGE_EXTENSION_PATTERN = /\.(png|jpe?g|gif|webp|svg|bmp)(\?.*)?$/i;

@Component({
  selector: 'app-pending-supplier-payments-tab',
  standalone: true,
  imports: [
    TranslatePipe,
    LocalizedDatePipe,
    LocalizedCurrencyPipe,
    CommonModule,
    TableModule,
    ButtonModule,
    TooltipModule,
    ImageViewerDialogComponent,
    PendingSupplierPaymentApproveDialogComponent,
    PendingSupplierPaymentRejectDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pending-supplier-payments-tab.component.html',
})
export class PendingSupplierPaymentsTabComponent implements OnInit, OnDestroy {
  private readonly api = inject(PayablesApiService);
  private readonly payablesService = inject(PayablesApplicationService);
  private readonly destroy$ = new Subject<void>();
  protected readonly viewport = inject(ViewportService);

  readonly payments = signal<SupplierPayment[]>([]);
  readonly loading = signal(false);
  readonly focusPaymentId = input<string | null>(null);
  readonly focusHandled = output<string>();
  readonly paymentValidated = output<void>();

  readonly approveDialogVisible = signal(false);
  readonly rejectDialogVisible = signal(false);
  readonly selectedPayment = signal<SupplierPayment | null>(null);
  readonly voucherViewerVisible = signal(false);
  readonly voucherViewerUrl = signal<string | null>(null);
  private readonly handledFocusId = signal<string | null>(null);
  private readonly requestedFocusId = signal<string | null>(null);
  private voucherObjectUrl: string | null = null;

  constructor() {
    effect(() => {
      const focusId = this.focusPaymentId();
      if (!focusId) {
        this.handledFocusId.set(null);
        this.requestedFocusId.set(null);
        return;
      }
      if (focusId === this.handledFocusId()) return;
      const payment = this.payments().find((item) => item.id === focusId);
      if (!payment) {
        if (this.requestedFocusId() !== focusId) {
          this.requestedFocusId.set(focusId);
          untracked(() => this.load());
        }
        return;
      }
      this.handledFocusId.set(focusId);
      this.openApprove(payment);
      this.focusHandled.emit(focusId);
    });
  }

  ngOnInit(): void {
    this.load();
    this.payablesService.pendingPaymentsChange
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.load());
  }

  ngOnDestroy(): void {
    this.revokeVoucherUrl();
    this.destroy$.next();
    this.destroy$.complete();
  }

  load(): void {
    this.loading.set(true);
    this.api
      .listPendingPayments()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          this.payments.set(data);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  openApprove(payment: SupplierPayment): void {
    this.selectedPayment.set(payment);
    this.approveDialogVisible.set(true);
  }

  openReject(payment: SupplierPayment): void {
    this.selectedPayment.set(payment);
    this.rejectDialogVisible.set(true);
  }

  onPaymentCompleted(): void {
    this.paymentValidated.emit();
    this.load();
  }

  formatSupplier(payment: SupplierPayment): string {
    return payment.supplierName || payment.createdByName || 'Automático';
  }

  openVoucher(payment: SupplierPayment): void {
    const url = payment.voucherUrl;
    if (!url) return;
    if (/^https?:\/\//i.test(url)) {
      this.openExternalVoucher(url);
      return;
    }
    this.api
      .loadVoucher(url)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (blob) => this.openVoucherObjectUrl(url, URL.createObjectURL(blob)),
        error: () => undefined,
      });
  }

  onVoucherViewerVisibleChange(visible: boolean): void {
    if (!visible) this.revokeVoucherUrl();
    this.voucherViewerVisible.set(visible);
  }

  private openExternalVoucher(url: string): void {
    if (IMAGE_EXTENSION_PATTERN.test(url)) {
      this.revokeVoucherUrl();
      this.voucherViewerUrl.set(url);
      this.voucherViewerVisible.set(true);
      return;
    }
    window.open(url, '_blank');
  }

  private openVoucherObjectUrl(sourceUrl: string, objectUrl: string): void {
    if (IMAGE_EXTENSION_PATTERN.test(sourceUrl)) {
      this.revokeVoucherUrl();
      this.voucherObjectUrl = objectUrl;
      this.voucherViewerUrl.set(objectUrl);
      this.voucherViewerVisible.set(true);
      return;
    }
    window.open(objectUrl, '_blank');
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
  }

  private revokeVoucherUrl(): void {
    if (this.voucherObjectUrl) {
      URL.revokeObjectURL(this.voucherObjectUrl);
      this.voucherObjectUrl = null;
    }
  }
}
