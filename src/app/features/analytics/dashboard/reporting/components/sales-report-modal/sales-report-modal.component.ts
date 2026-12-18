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
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { LanguageService } from '@core/i18n/language.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import { SalesReportFilters } from '@features/analytics/dashboard/reporting/models/interfaces/sales-report-filters.interface';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';

const CUSTOMER_ROUTE = '/partners/customers';

@Component({
  selector: 'app-sales-report-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DateInputComponent,
    ReportPdfModalComponent,
    TranslatePipe,
    PermissionDirective,
    FormsModule,
    ButtonModule,
    InputTextModule,
  ],
  templateUrl: './sales-report-modal.component.html',
})
export class SalesReportModalComponent {
  private readonly selection = inject(RecordSelectionService);

  readonly locale = inject(LanguageService).locale;

  readonly visible = input(false);
  readonly visibleChange = output<boolean>();
  readonly onGeneratePdf = output<SalesReportFilters>();
  readonly onGenerateExcel = output<SalesReportFilters>();

  readonly dateFrom = signal<Date | null>(null);
  readonly dateTo = signal<Date | null>(null);
  readonly limit = signal<number | null>(10);
  readonly customers = signal<{ id: string; label: string }[]>([]);

  readonly dateFormat = computed(() => (this.locale() === 'en-US' ? 'mm/dd/yy' : 'dd/mm/yy'));

  openCustomerPicker(): void {
    this.selection.open(CUSTOMER_ROUTE, {
      title: 'analytics.dashboard.salesReportSelectCustomers',
      multiple: true,
      selectedIds: this.customers().map((customer) => customer.id),
      selectedLabel: 'shared.selectedCustomers',
      onConfirm: (items) =>
        this.customers.set(items.map((item) => ({ id: item.id, label: item.label }))),
    });
  }

  removeCustomer(id: string): void {
    this.customers.update((customers) => customers.filter((customer) => customer.id !== id));
  }

  onHide(): void {
    this.visibleChange.emit(false);
  }

  generatePdf(): void {
    this.onGeneratePdf.emit(this.buildFilters());
    this.visibleChange.emit(false);
  }

  generateExcel(): void {
    this.onGenerateExcel.emit(this.buildFilters());
  }

  private buildFilters(): SalesReportFilters {
    return {
      dateFrom: this.dateFrom() ? this.formatDate(this.dateFrom()!) : undefined,
      dateTo: this.dateTo() ? this.formatDate(this.dateTo()!) : undefined,
      limit: this.limit() && this.limit()! > 0 ? this.limit() : undefined,
      customerIds: this.customers().length
        ? this.customers().map((customer) => customer.id)
        : undefined,
    };
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
