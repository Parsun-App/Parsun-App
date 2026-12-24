import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslationService } from '@core/i18n/translation.service';
import { finalize } from 'rxjs';
import { BalanceMovementsReportModalComponent } from '@features/partners/customers/reporting/components/balance-movements-report-modal/balance-movements-report-modal.component';
import { BalanceMovementsReportFilters } from '@features/partners/customers/reporting/models';
import { BalanceMovementsReportApiService } from '@features/partners/customers/reporting/services/api';
import { FileDownloadHelper } from '@shared/utils/file-download.helper';
import { PdfBlobViewerService } from '@shared/services/pdf-blob-viewer.service';
import { ReportActionService } from '@shared/services/report-action.service';
import { localizedReportFileName } from '@shared/utils/report-file-name.helper';

@Component({
  selector: 'app-customer-balance-movements-report-action',
  standalone: true,
  imports: [BalanceMovementsReportModalComponent],
  templateUrl: './customer-balance-movements-report-action.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerBalanceMovementsReportActionComponent {
  private readonly translations = inject(TranslationService);
  private readonly api = inject(BalanceMovementsReportApiService);
  private readonly reports = inject(ReportActionService);
  private readonly viewer = inject(PdfBlobViewerService);

  generatePdf(filters: BalanceMovementsReportFilters): void {
    const title = this.translations.t('partners.customers.balanceMovementsReport');
    this.viewer.showLoading(title);
    this.api
      .getPdf(filters)
      .pipe(finalize(() => this.viewer.loading.set(false)))
      .subscribe({ next: (blob) => this.viewer.open(blob, title) });
  }

  generateExcel(filters: BalanceMovementsReportFilters): void {
    const title = this.translations.t('partners.customers.balanceMovementsReport');
    this.api.getExcel(filters).subscribe({
      next: (blob) =>
        FileDownloadHelper.downloadFromBlob(blob, localizedReportFileName(title, 'xlsx')),
    });
  }

  close(): void {
    this.reports.close();
  }
}
