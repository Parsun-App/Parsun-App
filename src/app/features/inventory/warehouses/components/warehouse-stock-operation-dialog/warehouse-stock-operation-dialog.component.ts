import { LocalizedNumberPipe } from '@core/i18n/localized-format.pipe';
import { LanguageService } from '@core/i18n/language.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  OnChanges,
  SimpleChanges,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';

import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, catchError, map, of } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { MessageService } from 'primeng/api';
import { ProductDetails } from '@features/catalog/products/models/interfaces/product-details.interface';
import { ProductList } from '@features/catalog/products/models/interfaces/product-list.interface';
import { ProductApplicationService } from '@features/catalog/products/services/application/product-application.service';
import { ProductApiService } from '@features/catalog/products/services/api/product-api.service';
import { WarehouseStockItem } from '@features/inventory/warehouses/models/interfaces/warehouse.interfaces';
import { WAREHOUSE_ERROR_MESSAGES } from '@features/inventory/warehouses/messages/error-messages';
import { WAREHOUSE_SUCCESS_MESSAGES } from '@features/inventory/warehouses/messages/success-messages';
import { STOCK_MOVEMENT_PRODUCT_COLUMNS } from '@features/inventory/warehouses/services/application/warehouse-stock-product-lookup.service';
import { WarehouseApplicationService } from '@features/inventory/warehouses/services/application/warehouse-application.service';
import {
  StockOverviewApiService,
  StockOverviewItem,
  StockOverviewResponse,
} from '@features/inventory/warehouses/services/api/stock-overview-api.service';
import {
  ProductPickerFilters,
  ProductPickerItem,
  ProductPickerPage,
} from '@shared/components/product-picker-dialog/product-picker.models';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import {
  LookupItem,
  LookupQuery,
  LookupResult,
} from '@core/layouts/models/lookup-definition.model';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { quantityInputFor } from '@core/units/quantity-input';

export type WarehouseStockOperation = 'entry' | 'exit';

import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
@Component({
  selector: 'app-warehouse-stock-operation-dialog',
  standalone: true,
  imports: [
    CancelButtonComponent,
    TranslatePipe,
    LocalizedNumberPipe,
    ReactiveFormsModule,
    ButtonModule,
    ModalComponent,
    InputNumberModule,
    TextareaModule,
  ],
  templateUrl: './warehouse-stock-operation-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WarehouseStockOperationDialogComponent implements OnChanges {
  readonly locale = inject(LanguageService).locale;
  private readonly warehouseService = inject(WarehouseApplicationService);
  private readonly productService = inject(ProductApplicationService);
  private readonly productApi = inject(ProductApiService);
  private readonly stockOverviewApi = inject(StockOverviewApiService);
  private readonly messageService = inject(MessageService);
  private readonly selection = inject(RecordSelectionService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly units = inject(CompanyUnitsService);

  readonly warehouseId = input<string | null>(null);
  readonly warehouseName = input('');
  readonly operation = input<WarehouseStockOperation>('entry');
  readonly visible = model(false);
  readonly completed = output<void>();

  readonly submitting = signal(false);
  readonly stockLoading = signal(false);
  readonly pickerLineIndex = signal(0);
  readonly excludedProductIds = signal<Set<string>>(new Set());
  readonly pickedProductLabels = signal<Map<string, string>>(new Map());
  readonly pickedAvailability = signal<Map<string, number>>(new Map());
  readonly lineCount = signal(0);
  readonly stock = signal<WarehouseStockItem[]>([]);
  readonly form = this.formBuilder.group({
    lines: this.formBuilder.array<FormGroup>([], Validators.required),
  });
  readonly loadPickerProducts = (filters: ProductPickerFilters): Observable<ProductPickerPage> =>
    this.operation() === 'exit'
      ? this.loadStockPickerProducts(filters)
      : this.loadCatalogPickerProducts(filters);

  readonly compositeDetails = signal(new Map<string, ProductDetails>());
  readonly unitByProduct = signal(new Map<string, string>());

  get lines(): FormArray {
    return this.form.controls.lines;
  }

  get title(): string {
    return this.operation() === 'entry'
      ? 'Registrar Entrada de Stock'
      : 'Registrar Salida de Stock';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue) this.initialize();
  }

  addLine(): FormGroup {
    const line = this.createLine();
    this.lines.push(line);
    this.lineCount.set(this.lines.length);
    return line;
  }

  addProduct(): void {
    const emptyIndex = this.lines.controls.findIndex((line) => !line.get('productId')?.value);
    const index = emptyIndex >= 0 ? emptyIndex : this.lines.length;
    this.openProductPicker(index);
  }

  removeLine(index: number): void {
    if (index >= 0 && index < this.lines.length) {
      this.lines.removeAt(index);
      this.lineCount.set(this.lines.length);
    }
  }

  onProductSelected(productId: string | null): void {
    if (!productId) return;
    const knownUnit = this.unitByProduct().has(productId);
    const compositeKnown = this.compositeDetails().has(productId);
    if (knownUnit && compositeKnown) return;
    this.productService.getById(productId).subscribe({
      next: (details) => {
        this.unitByProduct.update((current) =>
          new Map(current).set(productId, details.baseUnit ?? 'UNIT'),
        );
        if (!details.components?.length) return;
        this.compositeDetails.update((current) => new Map(current).set(productId, details));
      },
      error: () => {},
    });
  }

  allowsDecimalsFor(productId: string | null): boolean {
    if (!productId) return true;
    return this.units.allowsDecimals(this.unitByProduct().get(productId));
  }

  quantityMin(productId: string | null): number {
    return quantityInputFor(this.allowsDecimalsFor(productId)).min;
  }

  quantityStep(productId: string | null): number {
    return quantityInputFor(this.allowsDecimalsFor(productId)).step;
  }

  quantityMaxFractionDigits(productId: string | null): number {
    return quantityInputFor(this.allowsDecimalsFor(productId)).maxFractionDigits;
  }

  openProductPicker(index: number): void {
    const selected = new Set<string>();
    this.lines.controls.forEach((line, lineIndex) => {
      if (lineIndex === index) return;
      const productId = line.get('productId')?.value;
      if (productId) selected.add(productId);
    });
    this.excludedProductIds.set(selected);
    this.pickerLineIndex.set(index);
    this.selection.open('/catalog/products', {
      title: 'shared.products',
      multiple: true,
      selectedLabel: 'shared.selectedProducts',
      columns: STOCK_MOVEMENT_PRODUCT_COLUMNS,
      loader: (query) => this.loadProductLookup(query),
      onConfirm: (items) => this.onProductsPicked(items),
    });
  }

  private loadProductLookup(query: LookupQuery): Observable<LookupResult> {
    return this.loadPickerProducts({
      search: query.search || undefined,
      page: query.page,
      size: query.size,
      withStock: this.operation() === 'exit',
    }).pipe(
      map((page) => ({
        items: page.content
          .filter((product) => !this.excludedProductIds().has(product.id))
          .map((product) => ({
            id: product.id,
            label: product.name,
            description: product.code,
            cells: {
              code: product.code,
              name: product.name,
              category: product.categoryName,
              price: `$${product.price.toFixed(2)}`,
              stock: String(product.totalStock),
            },
            data: product,
          })),
        total: page.totalElements,
      })),
    );
  }

  onProductsPicked(items: readonly LookupItem[]): void {
    items.forEach((item, index) => {
      const product = item.data as ProductPickerItem | undefined;
      if (!product) return;
      const line = index === 0 ? this.targetLine() : this.nextAvailableLine();
      line.patchValue({ productId: product.id });
      this.pickedProductLabels.update((labels) => new Map(labels).set(product.id, product.name));
      this.pickedAvailability.update((availability) =>
        new Map(availability).set(product.id, product.totalStock),
      );
      if (product.baseUnit) {
        this.unitByProduct.update((current) => new Map(current).set(product.id, product.baseUnit!));
      }
      this.onProductSelected(product.id);
    });
  }

  private targetLine(): FormGroup {
    const line = this.lines.at(this.pickerLineIndex()) as FormGroup | null;
    return line ?? this.nextAvailableLine();
  }

  private nextAvailableLine(): FormGroup {
    const empty = this.lines.controls.find((line) => !line.get('productId')?.value) as
      | FormGroup
      | undefined;
    return empty ?? this.addLine();
  }

  productLabel(productId: string | null): string {
    const labels = this.pickedProductLabels();
    const stock = this.stock();
    if (!productId) return '';
    return (
      labels.get(productId) ?? stock.find((item) => item.productId === productId)?.productName ?? ''
    );
  }

  compositeComponents(productId: string | null): ProductDetails['components'] {
    const details = this.compositeDetails();
    return productId ? (details.get(productId)?.components ?? []) : [];
  }

  currentStock(productId: string | null): number {
    const picked = this.pickedAvailability();
    const stock = this.stock();
    if (!productId) return 0;
    return (
      picked.get(productId) ?? stock.find((item) => item.productId === productId)?.quantity ?? 0
    );
  }

  resultingStock(productId: string | null, quantity: number | null): number {
    const current = this.currentStock(productId);
    const amount = quantity ?? 0;
    return this.operation() === 'entry' ? current + amount : current - amount;
  }

  lineVariation(index: number): number {
    const line = this.lines.at(index);
    const quantity = line?.get('quantity')?.value;
    if (typeof quantity !== 'number' || !Number.isFinite(quantity)) return 0;
    return this.operation() === 'entry' ? quantity : -quantity;
  }

  exceedsStock(index: number): boolean {
    if (this.operation() !== 'exit') return false;
    const line = this.lines.at(index);
    const productId = line?.get('productId')?.value as string | null;
    const quantity = line?.get('quantity')?.value;
    if (!productId || typeof quantity !== 'number' || !Number.isFinite(quantity)) return false;
    return quantity - this.currentStock(productId) > 0.000001;
  }

  hasExceededStock(): boolean {
    return this.lines.controls.some((_, index) => this.exceedsStock(index));
  }

  submit(): void {
    if (this.form.invalid || this.hasExceededStock()) {
      this.form.markAllAsTouched();
      return;
    }
    const warehouseId = this.warehouseId();
    if (!warehouseId) return;
    const values = this.form.getRawValue().lines;
    const items = values.map((line) => ({
      productId: line['productId']!,
      quantity: line['quantity']!,
      notes: (line['notes'] ?? '').trim(),
    }));
    const request =
      this.operation() === 'entry'
        ? this.warehouseService.addEntry(warehouseId, { items })
        : this.warehouseService.addExit(warehouseId, { items });

    this.submitting.set(true);
    request.subscribe({
      next: () => {
        this.submitting.set(false);
        this.visible.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail:
            this.operation() === 'entry'
              ? WAREHOUSE_SUCCESS_MESSAGES.registerEntry
              : WAREHOUSE_SUCCESS_MESSAGES.registerExit,
          life: 3000,
        });
        this.completed.emit();
      },
      error: () => {
        this.submitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail:
            this.operation() === 'entry'
              ? WAREHOUSE_ERROR_MESSAGES.registerEntry
              : WAREHOUSE_ERROR_MESSAGES.registerExit,
          life: 5000,
        });
      },
    });
  }

  private initialize(): void {
    this.form.setControl('lines', this.formBuilder.array<FormGroup>([], Validators.required));
    this.lineCount.set(0);
    this.stock.set([]);
    this.compositeDetails.set(new Map());
    this.unitByProduct.set(new Map());
    this.pickedProductLabels.set(new Map());
    this.pickedAvailability.set(new Map());
    const warehouseId = this.warehouseId();
    if (!warehouseId) return;
    this.stockLoading.set(true);
    this.warehouseService
      .getStock(warehouseId)
      .pipe(catchError(() => of([])))
      .subscribe((stock) => {
        this.stock.set(stock);
        this.stockLoading.set(false);
      });
  }

  private loadCatalogPickerProducts(filters: ProductPickerFilters): Observable<ProductPickerPage> {
    const stockByProduct = new Map(this.stock().map((item) => [item.productId, item.quantity]));
    return this.productApi
      .getAll({
        search: filters.search,
        categoryId: filters.categoryId,
        composite: filters.composite,
        active: true,
        page: filters.page,
        size: filters.size,
      })
      .pipe(
        map((response) => ({
          content: response.content.map((product) =>
            this.toCatalogPickerItem(product, stockByProduct.get(product.id) ?? 0),
          ),
          totalElements: response.totalElements,
          totalPages: response.totalPages,
          number: response.number,
        })),
      );
  }

  private loadStockPickerProducts(filters: ProductPickerFilters): Observable<ProductPickerPage> {
    const warehouseId = this.warehouseId();
    if (!warehouseId) {
      return of({ content: [], totalElements: 0, totalPages: 0, number: 0 });
    }
    return this.stockOverviewApi
      .getOverview({
        groupBy: 'NONE',
        warehouseIds: [warehouseId],
        withStock: true,
        search: filters.search,
        categoryIds: filters.categoryId ? [filters.categoryId] : [],
        productIds: [],
        page: filters.page,
        size: filters.size,
      })
      .pipe(
        map((response: StockOverviewResponse) => {
          const page = response.stock;
          if (!page) {
            return { content: [], totalElements: 0, totalPages: 0, number: 0 };
          }
          return {
            content: page.content.map((item) => this.toStockPickerItem(item)),
            totalElements: page.totalElements,
            totalPages: page.totalPages,
            number: page.number,
          };
        }),
      );
  }

  private toCatalogPickerItem(product: ProductList, totalStock: number): ProductPickerItem {
    return {
      id: product.id,
      code: product.code,
      name: product.name,
      categoryName: product.categoryName ?? '',
      active: product.active,
      composite: product.composite,
      baseUnit: product.baseUnit,
      price: product.purchasePrice ?? product.productPrices?.[0]?.price ?? 0,
      totalStock,
      stockItems: [],
    };
  }

  private toStockPickerItem(item: StockOverviewItem): ProductPickerItem {
    return {
      id: item.productId,
      code: item.productCode,
      name: item.productName,
      categoryName: item.categoryName ?? '',
      active: true,
      composite: item.composite,
      price: 0,
      totalStock: item.quantity,
      stockItems: [],
    };
  }

  private createLine(): FormGroup {
    return this.formBuilder.group({
      productId: [null as string | null, Validators.required],
      quantity: [1, [Validators.required, Validators.min(0.001)]],
      notes: ['', [Validators.required, Validators.pattern(/\S/)]],
    });
  }
}
