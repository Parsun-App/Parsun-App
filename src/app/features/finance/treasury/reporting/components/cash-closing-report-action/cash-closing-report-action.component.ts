import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslationService } from '@core/i18n/translation.service';
import { MessageService } from 'primeng/api';
import { finalize } from 'rxjs';
import { CashClosingReportFilters } from '@features/finance/treasury/reporting/models/interfaces';
import { CashClosingReportApiService } from '@features/finance/treasury/reporting/services/api/cash-closing-report-api.service';
import { CashClosingReportModalComponent } from '@features/finance/treasury/reporting/components/cash-closing-report-modal/cash-closing-report-modal.component';
import { PdfBlobViewerService } from '@shared/services/pdf-blob-viewer.service';
import { ReportActionService } from '@shared/services/report-action.service';
import { FileDownloadHelper } from '@shared/utils/file-download.helper';
import { localizedReportFileName } from '@shared/utils/report-file-name.helper';

@Component({
  selector: 'app-cash-closing-report-action',
  standalone: true,
  imports: [CashClosingReportModalComponent],
  templateUrl: './cash-closing-report-action.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CashClosingReportActionComponent {
  private readonly translations = inject(TranslationService);
  private readonly api = inject(CashClosingReportApiService);
  private readonly reports = inject(ReportActionService);
  private readonly viewer = inject(PdfBlobViewerService);
  private readonly messages = inject(MessageService);

  generatePdf(filters: CashClosingReportFilters): void {
    const title = this.translations.t('finance.treasury.cashClosing.reportTitle');
    this.viewer.showLoading(title);
    this.api
      .getPdf(filters)
      .pipe(finalize(() => this.viewer.loading.set(false)))
      .subscribe({
        next: (blob) => this.viewer.open(blob, title),
        error: (error: unknown) => {
          this.viewer.close();
          this.notifyError(error);
        },
      });
  }

  generateExcel(filters: CashClosingReportFilters): void {
    const title = this.translations.t('finance.treasury.cashClosing.reportTitle');
    this.api.getExcel(filters).subscribe({
      next: (blob) =>
        FileDownloadHelper.downloadFromBlob(blob, localizedReportFileName(title, 'xlsx')),
      error: (error: unknown) => this.notifyError(error),
    });
  }

  close(): void {
    this.reports.close();
  }

  private notifyError(error: unknown): void {
    const status = (error as { status?: number }).status;
    const detailKey =
      status === 403
        ? 'finance.treasury.cashClosing.errors.forbidden'
        : status === 400
          ? 'finance.treasury.cashClosing.errors.invalidDate'
          : 'finance.treasury.cashClosing.errors.generic';
    this.messages.add({
      severity: 'error',
      summary: 'Error',
      detail: this.translations.t(detailKey),
      life: 5000,
    });
  }
}
