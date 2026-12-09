import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { LanguageService } from '@core/i18n/language.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { CategoryApplicationService } from '@features/catalog/categories/services/application/category-application.service';
import { TopProductsReportFilters } from '@features/analytics/dashboard/reporting/models/interfaces/top-products-report-filters.interface';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
import { LookupMultiSelectComponent } from '@shared/components/ui/selection/lookup-multi-select/lookup-multi-select.component';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';

@Component({
  selector: 'app-top-products-report-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DateInputComponent,
    LookupMultiSelectComponent,
    ReportPdfModalComponent,
    TranslatePipe,
    PermissionDirective,
    FormsModule,
    ButtonModule,
    InputTextModule,
  ],
  templateUrl: './top-products-report-modal.component.html',
})
export class TopProductsReportModalComponent {
  private readonly categoryService = inject(CategoryApplicationService);

  readonly locale = inject(LanguageService).locale;

  readonly visible = input(false);
  readonly visibleChange = output<boolean>();
  readonly onGeneratePdf = output<TopProductsReportFilters>();
  readonly onGenerateExcel = output<TopProductsReportFilters>();

  readonly dateFrom = signal<Date | null>(null);
  readonly dateTo = signal<Date | null>(null);
  readonly categoryIds = signal<string[]>([]);
  readonly limit = signal<number | null>(null);

  readonly dateFormat = computed(() => (this.locale() === 'en-US' ? 'mm/dd/yy' : 'dd/mm/yy'));

  readonly categoryOptions = computed(() =>
    this.categoryService.categories().map((category) => ({
      value: category.id,
      label: category.name,
    })),
  );

  private readonly loadOnOpen = effect(() => {
    if (this.visible()) this.loadCategories();
  });

  loadCategories(): void {
    if (this.categoryService.categories().length > 0) return;
    this.categoryService.loadAll({ size: 1000 }).subscribe({ error: () => undefined });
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

  private buildFilters(): TopProductsReportFilters {
    return {
      dateFrom: this.dateFrom() ? this.formatDate(this.dateFrom()!) : undefined,
      dateTo: this.dateTo() ? this.formatDate(this.dateTo()!) : undefined,
      categoryIds: this.categoryIds().length ? this.categoryIds() : undefined,
      limit: this.limit() && this.limit()! > 0 ? this.limit() : undefined,
    };
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
