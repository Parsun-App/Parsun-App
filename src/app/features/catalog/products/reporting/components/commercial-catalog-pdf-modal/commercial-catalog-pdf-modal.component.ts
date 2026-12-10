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
import { PriceTypeApplicationService } from '@features/catalog/price-types/services/application/price-type-application.service';
import { WarehouseApplicationService } from '@features/inventory/warehouses/services/application/warehouse-application.service';
import { CommercialCatalogPdfFilters } from '@features/catalog/products/reporting/models/interfaces/commercial-catalog-pdf-filters.interface';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';

import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';
import { LookupMultiSelectComponent } from '@shared/components/ui/selection/lookup-multi-select/lookup-multi-select.component';
import { SelectComponent } from '@shared/components/ui/selection/select/select.component';
@Component({
  selector: 'app-commercial-catalog-pdf-modal',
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
  templateUrl: './commercial-catalog-pdf-modal.component.html',
})
export class CommercialCatalogPdfModalComponent {
  private readonly categoryService = inject(CategoryApplicationService);
  private readonly priceTypeService = inject(PriceTypeApplicationService);
  private readonly warehouseService = inject(WarehouseApplicationService);

  readonly visible = input(false);
  readonly visibleChange = output<boolean>();
  readonly onGeneratePdf = output<CommercialCatalogPdfFilters>();

  readonly search = signal('');
  readonly categoryIds = signal<string[]>([]);
  readonly warehouseIds = signal<string[]>([]);
  readonly showStock = signal<boolean>(true);
  readonly priceTypeId = signal<string | null>(null);
  readonly active = signal<boolean>(true);
  readonly loading = signal(true);

  private readonly loadOnOpen = effect(() => {
    if (this.visible()) this.loadFilters();
  });

  readonly activeOptions = [
    { value: true, label: 'Solo activos' },
    { value: false, label: 'Solo inactivos' },
    { value: null, label: 'Todos' },
  ];

  readonly categoryOptions = computed(() =>
    this.categoryService.categories().map((c) => ({ value: c.id, label: c.name })),
  );

  readonly warehouseOptions = computed(() =>
    this.warehouseService.simpleWarehouses().map((w) => ({
      value: w.id,
      label: `${w.name} (${w.state})`,
    })),
  );

  readonly showStockOptions = [
    { value: true, label: 'Mostrar stock' },
    { value: false, label: 'No mostrar stock' },
  ];

  readonly priceTypeOptions = computed(() => [
    { value: null, label: 'Sin precio' },
    ...this.priceTypeService.priceTypes().map((pt) => ({ value: pt.id, label: pt.name })),
  ]);

  loadFilters(): void {
    const needsCategories = this.categoryService.categories().length === 0;
    const needsPriceTypes = this.priceTypeService.priceTypes().length === 0;
    const needsWarehouses = this.warehouseService.simpleWarehouses().length === 0;
    if (!needsCategories && !needsPriceTypes && !needsWarehouses) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);

    let completed = 0;
    const total = Number(needsCategories) + Number(needsPriceTypes) + Number(needsWarehouses);
    const checkDone = () => {
      completed++;
      if (completed >= total) this.loading.set(false);
    };

    if (needsCategories) {
      this.categoryService.loadAll({ size: 1000 }).subscribe({ next: checkDone, error: checkDone });
    } else {
      completed++;
    }
    if (needsPriceTypes) {
      this.priceTypeService
        .loadAll({ size: 1000 })
        .subscribe({ next: checkDone, error: checkDone });
    } else {
      completed++;
    }
    if (needsWarehouses) {
      this.warehouseService.loadSimpleWarehouses().subscribe({ next: checkDone, error: checkDone });
    } else {
      completed++;
    }
  }

  private buildFilters(): CommercialCatalogPdfFilters {
    return {
      search: this.search() || undefined,
      categoryIds: this.categoryIds().length ? this.categoryIds() : undefined,
      warehouseIds: this.warehouseIds().length ? this.warehouseIds() : undefined,
      showStock: this.showStock(),
      priceTypeId: this.priceTypeId() ?? undefined,
      active: this.active(),
    };
  }

  generatePdf(): void {
    this.onGeneratePdf.emit(this.buildFilters());
    this.visibleChange.emit(false);
  }
}
