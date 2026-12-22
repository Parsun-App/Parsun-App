import { LocalizedCurrencyPipe, LocalizedDatePipe } from '@core/i18n/localized-format.pipe';
import { LanguageService } from '@core/i18n/language.service';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { ViewportService } from '@core/layouts/services/viewport.service';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { Subject, takeUntil } from 'rxjs';
import {
  ListActionButtonsComponent,
  ListAction,
} from '@shared/components/list/list-action-buttons/list-action-buttons.component';
import { listAction } from '@shared/components/list/list-action-builders';
import { ListFilterComponent } from '@shared/components/list/list-filter/list-filter.component';
import { FilterFieldComponent } from '@shared/components/ui/filter-field/filter-field.component';
import { ImageViewerDialogComponent } from '@shared/components/ui/image-viewer-dialog/image-viewer-dialog.component';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
import { PaginatorComponent } from '@shared/components/ui/paginator/paginator.component';
import { PdfViewerModalComponent } from '@shared/components/pdf-viewer-modal/pdf-viewer-modal.component';
import { PendingPaymentDetailDialogComponent } from '@features/finance/treasury/receivables/components/pending-payment-detail-dialog/pending-payment-detail-dialog.component';
import { ReceivablePermission } from '@features/finance/treasury/receivables/permissions';
import { PendingPayment } from '@features/finance/treasury/receivables/models/interfaces/pending-payment.interface';
import {
  ReceivablesApiService,
  ReceivablesSearchParams,
} from '@features/finance/treasury/receivables/services/api/receivables-api.service';
import { ReceivablesApplicationService } from '@features/finance/treasury/receivables/services/application/receivables-application.service';

const IMAGE_EXTENSION_PATTERN = /\.(png|jpe?g|gif|webp|svg|bmp)(\?.*)?$/i;

@Component({
  selector: 'app-payment-history-tab',
  standalone: true,
  imports: [
    TranslatePipe,
    TranslateOptionsPipe,
    LocalizedDatePipe,
    LocalizedCurrencyPipe,
    CommonModule,
    FormsModule,
    ButtonModule,
    SelectModule,
    TableModule,
    TagModule,
    ListActionButtonsComponent,
    ListFilterComponent,
    FilterFieldComponent,
    SearchFieldComponent,
    DateInputComponent,
    PaginatorComponent,
    PdfViewerModalComponent,
    ImageViewerDialogComponent,
    PendingPaymentDetailDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './payment-history-tab.component.html',
})
export class PaymentHistoryTabComponent implements OnInit, OnDestroy {
  private readonly api = inject(ReceivablesApiService);
  private readonly receivablesService = inject(ReceivablesApplicationService);
  private readonly destroy$ = new Subject<void>();
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly viewport = inject(ViewportService);
  protected readonly locale = inject(LanguageService).locale;

  readonly payments = signal<PendingPayment[]>([]);
  readonly loading = signal(false);
  readonly totalRecords = signal(0);
  readonly first = signal(0);
  readonly rows = signal(10);
  readonly searchTerm = signal('');
  readonly filterType = signal('');
  readonly filterDateFrom = signal<Date | null>(null);
  readonly filterDateTo = signal<Date | null>(null);

  readonly detailDialogVisible = signal(false);
  readonly detailPayment = signal<PendingPayment | null>(null);
  readonly voucherViewerVisible = signal(false);
  readonly voucherViewerUrl = signal<string | null>(null);
  readonly pdfViewerVisible = signal(false);
  readonly pdfViewerUrl = signal<SafeResourceUrl | null>(null);
  private voucherObjectUrl: string | null = null;

  readonly typeOptions = [
    { label: 'finance.treasury.receivables.all', value: '' },
    { label: 'finance.treasury.receivables.payment', value: 'PAYMENT' },
    { label: 'finance.treasury.receivables.advance', value: 'ADVANCE' },
  ];

  readonly activeFilterCount = computed(
    () =>
      (this.filterType() ? 1 : 0) + (this.filterDateFrom() ? 1 : 0) + (this.filterDateTo() ? 1 : 0),
  );

  ngOnInit(): void {
    this.load();
    this.receivablesService.customerDebtChange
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
    const page = Math.floor(this.first() / this.rows());
    const size = this.rows();
    const params: ReceivablesSearchParams = { page, size };
    if (this.searchTerm()) params.search = this.searchTerm();
    if (this.filterType()) params.type = this.filterType();
    if (this.filterDateFrom()) params.dateFrom = this.toDateParameter(this.filterDateFrom()!);
    if (this.filterDateTo()) params.dateTo = this.toDateParameter(this.filterDateTo()!);

    this.api
      .getPaymentHistory(params)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.payments.set(response.content ?? []);
          this.totalRecords.set(response.totalElements ?? 0);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  onSearch(value: string): void {
    this.searchTerm.set(value.trim());
    this.first.set(0);
    this.load();
  }

  onPageChange(event: { first?: number; rows?: number }): void {
    this.first.set(event.first ?? 0);
    this.rows.set(event.rows ?? 10);
    this.load();
  }

  applyFilters(): void {
    this.first.set(0);
    this.load();
  }

  clearFilters(): void {
    this.filterType.set('');
    this.filterDateFrom.set(null);
    this.filterDateTo.set(null);
    this.first.set(0);
    this.load();
  }

  openDetail(payment: PendingPayment): void {
    this.detailPayment.set(payment);
    this.detailDialogVisible.set(true);
  }

  actionsFor(payment: PendingPayment): ListAction[] {
    return [
      listAction('Ver detalle', 'READ', 'eye', () => this.openDetail(payment), {
        requiredPermissionCode: ReceivablePermission.VIEW_LIST,
      }),
    ];
  }

  typeLabelKey(payment: PendingPayment): string {
    return payment.isAdvance
      ? 'finance.treasury.receivables.advance'
      : 'finance.treasury.receivables.payment';
  }

  typeSeverity(payment: PendingPayment): 'info' | 'secondary' {
    return payment.isAdvance ? 'info' : 'secondary';
  }

  statusLabelKey(status: string): string {
    const keys: Record<string, string> = {
      PENDING: 'finance.treasury.receivables.statusPending',
      APPROVED: 'finance.treasury.receivables.statusApproved',
      APPLIED: 'finance.treasury.receivables.statusApplied',
      REJECTED: 'finance.treasury.receivables.statusRejected',
      CANCELLED: 'finance.treasury.receivables.statusCancelled',
    };
    return keys[status] ?? status;
  }

  statusSeverity(status: string): 'success' | 'danger' | 'warn' | 'secondary' {
    const keys: Record<string, 'success' | 'danger' | 'warn' | 'secondary'> = {
      PENDING: 'warn',
      APPROVED: 'success',
      APPLIED: 'success',
      REJECTED: 'danger',
      CANCELLED: 'secondary',
    };
    return keys[status] ?? 'secondary';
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

  private toDateParameter(value: Date): string {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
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
