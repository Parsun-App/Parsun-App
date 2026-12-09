import { LanguageService } from '@core/i18n/language.service';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
  input,
  output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { ProductApiService } from '@features/catalog/products/services/api/product-api.service';
import { CategoryApiService } from '@features/catalog/categories/services/api/category-api.service';
import { SupplierApiService } from '@features/partners/suppliers/services/api/supplier-api.service';

export interface PurchasesPdfFilters {
  dateFrom?: string;
  dateTo?: string;
  supplierId?: string;
  statuses?: string[];
  productIds?: string[];
  categoryIds?: string[];
  mode?: 'SIMPLE' | 'DETAILED';
}

interface SelectOption {
  value: string | null;
  label: string;
}

import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { ReportPdfModalComponent } from '@shared/components/ui/report-pdf-modal/report-pdf-modal.component';
import { MultiSelectComponent } from '@shared/components/ui/selection/multi-select/multi-select.component';
import { LookupMultiSelectComponent } from '@shared/components/ui/selection/lookup-multi-select/lookup-multi-select.component';
import { SelectComponent } from '@shared/components/ui/selection/select/select.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
@Component({
  selector: 'app-purchase-pdf-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DateInputComponent,
    ReportPdfModalComponent,
    LoadingSpinnerComponent,
    CancelButtonComponent,
    TranslateOptionsPipe,
    TranslatePipe,
    PermissionDirective,
    CommonModule,
    FormsModule,
    ButtonModule,
    MultiSelectComponent,
    LookupMultiSelectComponent,
    SelectComponent,
    ProgressSpinnerModule,
  ],
  templateUrl: './purchase-pdf-modal.component.html',
})
export class PurchasePdfModalComponent {
  readonly locale = inject(LanguageService).locale;

  private readonly productApi = inject(ProductApiService);
  private readonly categoryApi = inject(CategoryApiService);
  private readonly supplierApi = inject(SupplierApiService);

  readonly visible = input(false);
  readonly visibleChange = output<boolean>();
  readonly onGeneratePdf = output<PurchasesPdfFilters>();

  readonly dateFrom = signal<Date | null>(null);
  readonly dateTo = signal<Date | null>(null);
  readonly statuses = signal<string[]>([]);
  readonly supplierId = signal<string | null>(null);
  readonly productIds = signal<string[]>([]);
  readonly categoryIds = signal<string[]>([]);
  readonly mode = signal<'SIMPLE' | 'DETAILED'>('SIMPLE');

  readonly loading = signal(true);
  private filtersLoaded = false;

  private readonly loadOnOpen = effect(() => {
    if (this.visible()) this.loadFilters();
  });

  readonly statusOptions: SelectOption[] = [
    { value: 'DRAFT', label: 'Borrador' },
    { value: 'CONFIRMED', label: 'Confirmado' },
    { value: 'CANCELLED', label: 'Cancelado' },
  ];

  readonly modeOptions: SelectOption[] = [
    { value: 'SIMPLE', label: 'Simple' },
    { value: 'DETAILED', label: 'Detallado' },
  ];

  readonly supplierOptions = signal<SelectOption[]>([
    { value: null, label: 'Todos los proveedores' },
  ]);
  readonly productOptions = signal<SelectOption[]>([]);
  readonly categoryOptions = signal<SelectOption[]>([]);

  loadFilters(): void {
    if (this.filtersLoaded) {
      this.loading.set(false);
      return;
    }
    this.filtersLoaded = true;
    this.loading.set(true);

    let pending = 3;
    const done = () => {
      pending -= 1;
      if (pending === 0) this.loading.set(false);
    };

    this.supplierApi.getAll({ size: 1000 }).subscribe({
      next: (response) => {
        this.supplierOptions.set([
          { value: null, label: 'Todos los proveedores' },
          ...(response.content ?? []).map((s) => ({ value: s.id, label: s.legalName })),
        ]);
        done();
      },
      error: done,
    });

    this.productApi.getAllSimple().subscribe({
      next: (products) => {
        this.productOptions.set(products.map((p) => ({ value: p.id, label: p.name })));
        done();
      },
      error: done,
    });

    this.categoryApi.getAll({ size: 1000 }).subscribe({
      next: (response) => {
        this.categoryOptions.set(
          (response.content ?? []).map((c) => ({ value: c.id, label: c.name })),
        );
        done();
      },
      error: done,
    });
  }

  onHide(): void {
    this.visibleChange.emit(false);
  }

  generatePdf(): void {
    const filters: PurchasesPdfFilters = {
      dateFrom: this.dateFrom() ? this.formatDate(this.dateFrom()!) : undefined,
      dateTo: this.dateTo() ? this.formatDate(this.dateTo()!) : undefined,
      supplierId: this.supplierId() ?? undefined,
      statuses: this.statuses().length > 0 ? this.statuses() : undefined,
      productIds: this.productIds().length > 0 ? this.productIds() : undefined,
      categoryIds: this.categoryIds().length > 0 ? this.categoryIds() : undefined,
      mode: this.mode(),
    };

    this.onGeneratePdf.emit(filters);
    this.visibleChange.emit(false);
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
