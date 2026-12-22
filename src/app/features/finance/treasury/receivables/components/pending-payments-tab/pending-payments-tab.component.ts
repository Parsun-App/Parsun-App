import { LocalizedDatePipe, LocalizedCurrencyPipe } from '@core/i18n/localized-format.pipe';
import { ViewportService } from '@core/layouts/services/viewport.service';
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
import { TagModule } from 'primeng/tag';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import {
  ListActionButtonsComponent,
  ListAction,
} from '@shared/components/list/list-action-buttons/list-action-buttons.component';
import { listAction } from '@shared/components/list/list-action-builders';
import { PdfViewerModalComponent } from '@shared/components/pdf-viewer-modal/pdf-viewer-modal.component';
import { ReceivablePermission } from '@features/finance/treasury/receivables/permissions';
import { PendingPaymentDetailDialogComponent } from '@features/finance/treasury/receivables/components/pending-payment-detail-dialog/pending-payment-detail-dialog.component';
import { Subject, takeUntil } from 'rxjs';
import { ReceivablesApiService } from '@features/finance/treasury/receivables/services/api/receivables-api.service';
import { ReceivablesApplicationService } from '@features/finance/treasury/receivables/services/application/receivables-application.service';
import { PendingPayment } from '@features/finance/treasury/receivables/models/interfaces/pending-payment.interface';
import { ImageViewerDialogComponent } from '@shared/components/ui/image-viewer-dialog/image-viewer-dialog.component';
import { PendingPaymentApproveDialogComponent } from '@features/finance/treasury/receivables/components/pending-payment-approve-dialog/pending-payment-approve-dialog.component';
import { PendingPaymentRejectDialogComponent } from '@features/finance/treasury/receivables/components/pending-payment-reject-dialog/pending-payment-reject-dialog.component';

const IMAGE_EXTENSION_PATTERN = /\.(png|jpe?g|gif|webp|svg|bmp)(\?.*)?$/i;

@Component({
  selector: 'app-pending-payments-tab',
  standalone: true,
  imports: [
    TranslatePipe,
    LocalizedDatePipe,
    LocalizedCurrencyPipe,
    CommonModule,
    TableModule,
    TagModule,
    ListActionButtonsComponent,
    PdfViewerModalComponent,
    PendingPaymentDetailDialogComponent,
    ImageViewerDialogComponent,
    PendingPaymentApproveDialogComponent,
    PendingPaymentRejectDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pending-payments-tab.component.html',
})
export class PendingPaymentsTabComponent implements OnInit, OnDestroy {
  private readonly api = inject(ReceivablesApiService);
  private readonly receivablesService = inject(ReceivablesApplicationService);
  private readonly destroy$ = new Subject<void>();
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly viewport = inject(ViewportService);

  readonly payments = signal<PendingPayment[]>([]);
  readonly loading = signal(false);
  readonly focusPaymentId = input<string | null>(null);
  readonly focusHandled = output<string>();
  readonly paymentValidated = output<void>();

  readonly approveDialogVisible = signal(false);
  readonly rejectDialogVisible = signal(false);
  readonly selectedPayment = signal<PendingPayment | null>(null);
  readonly voucherViewerVisible = signal(false);
  readonly voucherViewerUrl = signal<string | null>(null);
  readonly pdfViewerVisible = signal(false);
  readonly pdfViewerUrl = signal<SafeResourceUrl | null>(null);
  readonly detailDialogVisible = signal(false);
  readonly detailPayment = signal<PendingPayment | null>(null);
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
    this.receivablesService.pendingPaymentsChange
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

  openApprove(payment: PendingPayment): void {
    this.selectedPayment.set(payment);
    this.approveDialogVisible.set(true);
  }

  openReject(payment: PendingPayment): void {
    this.selectedPayment.set(payment);
    this.rejectDialogVisible.set(true);
  }

  openDetail(payment: PendingPayment): void {
    this.detailPayment.set(payment);
    this.detailDialogVisible.set(true);
  }

  actionsFor(payment: PendingPayment): ListAction[] {
    const actions: ListAction[] = [
      listAction('Ver detalle', 'READ', 'eye', () => this.openDetail(payment), {
        requiredPermissionCode: ReceivablePermission.VIEW_LIST,
      }),
    ];
    actions.push(
      listAction('Aprobar', 'EXECUTE', 'check', () => this.openApprove(payment), {
        requiredPermissionCode: ReceivablePermission.APPROVE_PAYMENT,
      }),
      listAction('Rechazar', 'EXECUTE', 'times', () => this.openReject(payment), {
        requiredPermissionCode: ReceivablePermission.REJECT_PAYMENT,
      }),
    );
    return actions;
  }

  firstVoucherUrl(payment: PendingPayment): string | null {
    if (payment.voucherUrl) return payment.voucherUrl;
    return payment.paymentSplits?.find((split) => split.voucherUrl)?.voucherUrl ?? null;
  }

  onPaymentCompleted(): void {
    this.paymentValidated.emit();
    this.load();
  }

  openVoucher(payment: PendingPayment): void {
    const url = this.firstVoucherUrl(payment);
    if (!url) return;
    this.openVoucherUrl(url);
  }

  openVoucherUrl(url: string): void {
    if (!url) return;
    if (/^https?:\/\//i.test(url)) {
      this.openExternalVoucher(url);
      return;
    }
    this.api
      .loadVoucher(url)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (blob) => this.openVoucherBlob(url, blob),
        error: () => undefined,
      });
  }

  onVoucherViewerVisibleChange(visible: boolean): void {
    if (!visible) this.revokeVoucherUrl();
    this.voucherViewerVisible.set(visible);
  }

  onPdfViewerVisibleChange(visible: boolean): void {
    if (!visible) this.revokeVoucherUrl();
    this.pdfViewerVisible.set(visible);
  }

  private openExternalVoucher(url: string): void {
    if (IMAGE_EXTENSION_PATTERN.test(url)) {
      this.revokeVoucherUrl();
      this.voucherViewerUrl.set(url);
      this.voucherViewerVisible.set(true);
      return;
    }
    this.openPdfViewer(url);
  }

  private openVoucherBlob(sourceUrl: string, blob: Blob): void {
    const objectUrl = URL.createObjectURL(blob);
    if (blob.type.startsWith('image/') || IMAGE_EXTENSION_PATTERN.test(sourceUrl)) {
      this.revokeVoucherUrl();
      this.voucherObjectUrl = objectUrl;
      this.voucherViewerUrl.set(objectUrl);
      this.voucherViewerVisible.set(true);
      return;
    }
    this.revokeVoucherUrl();
    this.voucherObjectUrl = objectUrl;
    this.pdfViewerUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(objectUrl));
    this.pdfViewerVisible.set(true);
  }

  private openPdfViewer(url: string): void {
    this.revokeVoucherUrl();
    this.pdfViewerUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(url));
    this.pdfViewerVisible.set(true);
  }

  private revokeVoucherUrl(): void {
    if (this.voucherObjectUrl) {
      URL.revokeObjectURL(this.voucherObjectUrl);
      this.voucherObjectUrl = null;
    }
  }
}
