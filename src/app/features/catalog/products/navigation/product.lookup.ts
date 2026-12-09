import { Injector } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, switchMap } from 'rxjs';
import {
  LookupColumn,
  LookupDefinition,
  LookupFilterSources,
} from '@core/layouts/models/lookup-definition.model';
import {
  ProductApiService,
  ProductFilters,
} from '@features/catalog/products/services/api/product-api.service';
import { CategoryApiService } from '@features/catalog/categories/services/api/category-api.service';
import { documentListAction } from '@shared/models/document-list-action';
import {
  arrayLookupFilter,
  booleanLookupFilter,
  lookupOption,
  pageLookupResult,
  textLookupFilter,
} from '@shared/utils/navigation-lookup';

const ACTIVE_OPTIONS = [lookupOption('Activos', 'true'), lookupOption('Inactivos', 'false')];

const COMPOSITE_OPTIONS = [
  lookupOption('Todos', ''),
  lookupOption('Simples', 'false'),
  lookupOption('Compuestos', 'true'),
];

const LOW_STOCK_OPTIONS = [lookupOption('Todos', ''), lookupOption('Solo stock mínimo', 'true')];

const PRODUCT_COLUMNS: readonly LookupColumn[] = [
  {
    key: 'code',
    label: 'finance.treasury.paymentmethods.code',
    width: '8rem',
    mono: true,
    muted: true,
  },
  { key: 'name', label: 'finance.treasury.paymentmethods.name', emphasis: true },
  { key: 'category', label: 'finance.billing.invoices.category' },
  { key: 'price', label: 'procurement.purchases.price', width: '8rem', alignRight: true },
  { key: 'stock', label: 'shared.stock', width: '8rem', alignRight: true, unit: true },
];

const stockTotals = (
  api: ProductApiService,
  productIds: readonly string[],
): Observable<ReadonlyMap<string, number>> =>
  forkJoin(productIds.map((id) => api.getStock(id).pipe(catchError(() => of([]))))).pipe(
    map((stockLists) => {
      const totals = new Map<string, number>();
      productIds.forEach((id, index) =>
        totals.set(
          id,
          stockLists[index].reduce((sum, item) => sum + item.quantity, 0),
        ),
      );
      return totals;
    }),
  );

export const PRODUCT_LOOKUP: LookupDefinition = {
  route: '/catalog/products',
  columns: PRODUCT_COLUMNS,
  load: (injector, query) => {
    const api = injector.get(ProductApiService);
    const action = documentListAction(query.label);
    const filters: ProductFilters = {
      search: query.search || undefined,
      action: action === 'DELETE' ? 'DELETE' : undefined,
      page: query.page,
      size: query.size,
      active: booleanLookupFilter(query.filters['active']),
      composite: booleanLookupFilter(query.filters['composite']),
      categoryIds: arrayLookupFilter(query.filters['categoryIds']),
      orderBy: 'name',
      orderDir: 'asc',
    };
    const request =
      textLookupFilter(query.filters['lowStock']) === 'true'
        ? api.getLowStock(filters)
        : api.getAll(filters);
    return request.pipe(
      switchMap((response) =>
        stockTotals(
          api,
          response.content.map((item) => item.id),
        ).pipe(
          map((stock) =>
            pageLookupResult(response, (item) => {
              const quantity = stock.get(item.id);
              return {
                id: item.id,
                label: item.name,
                description: item.code,
                unit: item.baseUnit,
                data: item,
                cells: {
                  code: item.code,
                  name: item.name,
                  category: item.categoryName,
                  price: `$${(item.purchasePrice ?? 0).toFixed(2)}`,
                  stock: String(quantity ?? 0),
                },
              };
            }),
          ),
        ),
      ),
    );
  },
  filters: (sources: LookupFilterSources) => [
    {
      key: 'categoryIds',
      label: 'navigation.filters.category',
      kind: 'multiselect',
      options: sources.categories,
      defaultValue: [],
      lookup: { route: '/catalog/categories', title: 'finance.billing.invoices.category' },
    },
    {
      key: 'composite',
      label: 'navigation.filters.type',
      options: COMPOSITE_OPTIONS,
      defaultValue: '',
    },
    {
      key: 'lowStock',
      label: 'shared.stock',
      options: LOW_STOCK_OPTIONS,
      defaultValue: '',
    },
    {
      key: 'active',
      label: 'navigation.filters.active',
      options: ACTIVE_OPTIONS,
      defaultValue: 'true',
    },
  ],
  loadFilterSources: (injector, sources) => {
    injector
      .get(CategoryApiService)
      .getAll({ active: true, page: 0, size: 1000 })
      .subscribe({
        next: (response) => {
          sources.categories = response.content.map((category) => ({
            label: category.name,
            value: category.id,
          }));
        },
        error: () => undefined,
      });
  },
  recordRoutes: {
    detail: (id: string) => ['/catalog/products', id],
    edit: (id: string) => ['/catalog/products', id, 'edit'],
  },
};
