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
import { CategoryApplicationService } from '@features/catalog/categories/services/application/category-application.service';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { WarehouseApplicationService } from '@features/inventory/warehouses/services/application/warehouse-application.service';
import { MovementsPdfFilters } from '@features/inventory/warehouses/reporting/models/interfaces/movements-pdf-filters.interface';

import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';
import { LookupMultiSelectComponent } from '@shared/components/ui/selection/lookup-multi-select/lookup-multi-select.component';
import { MultiSelectComponent } from '@shared/components/ui/selection/multi-select/multi-select.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
@Component({
  selector: 'app-movements-pdf-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DateInputComponent,
    ReportPdfModalComponent,
    LoadingSpinnerComponent,
    LookupMultiSelectComponent,
    MultiSelectComponent,
    TranslatePipe,
    PermissionDirective,
    CommonModule,
    FormsModule,
    ButtonModule,
    ProgressSpinnerModule,
  ],
  templateUrl: './movements-pdf-modal.component.html',
})
export class MovementsPdfModalComponent {
  private readonly warehouseService = inject(WarehouseApplicationService);
  private readonly categoryService = inject(CategoryApplicationService);

  readonly visible = input(false);
  readonly visibleChange = output<boolean>();
  readonly onGeneratePdf = output<MovementsPdfFilters>();
  readonly onGenerateExcel = output<MovementsPdfFilters>();

  readonly warehouseIds = signal<string[]>([]);
  readonly categoryIds = signal<string[]>([]);
  readonly movementTypes = signal<string[]>([]);
  readonly from = signal<Date | null>(null);
  readonly to = signal<Date | null>(null);
  readonly loading = signal(true);

  private readonly loadOnOpen = effect(() => {
    if (this.visible()) this.loadFilters();
  });

  readonly movementTypeOptions = [
    { value: 'ENTRY', label: 'Entrada' },
    { value: 'EXIT', label: 'Salida' },
    { value: 'ADJUSTMENT', label: 'Ajuste' },
    { value: 'TRANSFER_IN', label: 'Transferencia Entrada' },
    { value: 'TRANSFER_OUT', label: 'Transferencia Salida' },
    { value: 'COMPONENT_EXIT', label: 'Salida Componente' },
  ];

  readonly warehouseOptions = computed(() =>
    this.warehouseService.simpleWarehouses().map((w) => ({
      value: w.id,
      label: `${w.name} (${w.state})`,
    })),
  );

  readonly categoryOptions = computed(() =>
    this.categoryService.categories().map((c) => ({ value: c.id, label: c.name })),
  );

  loadFilters(): void {
    const needsWarehouses = this.warehouseService.simpleWarehouses().length === 0;
    const needsCategories = this.categoryService.categories().length === 0;
    if (!needsWarehouses && !needsCategories) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    let completed = 0;
    const done = () => {
      completed++;
      if (completed >= Number(needsWarehouses) + Number(needsCategories)) {
        this.loading.set(false);
      }
    };
    if (needsWarehouses)
      this.warehouseService.loadSimpleWarehouses().subscribe({ next: done, error: done });
    else completed++;
    if (needsCategories)
      this.categoryService.loadAll({ size: 1000 }).subscribe({ next: done, error: done });
    else completed++;
  }

  private buildFilters(): MovementsPdfFilters {
    return {
      warehouseIds: this.warehouseIds().length ? this.warehouseIds() : undefined,
      categoryIds: this.categoryIds().length ? this.categoryIds() : undefined,
      movementTypes: this.movementTypes().length ? this.movementTypes() : undefined,
      from: this.from() ? formatDate(this.from()!) : undefined,
      to: this.to() ? formatDate(this.to()!) : undefined,
    };
  }

  generatePdf(): void {
    this.onGeneratePdf.emit(this.buildFilters());
    this.visibleChange.emit(false);
  }

  generateExcel(): void {
    this.onGenerateExcel.emit(this.buildFilters());
  }
}

function formatDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
