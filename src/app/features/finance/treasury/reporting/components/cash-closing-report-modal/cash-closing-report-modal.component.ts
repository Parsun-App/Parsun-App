import { LanguageService } from '@core/i18n/language.service';
import { TranslationService } from '@core/i18n/translation.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import { CashClosingPermission } from '@features/finance/treasury/reporting/permissions';
import {
  CashClosingReportFilters,
  CashClosingReportType,
} from '@features/finance/treasury/reporting/models/interfaces';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
import { SelectComponent } from '@shared/components/ui/selection/select/select.component';

@Component({
  selector: 'app-cash-closing-report-modal',
  standalone: true,
  imports: [
    ReportPdfModalComponent,
    DateInputComponent,
    SelectComponent,
    TranslatePipe,
    PermissionDirective,
    FormsModule,
    ButtonModule,
  ],
  templateUrl: './cash-closing-report-modal.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CashClosingReportModalComponent {
  private readonly translations = inject(TranslationService);
  readonly locale = inject(LanguageService).locale;

  readonly visible = input(false);
  readonly visibleChange = output<boolean>();
  readonly onGeneratePdf = output<CashClosingReportFilters>();
  readonly onGenerateExcel = output<CashClosingReportFilters>();
  readonly reportPermission = CashClosingPermission.REPORT_PDF;

  readonly date = signal<Date | null>(new Date());
  readonly reportType = signal<CashClosingReportType>('detail');
  readonly dateFormat = computed(() => (this.locale() === 'en-US' ? 'mm/dd/yy' : 'dd/mm/yy'));
  readonly reportOptions = computed(() => [
    {
      value: 'detail' as CashClosingReportType,
      label: this.translations.t('finance.treasury.cashClosing.typeDetail'),
    },
    {
      value: 'summary' as CashClosingReportType,
      label: this.translations.t('finance.treasury.cashClosing.typeSummary'),
    },
  ]);

  onHide(): void {
    this.visibleChange.emit(false);
  }

  generatePdf(): void {
    this.onGeneratePdf.emit(this.buildFilters());
    this.visibleChange.emit(false);
  }

  generateExcel(): void {
    this.onGenerateExcel.emit(this.buildFilters());
    this.visibleChange.emit(false);
  }

  private buildFilters(): CashClosingReportFilters {
    return {
      date: this.date() ? this.formatDate(this.date()!) : undefined,
      reportType: this.reportType(),
    };
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
