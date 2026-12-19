import { LanguageService } from '@core/i18n/language.service';
import { LocalizedNumberPipe } from '@core/i18n/localized-format.pipe';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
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
import {
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { MessageService } from 'primeng/api';
import { catchError, map, of } from 'rxjs';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import {
  LookupItem,
} from '@core/layouts/models/lookup-definition.model';
import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { ProductPickerItem } from '@shared/components/product-picker-dialog/product-picker.models';
import { WarehouseStockItem } from '@features/inventory/warehouses/models/interfaces/warehouse.interfaces';
import { WAREHOUSE_ERROR_MESSAGES } from '@features/inventory/warehouses/messages/error-messages';
import { WAREHOUSE_SUCCESS_MESSAGES } from '@features/inventory/warehouses/messages/success-messages';
import { WarehouseApplicationService } from '@features/inventory/warehouses/services/application/warehouse-application.service';
import {
  STOCK_MOVEMENT_PRODUCT_COLUMNS,
  WarehouseStockProductLookupService,
} from '@features/inventory/warehouses/services/application/warehouse-stock-product-lookup.service';

export type StockAdjustmentDirection = 'add' | 'remove';

const QUANTITY_TOLERANCE = 0.000001;

@Component({
  selector: 'app-warehouse-stock-adjustment-dialog',
  standalone: true,
  imports: [
    CancelButtonComponent,
    TranslatePipe,
    TranslateOptionsPipe,
    LocalizedNumberPipe,
    ReactiveFormsModule,
    ButtonModule,
    ModalComponent,
    InputNumberModule,
    SelectModule,
    TextareaModule,
  ],
  templateUrl: './warehouse-stock-adjustment-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WarehouseStockAdjustmentDialogComponent implements OnChanges {
  readonly locale = inject(LanguageService).locale;
  private readonly warehouseService = inject(WarehouseApplicationService);
  private readonly lookup = inject(WarehouseStockProductLookupService);
  private readonly selection = inject(RecordSelectionService);
  private readonly messageService = inject(MessageService);
  private readonly formBuilder = inject(FormBuilder);

  readonly warehouseId = input<string | null>(null);
  readonly warehouseName = input('');
  readonly visible = model(false);
  readonly completed = output<void>();

  readonly directionOptions = [
    { label: 'inventory.warehouses.add', value: 'add' },
    { label: 'inventory.warehouses.remove', value: 'remove' },
  ];

  readonly submitting = signal(false);
  readonly stockLoading = signal(false);
  readonly stock = signal<WarehouseStockItem[]>([]);
  readonly pickedProductLabels = signal(new Map<string, string>());
  readonly pickedAvailability = signal(new Map<string, number>());
  readonly lineCount = signal(0);
  readonly excludedProductIds = signal(new Set<string>());
  readonly form = this.formBuilder.group({
    lines: this.formBuilder.array<FormGroup>([], Validators.required),
    notes: ['', [Validators.required, Validators.pattern(/\S/)]],
  });
  private pickerLineIndex = 0;

  get lines(): FormArray {
    return this.form.controls.lines;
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

  openProductPicker(index: number): void {
    const selected = new Set<string>();
    this.lines.controls.forEach((line, lineIndex) => {
      if (lineIndex === index) return;
      const productId = line.get('productId')?.value;
      if (productId) selected.add(productId);
    });
    this.excludedProductIds.set(selected);
    this.pickerLineIndex = index;
    const warehouseId = this.warehouseId();
    if (!warehouseId) return;
    const baseLoader = this.lookup.stockLoader(warehouseId);
    this.selection.open('/catalog/products', {
      title: 'shared.products',
      multiple: true,
      selectedLabel: 'shared.selectedProducts',
      columns: STOCK_MOVEMENT_PRODUCT_COLUMNS,
      loader: (query) =>
        baseLoader(query).pipe(
          map((result) => ({
            items: result.items.filter((item) => !selected.has(item.id)),
            total: result.total,
          })),
        ),
      onConfirm: (items) => this.onProductsPicked(items),
    });
  }

  onProductsPicked(items: readonly LookupItem[]): void {
    items.forEach((item, index) => {
      const product = item.data as ProductPickerItem | undefined;
      if (!product) return;
      const line = index === 0 ? this.targetLine() : this.nextAvailableLine();
      line.patchValue({
        productId: product.id,
        direction: 'add',
        quantity: null,
      });
      this.pickedProductLabels.update((labels) => new Map(labels).set(product.id, product.name));
      this.pickedAvailability.update((availability) =>
        new Map(availability).set(product.id, product.totalStock),
      );
    });
  }

  productLabel(productId: string | null): string {
    const labels = this.pickedProductLabels();
    const stock = this.stock();
    if (!productId) return '';
    return labels.get(productId) ?? stock.find((item) => item.productId === productId)?.productName ?? '';
  }

  currentStock(productId: string | null): number {
    const picked = this.pickedAvailability();
    const stock = this.stock();
    if (!productId) return 0;
    return (
      picked.get(productId) ?? stock.find((item) => item.productId === productId)?.quantity ?? 0
    );
  }

  lineAdjustment(index: number): number {
    const line = this.lines.at(index);
    const quantity = line?.get('quantity')?.value;
    if (typeof quantity !== 'number' || !Number.isFinite(quantity)) return 0;
    const direction = line?.get('direction')?.value as StockAdjustmentDirection;
    return direction === 'remove' ? -quantity : quantity;
  }

  resultingStock(index: number): number {
    const productId = this.lines.at(index)?.get('productId')?.value as string | null;
    return this.currentStock(productId) + this.lineAdjustment(index);
  }

  exceedsStock(index: number): boolean {
    const line = this.lines.at(index);
    const direction = line?.get('direction')?.value as StockAdjustmentDirection;
    if (direction !== 'remove') return false;
    const productId = line?.get('productId')?.value as string | null;
    const quantity = line?.get('quantity')?.value;
    if (!productId || typeof quantity !== 'number' || !Number.isFinite(quantity)) return false;
    return quantity - this.currentStock(productId) > QUANTITY_TOLERANCE;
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
    const { lines, notes } = this.form.getRawValue();
    const items = lines.map((line) => ({
      productId: line['productId']!,
      adjustment:
        line['direction'] === 'remove'
          ? -(line['quantity'] ?? 0)
          : (line['quantity'] ?? 0),
    }));
    if (!items.length) return;
    this.submitting.set(true);
    this.warehouseService
      .adjustStock(warehouseId, {
        items,
        notes: (notes ?? '').trim(),
      })
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.visible.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Éxito',
            detail: WAREHOUSE_SUCCESS_MESSAGES.registerAdjustment,
            life: 3000,
          });
          this.completed.emit();
        },
        error: () => {
          this.submitting.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: WAREHOUSE_ERROR_MESSAGES.registerAdjustment,
            life: 5000,
          });
        },
      });
  }

  private initialize(): void {
    this.form.setControl('lines', this.formBuilder.array<FormGroup>([], Validators.required));
    this.lineCount.set(0);
    this.form.controls.notes.setValue('');
    this.stock.set([]);
    this.pickedProductLabels.set(new Map());
    this.pickedAvailability.set(new Map());
    this.excludedProductIds.set(new Set());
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

  private createLine(): FormGroup {
    return this.formBuilder.group({
      productId: [null as string | null, Validators.required],
      direction: ['add' as StockAdjustmentDirection, Validators.required],
      quantity: [null as number | null, [Validators.required, Validators.min(0.0001)]],
    });
  }

  private targetLine(): FormGroup {
    const line = this.lines.at(this.pickerLineIndex) as FormGroup | null;
    return line ?? this.nextAvailableLine();
  }

  private nextAvailableLine(): FormGroup {
    const empty = this.lines.controls.find((line) => !line.get('productId')?.value) as
      | FormGroup
      | undefined;
    return empty ?? this.addLine();
  }
}
