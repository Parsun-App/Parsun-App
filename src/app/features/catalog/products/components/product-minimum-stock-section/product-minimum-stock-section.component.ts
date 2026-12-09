import { TranslatePipe } from '@core/i18n/translate.pipe';
import { StockQuantityPipe } from '@core/i18n/stock-quantity.pipe';
import { forkJoin } from 'rxjs';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputNumberModule } from 'primeng/inputnumber';
import { ProductApplicationService } from '@features/catalog/products/services/application/product-application.service';
import { WarehouseApplicationService } from '@features/inventory/warehouses/services/application/warehouse-application.service';
import { ProductStockByWarehouse } from '@features/catalog/products/models/interfaces/product-stock-by-warehouse.interface';
import { ProductMinimumStockRow } from '@features/catalog/products/models/interfaces/product-minimum-stock-row.interface';

@Component({
  selector: 'app-product-minimum-stock-section',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, InputNumberModule, TranslatePipe, StockQuantityPipe],
  templateUrl: './product-minimum-stock-section.component.html',
})
export class ProductMinimumStockSectionComponent implements OnInit {
  private readonly service = inject(ProductApplicationService);
  private readonly warehouseService = inject(WarehouseApplicationService);

  readonly productId = input<string | null>(null);
  readonly baseUnit = input<string>('UNIT');
  readonly mode = input<'create' | 'edit'>('edit');
  readonly initialRows = input<ProductMinimumStockRow[]>([]);
  readonly minimumsChange = output<ProductMinimumStockRow[]>();
  readonly minimumEdited = output<void>();

  readonly stock = signal<ProductStockByWarehouse[]>([]);
  readonly loading = signal(false);
  readonly hasRows = computed(() => this.stock().length > 0);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    const id = this.productId();
    if (!id) {
      this.warehouseService.loadSimpleWarehouses().subscribe({
        next: (warehouses) => {
          this.stock.set(
            this.mergePendingRows(
              warehouses.map((warehouse) => ({
                warehouseId: warehouse.id,
                warehouseName: warehouse.name,
                quantity: 0,
                minimumStock: 0,
                lastMovementAt: null,
              })),
            ),
          );
          this.loading.set(false);
          this.emitMinimums();
        },
        error: () => this.loading.set(false),
      });
      return;
    }
    forkJoin({
      warehouses: this.warehouseService.loadSimpleWarehouses(),
      stock: this.service.getStock(id),
    }).subscribe({
      next: ({ warehouses, stock }) => {
        const byWarehouse = new Map(stock.map((row) => [row.warehouseId, row]));
        this.stock.set(
          this.mergePendingRows(
            warehouses.map((warehouse) => {
              const existing = byWarehouse.get(warehouse.id);
              return {
                warehouseId: warehouse.id,
                warehouseName: warehouse.name,
                quantity: existing?.quantity ?? 0,
                minimumStock: existing?.minimumStock ?? 0,
                lastMovementAt: existing?.lastMovementAt ?? null,
              };
            }),
          ),
        );
        this.loading.set(false);
        this.emitMinimums();
      },
      error: () => this.loading.set(false),
    });
  }

  private mergePendingRows(rows: ProductStockByWarehouse[]): ProductStockByWarehouse[] {
    const pending = new Map(this.initialRows().map((row) => [row.warehouseId, row]));
    const keepsPendingQuantity = this.mode() === 'create';

    return rows.map((row) => {
      const pendingRow = pending.get(row.warehouseId);
      if (!pendingRow) return row;

      return {
        ...row,
        minimumStock: pendingRow.minimumStock,
        quantity: keepsPendingQuantity ? pendingRow.quantity : row.quantity,
      };
    });
  }

  updateMinimum(row: ProductStockByWarehouse, value: number | null): void {
    row.minimumStock = value ?? 0;
    this.emitMinimums();
    this.minimumEdited.emit();
  }

  onMinimumInput(row: ProductStockByWarehouse, event: Event): void {
    this.updateMinimum(row, Number((event.target as HTMLInputElement).value));
  }

  onQuantityInput(row: ProductStockByWarehouse, event: Event): void {
    this.updateQuantity(row, Number((event.target as HTMLInputElement).value));
  }

  updateQuantity(row: ProductStockByWarehouse, value: number | null): void {
    row.quantity = value ?? 0;
    this.emitMinimums();
    this.minimumEdited.emit();
  }

  isAtMinimum(row: ProductStockByWarehouse): boolean {
    return row.minimumStock > 0 && row.quantity <= row.minimumStock;
  }

  private emitMinimums(): void {
    this.minimumsChange.emit(
      this.stock().map((row) => ({
        warehouseId: row.warehouseId,
        minimumStock: row.minimumStock,
        quantity: row.quantity,
      })),
    );
  }
}
