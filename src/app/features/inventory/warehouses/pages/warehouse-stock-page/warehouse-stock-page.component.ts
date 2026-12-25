import { TranslationService } from '@core/i18n/translation.service';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { LocalizedNumberPipe } from '@core/i18n/localized-format.pipe';
import { StockQuantityPipe } from '@core/i18n/stock-quantity.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { NavigationHistoryService } from '@core/navigation/navigation-history.service';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  EMPTY,
  Subject,
  catchError,
  distinctUntilChanged,
  finalize,
  map,
  switchMap,
  tap,
} from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { PopoverModule } from 'primeng/popover';
import { TooltipModule } from 'primeng/tooltip';
import { ListFilterComponent, ListContainerComponent } from '@shared/components/list';
import { PaginatorModule } from 'primeng/paginator';

import { DetailsCardHeaderComponent } from '@shared/components/details/details-card-header/details-card-header.component';
import { EmptyStateComponent } from '@shared/components/ui/empty-state/empty-state.component';
import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';
import {
  StockOverviewApiService,
  StockGroupBy,
  StockOverviewGroup,
  StockOverviewFilters,
  StockOverviewItem,
  StockOverviewSummary,
} from '@features/inventory/warehouses/services/api/stock-overview-api.service';
import { WAREHOUSE_ERROR_MESSAGES } from '@features/inventory/warehouses/messages/error-messages';
import { ProductApiService } from '@features/catalog/products/services/api/product-api.service';

const PAGE_SIZE = 10;

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { BackButtonComponent } from '@shared/components/ui/back-button/back-button.component';
import { StatCardComponent } from '@shared/components/ui/stat-card/stat-card.component';
import { PaginatorComponent } from '@shared/components/ui/paginator/paginator.component';
import { LookupMultiSelectComponent } from '@shared/components/ui/selection/lookup-multi-select/lookup-multi-select.component';
import { SelectComponent } from '@shared/components/ui/selection/select/select.component';
import { DataTableComponent } from '@shared/components/ui/data-table/data-table.component';

@Component({
  selector: 'app-warehouse-stock-page',
  standalone: true,
  imports: [
    DataTableComponent,
    PaginatorComponent,
    StatCardComponent,
    BackButtonComponent,
    PanelCardComponent,
    ListFilterComponent,
    TranslateOptionsPipe,
    TranslatePipe,
    LocalizedNumberPipe,
    StockQuantityPipe,
    FormsModule,
    ButtonModule,
    LookupMultiSelectComponent,
    SelectComponent,
    PaginatorModule,
    PopoverModule,
    TooltipModule,
    ListContainerComponent,
    DetailsCardHeaderComponent,
    EmptyStateComponent,
    LoadingSpinnerComponent,
    PageHeaderComponent,
    SearchFieldComponent,
  ],
  templateUrl: './warehouse-stock-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WarehouseStockPageComponent implements OnInit {
  private routeWarehouseId: string | null = null;
  private readonly translations = inject(TranslationService);
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly productApi = inject(ProductApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(StockOverviewApiService);
  private readonly router = inject(Router);
  private routeInitialized = false;
  private readonly destroyRef = inject(DestroyRef);
  private readonly requests = new Subject<StockOverviewFilters>();

  readonly warehouseIds = signal<string[]>([]);
  readonly categoryIds = signal<string[]>([]);
  readonly warehouseId = computed(() => this.warehouseIds()[0] ?? null);
  readonly categoryId = computed(() => this.categoryIds()[0] ?? null);
  readonly productIds = signal<string[]>([]);
  readonly warehouses = signal<{ id: string; name: string }[]>([]);
  readonly categories = signal<{ id: string; name: string }[]>([]);
  readonly products = signal<{ id: string; name: string; code: string; baseUnit?: string }[]>([]);
  readonly productUnits = computed(() => {
    const byId = new Map<string, string>();
    const byCode = new Map<string, string>();
    for (const product of this.products()) {
      if (product.baseUnit) {
        byId.set(product.id, product.baseUnit);
        byCode.set(product.code, product.baseUnit);
      }
    }
    return { byId, byCode };
  });
  readonly stock = signal<StockOverviewItem[]>([]);
  readonly groups = signal<StockOverviewGroup[]>([]);
  readonly groupBy = signal<StockGroupBy>('PRODUCT');
  readonly displayedGroupBy = signal<StockGroupBy>('PRODUCT');
  readonly groupOptions = [
    { label: 'Producto', value: 'PRODUCT' },
    { label: 'Depósito', value: 'WAREHOUSE' },
    { label: 'Sin agrupar', value: 'NONE' },
  ];
  readonly summary = signal<StockOverviewSummary | null>(null);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly search = signal('');
  readonly page = signal(0);
  readonly rows = signal(PAGE_SIZE);
  readonly totalElements = signal(0);
  readonly errorMessage = WAREHOUSE_ERROR_MESSAGES.loadStock;
  readonly warehouseName = computed(() => {
    const id = this.warehouseIds()[0];
    if (!id) return this.translations.t('inventory.warehouses.allWarehouses');
    return (
      this.warehouses().find((warehouse) => warehouse.id === id)?.name ??
      this.translations.t('inventory.warehouses.selectedWarehouse')
    );
  });
  readonly activeFilterCount = computed(
    () =>
      Number(this.warehouseIds().length > 0) +
      Number(this.categoryIds().length > 0) +
      Number(this.productIds().length > 0) +
      Number(this.groupBy() !== 'PRODUCT'),
  );
  readonly hasFilters = computed(() => this.activeFilterCount() > 0 || !!this.search());
  readonly resultLabel = computed(() => {
    const count = this.totalElements();
    if (this.displayedGroupBy() === 'PRODUCT')
      return this.translations.t(
        count === 1 ? 'inventory.warehouses.countProduct' : 'inventory.warehouses.countProducts',
        { count },
      );
    if (this.displayedGroupBy() === 'WAREHOUSE')
      return this.translations.t(
        count === 1
          ? 'inventory.warehouses.countWarehouse'
          : 'inventory.warehouses.countWarehouses',
        { count },
      );
    return this.translations.t(
      count === 1 ? 'inventory.warehouses.countRecord' : 'inventory.warehouses.countRecords',
      { count },
    );
  });
  readonly paginationLabel = computed(() =>
    this.displayedGroupBy() === 'PRODUCT'
      ? this.translations.t('inventory.warehouses.paginationProducts')
      : this.displayedGroupBy() === 'WAREHOUSE'
        ? this.translations.t('inventory.warehouses.paginationWarehouses')
        : this.translations.t('inventory.warehouses.paginationRecords'),
  );

  constructor() {
    this.requests
      .pipe(
        switchMap((filters) => {
          this.loading.set(true);
          this.failed.set(false);
          this.stock.set([]);
          this.groups.set([]);
          this.summary.set(null);
          return this.api.getOverview(filters).pipe(
            tap((response) => {
              this.displayedGroupBy.set(response.groupBy);
              if (response.groupBy === 'NONE') {
                this.stock.set(response.stock.content);
                this.totalElements.set(response.stock.totalElements);
              } else {
                this.groups.set(response.groups.content);
                this.totalElements.set(response.groups.totalElements);
              }
              this.summary.set(response.summary);
              this.warehouses.set(response.warehouses);
              this.categories.set(response.categories);
            }),
            catchError(() => {
              this.failed.set(true);
              this.totalElements.set(0);
              return EMPTY;
            }),
            finalize(() => this.loading.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  ngOnInit(): void {
    this.productApi.getAllSimple().subscribe((products) =>
      this.products.set(
        products.map((product) => ({
          id: product.id,
          name: product.name,
          code: product.code,
          baseUnit: product.baseUnit,
        })),
      ),
    );
    this.route.queryParamMap
      .pipe(
        map((params) => params.get('warehouseId')),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((id) => {
        if (this.routeInitialized) return;
        this.routeInitialized = true;
        this.routeWarehouseId = id;
        this.warehouseIds.set(id ? [id] : []);
        this.page.set(0);
        this.load();
      });
  }

  onSearchChange(value: string): void {
    this.search.set(value.trim());
    this.page.set(0);
    this.load();
  }

  onWarehouseChange(ids: string[] | null): void {
    this.warehouseIds.set(ids ?? []);
    this.page.set(0);

    this.syncWarehouseQuery();
  }

  onCategoryChange(ids: string[] | null): void {
    this.categoryIds.set(ids ?? []);
    this.page.set(0);
  }

  onProductChange(ids: string[] | null): void {
    this.productIds.set(ids ?? []);
    this.page.set(0);
  }

  onGroupByChange(value: StockGroupBy): void {
    this.groupBy.set(value);
    this.page.set(0);
  }

  onPageChange(event: { first: number; rows: number }): void {
    this.rows.set(event.rows);
    this.page.set(Math.floor(event.first / event.rows));
    this.load();
  }

  isAtMinimum(item: StockOverviewItem): boolean {
    return item.minimumStock > 0 && item.quantity <= item.minimumStock;
  }

  unitOfProduct(productId: string): string {
    return this.productUnits().byId.get(productId) ?? 'UNIT';
  }

  unitOfCode(productCode: string | null | undefined): string {
    if (!productCode) return 'UNIT';
    return this.productUnits().byCode.get(productCode) ?? 'UNIT';
  }

  clearFilters(): void {
    this.warehouseIds.set([]);
    this.categoryIds.set([]);
    this.productIds.set([]);
    this.search.set('');
    this.groupBy.set('PRODUCT');
    this.page.set(0);
    this.load();
    this.syncWarehouseQuery();
  }

  onBack(): void {
    this.navigationHistory.back(['/inventory/warehouses']);
  }

  applyFilters(): void {
    this.page.set(0);
    this.load();
  }

  load(): void {
    this.requests.next({
      groupBy: this.groupBy(),
      warehouseIds: this.warehouseIds(),
      categoryIds: this.categoryIds(),
      search: this.search() || undefined,
      page: this.page(),
      size: this.rows(),
      ...(this.productIds().length > 0 ? { productIds: this.productIds() } : {}),
    });
  }

  private syncWarehouseQuery(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        warehouseId: this.warehouseIds().length === 1 ? this.warehouseIds()[0] : null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
