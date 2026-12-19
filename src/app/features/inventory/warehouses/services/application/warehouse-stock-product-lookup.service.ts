import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of } from 'rxjs';
import {
  LookupColumn,
  LookupItem,
  LookupQuery,
  LookupResult,
} from '@core/layouts/models/lookup-definition.model';
import { ProductPickerItem } from '@shared/components/product-picker-dialog/product-picker.models';
import { ProductApiService } from '@features/catalog/products/services/api/product-api.service';
import { ProductList } from '@features/catalog/products/models/interfaces/product-list.interface';
import { WarehouseStockItem } from '@features/inventory/warehouses/models/interfaces/warehouse.interfaces';
import {
  StockOverviewApiService,
  StockOverviewItem,
  StockOverviewResponse,
} from '@features/inventory/warehouses/services/api/stock-overview-api.service';
import { WarehouseApiService } from '@features/inventory/warehouses/services/api/warehouse-api.service';

export const STOCK_MOVEMENT_PRODUCT_COLUMNS: readonly LookupColumn[] = [
  {
    key: 'code',
    label: 'finance.treasury.paymentmethods.code',
    width: '8rem',
    mono: true,
    muted: true,
  },
  { key: 'name', label: 'finance.treasury.paymentmethods.name', emphasis: true },
  { key: 'category', label: 'finance.billing.invoices.category' },
  { key: 'stock', label: 'shared.stock', width: '8rem', alignRight: true, unit: true },
];

@Injectable({ providedIn: 'root' })
export class WarehouseStockProductLookupService {
  private readonly productApi = inject(ProductApiService);
  private readonly stockOverviewApi = inject(StockOverviewApiService);
  private readonly warehouseApi = inject(WarehouseApiService);

  catalogLoader(
    stock: readonly WarehouseStockItem[],
  ): (query: LookupQuery) => Observable<LookupResult> {
    const stockByProduct = new Map(stock.map((item) => [item.productId, item.quantity]));
    return (query) =>
      this.productApi
        .getAll({
          search: query.search || undefined,
          active: true,
          page: query.page,
          size: query.size,
        })
        .pipe(
          map((response) => ({
            items: response.content.map((product) =>
              this.productLookupItem(product, stockByProduct.get(product.id) ?? 0),
            ),
            total: response.totalElements,
          })),
        );
  }

  stockLoader(warehouseId: string): (query: LookupQuery) => Observable<LookupResult> {
    return (query) =>
      this.stockOverviewApi
        .getOverview({
          groupBy: 'NONE',
          warehouseIds: [warehouseId],
          withStock: true,
          search: query.search || undefined,
          categoryIds: [],
          productIds: [],
          page: query.page,
          size: query.size,
        })
        .pipe(
          map((response: StockOverviewResponse) => {
            const page = response.stock;
            if (!page) return { items: [], total: 0 };
            return {
              items: page.content.map((item) => this.stockLookupItem(item)),
              total: page.totalElements,
            };
          }),
        );
  }

  destinationStock(
    warehouseId: string,
    productIds: readonly string[],
  ): Observable<Map<string, number>> {
    const unique = [...new Set(productIds)];
    if (!unique.length) return of(new Map<string, number>());
    return forkJoin(
      unique.map((productId) =>
        this.stockOverviewApi
          .getOverview({
            groupBy: 'NONE',
            warehouseIds: [warehouseId],
            productIds: [productId],
            categoryIds: [],
            page: 0,
            size: 1,
          })
          .pipe(map((response) => response.stock?.content[0]?.quantity ?? 0)),
      ),
    ).pipe(map((quantities) => new Map(unique.map((id, index) => [id, quantities[index]]))));
  }

  warehouseLoader(
    excludedWarehouseId: string | null,
  ): (query: LookupQuery) => Observable<LookupResult> {
    return (query) =>
      this.warehouseApi
        .getAll({
          search: query.search || undefined,
          active: true,
          page: query.page,
          size: query.size,
          orderBy: 'name',
          orderDir: 'asc',
        })
        .pipe(
          map((response) => ({
            items: response.content
              .filter((warehouse) => warehouse.id !== excludedWarehouseId)
              .map((warehouse) => ({
                id: warehouse.id,
                label: warehouse.name,
                description: '',
                cells: {
                  name: warehouse.name,
                  active: warehouse.active ? 'Activo' : 'Inactivo',
                },
                data: warehouse,
              })),
            total: response.totalElements,
          })),
        );
  }

  private productLookupItem(product: ProductList, totalStock: number): LookupItem {
    const item: ProductPickerItem = {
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
    return {
      id: product.id,
      label: product.name,
      description: product.code,
      cells: {
        code: product.code,
        name: product.name,
        category: product.categoryName ?? '',
        stock: String(totalStock),
      },
      data: item,
    };
  }

  private stockLookupItem(stock: StockOverviewItem): LookupItem {
    const item: ProductPickerItem = {
      id: stock.productId,
      code: stock.productCode,
      name: stock.productName,
      categoryName: stock.categoryName ?? '',
      active: true,
      composite: stock.composite,
      price: 0,
      totalStock: stock.quantity,
      stockItems: [],
    };
    return {
      id: stock.productId,
      label: stock.productName,
      description: stock.productCode,
      cells: {
        code: stock.productCode,
        name: stock.productName,
        category: stock.categoryName ?? '',
        stock: String(stock.quantity),
      },
      data: item,
    };
  }
}
