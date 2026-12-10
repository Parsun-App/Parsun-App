import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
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
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CategoryApplicationService } from '@features/catalog/categories/services/application/category-application.service';
import { WarehouseApplicationService } from '@features/inventory/warehouses/services/application/warehouse-application.service';
import { PurchaseInventoryReportFilters } from '@features/procurement/purchases/reporting/services/api/purchase-inventory-report-api.service';

import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';
import { LookupMultiSelectComponent } from '@shared/components/ui/selection/lookup-multi-select/lookup-multi-select.component';

@Component({
  selector: 'app-purchase-inventory-report-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReportPdfModalComponent,
    LoadingSpinnerComponent,
    LookupMultiSelectComponent,
    TranslatePipe,
    PermissionDirective,
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
  ],
  templateUrl: './purchase-inventory-report-modal.component.html',
})
export class PurchaseInventoryReportModalComponent {
  private readonly categoryService = inject(CategoryApplicationService);
  private readonly warehouseService = inject(WarehouseApplicationService);

  readonly visible = input(false);
  readonly visibleChange = output<boolean>();
  readonly onGeneratePdf = output<PurchaseInventoryReportFilters>();
  readonly onGenerateExcel = output<PurchaseInventoryReportFilters>();

  readonly warehouseIds = signal<string[]>([]);
  readonly categoryIds = signal<string[]>([]);
  readonly search = signal('');
  readonly loading = signal(true);

  private readonly loadOnOpen = effect(() => {
    if (this.visible()) this.loadFilters();
  });

  readonly categoryOptions = computed(() =>
    this.categoryService.categories().map((category) => ({
      value: category.id,
      label: category.name,
    })),
  );

  readonly warehouseOptions = computed(() =>
    this.warehouseService.simpleWarehouses().map((warehouse) => ({
      value: warehouse.id,
      label: `${warehouse.name} (${warehouse.state})`,
    })),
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

  generatePdf(): void {
    this.onGeneratePdf.emit(this.buildFilters());
    this.visibleChange.emit(false);
  }

  generateExcel(): void {
    this.onGenerateExcel.emit(this.buildFilters());
    this.visibleChange.emit(false);
  }

  private buildFilters(): PurchaseInventoryReportFilters {
    return {
      warehouseIds: this.warehouseIds().length ? this.warehouseIds() : undefined,
      categoryIds: this.categoryIds().length ? this.categoryIds() : undefined,
      search: this.search().trim() || undefined,
    };
  }
}
