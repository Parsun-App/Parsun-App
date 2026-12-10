import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import {
  Component,
  ChangeDetectionStrategy,
  inject,
  signal,
  computed,
  effect,
  input,
  output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { CategoryApplicationService } from '@features/catalog/categories/services/application/category-application.service';
import { WarehouseApplicationService } from '@features/inventory/warehouses/services/application/warehouse-application.service';
import { CatalogPdfFilters } from '@features/catalog/products/reporting/models/interfaces/catalog-pdf-filters.interface';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';

import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';
import { LookupMultiSelectComponent } from '@shared/components/ui/selection/lookup-multi-select/lookup-multi-select.component';
import { SelectComponent } from '@shared/components/ui/selection/select/select.component';
@Component({
  selector: 'app-catalog-pdf-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReportPdfModalComponent,
    LoadingSpinnerComponent,
    TranslatePipe,
    PermissionDirective,
    CommonModule,
    FormsModule,
    ButtonModule,
    LookupMultiSelectComponent,
    SelectComponent,
    ProgressSpinnerModule,
    SearchFieldComponent,
  ],
  templateUrl: './catalog-pdf-modal.component.html',
})
export class CatalogPdfModalComponent {
  private readonly categoryService = inject(CategoryApplicationService);
  private readonly warehouseService = inject(WarehouseApplicationService);

  readonly visible = input(false);
  readonly visibleChange = output<boolean>();
  readonly onGeneratePdf = output<CatalogPdfFilters>();
  readonly onGenerateExcel = output<CatalogPdfFilters>();

  readonly search = signal('');
  readonly categoryIds = signal<string[]>([]);
  readonly warehouseIds = signal<string[]>([]);
  readonly withStock = signal<boolean | null>(null);
  readonly lowStock = signal<boolean | null>(null);
  readonly loading = signal(true);

  private readonly loadOnOpen = effect(() => {
    if (this.visible()) this.loadFilters();
  });

  readonly stockOptions = [
    { value: null, label: 'Todos' },
    { value: true, label: 'Con Stock' },
    { value: false, label: 'Sin Stock' },
  ];

  readonly lowStockOptions = [
    { value: null, label: 'Todos' },
    { value: true, label: 'Solo existencia mínima' },
  ];

  readonly categoryOptions = computed(() =>
    this.categoryService.categories().map((c) => ({ value: c.id, label: c.name })),
  );

  readonly warehouseOptions = computed(() =>
    this.warehouseService
      .simpleWarehouses()
      .map((w) => ({ value: w.id, label: `${w.name} (${w.state})` })),
  );

  loadFilters(): void {
    const needsCategories = this.categoryService.categories().length === 0;
    const needsWarehouses = this.warehouseService.simpleWarehouses().length === 0;
    if (!needsCategories && !needsWarehouses) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    let pending = Number(needsCategories) + Number(needsWarehouses);
    const done = () => {
      pending -= 1;
      if (pending === 0) this.loading.set(false);
    };
    if (needsCategories) {
      this.categoryService.loadAll({ size: 1000 }).subscribe({ next: done, error: done });
    }
    if (needsWarehouses) {
      this.warehouseService.loadSimpleWarehouses().subscribe({ next: done, error: done });
    }
  }

  onHide(): void {
    this.visibleChange.emit(false);
  }

  generateExcel(): void {
    this.onGenerateExcel.emit({
      search: this.search() || undefined,
      categoryIds: this.categoryIds().length ? this.categoryIds() : undefined,
      warehouseIds: this.warehouseIds().length ? this.warehouseIds() : undefined,
      withStock: this.withStock() ?? undefined,
      lowStock: this.lowStock() ?? undefined,
    });
  }

  generatePdf(): void {
    this.onGeneratePdf.emit({
      search: this.search() || undefined,
      categoryIds: this.categoryIds().length ? this.categoryIds() : undefined,
      warehouseIds: this.warehouseIds().length ? this.warehouseIds() : undefined,
      withStock: this.withStock() ?? undefined,
      lowStock: this.lowStock() ?? undefined,
    });
    this.visibleChange.emit(false);
  }
}
