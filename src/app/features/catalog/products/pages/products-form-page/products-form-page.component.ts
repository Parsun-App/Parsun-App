import { TranslationService } from '@core/i18n/translation.service';
import { requiredFieldsMessage } from '@core/forms/utils/required-fields';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  Component,
  inject,
  OnInit,
  signal,
  ChangeDetectionStrategy,
  Injector,
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormArray, FormControl, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TabsModule } from 'primeng/tabs';
import { MessageService } from 'primeng/api';
import {
  FormContainerComponent,
  FormHeaderComponent,
  FormActionsComponent,
} from '@core/forms/components';
import { ProductApplicationService } from '@features/catalog/products/services/application/product-application.service';
import { ProductPhotoService } from '@features/catalog/products/services/api/product-photo.service';
import { BaseFormComponent, FormConfig } from '@core/forms/base/base-form.component';
import { ProductComponentInput } from '@features/catalog/products/models/interfaces/product-create-update.interface';
import { ProductMinimumStockRow } from '@features/catalog/products/models/interfaces/product-minimum-stock-row.interface';
import { ProductGeneralSectionComponent } from '@features/catalog/products/components/product-general-section/product-general-section.component';
import { ProductCompositionSectionComponent } from '@features/catalog/products/components/product-composition-section/product-composition-section.component';
import { ProductMinimumStockSectionComponent } from '@features/catalog/products/components/product-minimum-stock-section/product-minimum-stock-section.component';
import { ProductPricesSectionComponent } from '@features/catalog/products/components/product-prices-section/product-prices-section.component';
import { PriceTypeApplicationService } from '@features/catalog/price-types/services/application/price-type-application.service';
import { WarehouseApplicationService } from '@features/inventory/warehouses/services/application/warehouse-application.service';
import { PriceTypeList } from '@features/catalog/price-types/models/interfaces/price-type-list.interface';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { CompanySettingsService } from '@core/company/company-settings.service';
import { switchMap, of, combineLatest, filter, take, map, forkJoin, Observable } from 'rxjs';

import { LotType } from '@core/units/lot.models';

interface ProductPriceSeed {
  priceTypeId: string;
  price: number;
  profitMargin?: number | null;
}

interface ProductFormData {
  code: string;
  name: string;
  categoryId: string | null;
  description: string;
  active: boolean;
  composite: boolean;
  baseUnit: string | null;
  purchasePrice: number | null;
  taxRate: number | null;
  photo: File | null;
  components: { componentProductId: string | null; quantity: number }[];
  lotType: LotType | null;
  unitsPerLot: number | null;
  productPrices: ProductPriceSeed[];
  minimumStocks: ProductMinimumStockRow[];
}

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
@Component({
  selector: 'app-products-form-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PanelCardComponent,
    TranslatePipe,
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    TabsModule,
    FormContainerComponent,
    FormHeaderComponent,
    FormActionsComponent,
    ProductGeneralSectionComponent,
    ProductCompositionSectionComponent,
    ProductMinimumStockSectionComponent,
    ProductPricesSectionComponent,
  ],
  templateUrl: './products-form-page.component.html',
})
export class ProductsFormPageComponent
  extends BaseFormComponent<ProductFormData>
  implements OnInit
{
  private readonly translations = inject(TranslationService);
  private readonly service = inject(ProductApplicationService);
  private readonly photoService = inject(ProductPhotoService);
  private readonly messageService = inject(MessageService);
  private readonly priceTypeService = inject(PriceTypeApplicationService);
  private readonly warehouseService = inject(WarehouseApplicationService);
  private readonly units = inject(CompanyUnitsService);
  private readonly companySettings = inject(CompanySettingsService);
  private readonly injector = inject(Injector);

  readonly loading = this.service.loading;
  readonly existingPhotoUrl = this.photoService.photoUrl;

  readonly isComposite = signal(false);
  readonly activeTab = signal<string | number | undefined>('0');
  readonly baseUnitCode = signal('UNIT');
  readonly pendingMinimums = signal<ProductMinimumStockRow[]>([]);
  readonly minimumsChanged = signal(false);

  private restoredPrices: ProductPriceSeed[] = [];

  submitTooltip = signal('');

  private readonly FIELD_LABELS: Record<string, string> = {
    name: 'shared.fields.name',
    categoryId: 'shared.fields.category',
    baseUnit: 'catalog.products.baseUnit',
  };

  private updateSubmitTooltip(): void {
    const invalid = Object.entries(this.FIELD_LABELS)
      .filter(([key]) => this.form.get(key)?.invalid)
      .map(([, label]) => label);
    this.submitTooltip.set(requiredFieldsMessage(this.translations, invalid));
  }

  get componentsArray(): FormArray {
    return this.form.get('components') as FormArray;
  }

  get pricesArray(): FormArray {
    return this.form.get('productPrices') as FormArray;
  }

  asFormControl(name: string): FormControl {
    return this.form.get(name) as FormControl;
  }

  getConfig(): FormConfig {
    return {
      entityDisplayName: 'Producto',
      entityArticle: 'del',
      module: 'products',
      routeBase: '/catalog/products',
    };
  }

  createForm(): FormGroup {
    this.restoredPrices = [];
    this.pendingMinimums.set([]);

    return this.fb.group({
      code: ['', [Validators.maxLength(50)]],
      name: ['', [Validators.required, Validators.maxLength(150)]],
      categoryId: [null, [Validators.required]],
      description: ['', [Validators.maxLength(500)]],
      active: [true],
      composite: [false],
      baseUnit: [null, [Validators.required]],
      purchasePrice: [null, [Validators.min(0)]],
      taxRate: [null, [Validators.min(0), Validators.max(100)]],
      photo: [null],
      components: this.fb.array([]),
      lotType: [null],
      unitsPerLot: [null, [Validators.min(2)]],
      productPrices: this.fb.array([]),
      minimumStocks: [[]],
    });
  }

  private buildPricesFormArray(
    priceTypes: PriceTypeList[],
    existingPrices: ProductPriceSeed[] = [],
  ): void {
    while (this.pricesArray.length) this.pricesArray.removeAt(0);
    priceTypes.forEach((pt) => {
      const existing = existingPrices.find((p) => p.priceTypeId === pt.id);
      this.pricesArray.push(
        this.fb.group({
          priceTypeId: [pt.id],
          price: [existing?.price ?? 0, [Validators.required, Validators.min(0)]],
          profitMargin: [existing?.profitMargin ?? null, [Validators.min(0), Validators.max(100)]],
        }),
      );
    });
  }

  override ngOnInit(): void {
    super.ngOnInit?.();

    this.units.load().subscribe({ error: () => undefined });
    this.companySettings.load().subscribe({ error: () => undefined });
    this.priceTypeService.loadAll({ size: 1000 }).subscribe();
    this.form.statusChanges.subscribe(() => this.updateSubmitTooltip());
    this.updateSubmitTooltip();
    this.form
      .get('baseUnit')
      ?.valueChanges.subscribe((value: string | null) => this.baseUnitCode.set(value ?? 'UNIT'));

    if (!this.isEditMode()) {
      toObservable(this.priceTypeService.priceTypes, { injector: this.injector })
        .pipe(
          filter((t) => t.length > 0),
          take(1),
        )
        .subscribe((types) => {
          this.buildPricesFormArray(types, this.restoredPrices);
        });
    }

    this.form.get('composite')?.valueChanges.subscribe((val: boolean) => {
      this.isComposite.set(val);
      if (!val) {
        this.activeTab.set('0');
        while (this.componentsArray.length) this.componentsArray.removeAt(0);
      } else if (this.componentsArray.length === 0) {
        this.addComponent();
      }
    });
  }

  addComponent(): void {
    const group = this.fb.group({
      componentProductId: [null, Validators.required],
      quantity: [1, [Validators.required, Validators.min(0.001)]],
      saleMode: ['UNIT'],
    });
    this.componentsArray.push(group);
  }

  removeComponent(index: number): void {
    this.componentsArray.removeAt(index);
  }

  onDeletePhoto(): void {
    const id = this.entityId();
    if (!id) return;
    this.photoService.deletePhoto(id).subscribe({
      next: () => {
        this.photoService.clearPhoto();
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Foto eliminada exitosamente',
          life: 3000,
        });
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al eliminar la foto.',
          life: 5000,
        });
      },
    });
  }

  private savePendingMinimums(productId: string, includeStock = false): Observable<void> {
    const rows = this.pendingMinimums();
    if (!rows.length) return of(undefined);
    const tasks: Observable<unknown>[] = [];
    if (includeStock) {
      for (const row of rows) {
        if (row.quantity > 0) {
          tasks.push(
            this.warehouseService.addEntry(row.warehouseId, {
              items: [{ productId, quantity: row.quantity }],
            }),
          );
        }
      }
    }
    const minimumItems = rows
      .filter((row) => (includeStock ? row.minimumStock > 0 : true))
      .map((row) => ({ warehouseId: row.warehouseId, minimumStock: row.minimumStock }));
    if (minimumItems.length) {
      tasks.push(this.service.updateMinimumStocks(productId, minimumItems));
    }
    return tasks.length ? forkJoin(tasks).pipe(map(() => undefined)) : of(undefined);
  }

  onMinimumsChange(rows: ProductMinimumStockRow[]): void {
    this.pendingMinimums.set(rows);
    this.form.get('minimumStocks')?.setValue(rows);
  }

  onMinimumEdited(): void {
    this.minimumsChanged.set(true);
    this.form.markAsDirty();
    this.form.updateValueAndValidity();
  }

  private warnIfAtMinimum(productId: string): void {
    this.service.getStock(productId).subscribe((rows) => {
      const low = rows.filter((row) => row.minimumStock > 0 && row.quantity <= row.minimumStock);
      if (!low.length) return;
      const warehouses = low.map((row) => row.warehouseName).join(', ');
      this.messageService.add({
        severity: 'warn',
        summary: 'Stock mínimo',
        detail: `Existencias en el mínimo en: ${warehouses}`,
        life: 7000,
      });
    });
  }

  protected override getPendingTabTitle(formData: ProductFormData): string {
    return formData.name?.trim() || super.getPendingTabTitle(formData);
  }

  protected override restoreFormData(data: ProductFormData): void {
    this.form.patchValue({
      code: data.code,
      name: data.name,
      categoryId: data.categoryId,
      description: data.description,
      active: data.active,
      composite: data.composite,
      baseUnit: data.baseUnit ?? 'UNIT',
      purchasePrice: data.purchasePrice,
      taxRate: data.taxRate,
      lotType: data.lotType ?? null,
      unitsPerLot: data.unitsPerLot ?? null,
    });
    if (data.minimumStocks?.length) {
      this.form.get('minimumStocks')?.setValue(data.minimumStocks);
      this.pendingMinimums.set(data.minimumStocks);
    }
    if (data.components?.length) {
      while (this.componentsArray.length) this.componentsArray.removeAt(0);
      data.components.forEach((c) => {
        this.componentsArray.push(
          this.fb.group({
            componentProductId: [c.componentProductId, Validators.required],
            quantity: [c.quantity, [Validators.required, Validators.min(0.001)]],
            saleMode: ['UNIT'],
          }),
        );
      });
    }
    if (data.productPrices?.length) {
      this.restoredPrices = data.productPrices;
      const priceTypes = this.priceTypeService.priceTypes();
      if (priceTypes.length) {
        this.buildPricesFormArray(priceTypes, this.restoredPrices);
      }
    }
    this.isComposite.set(!!data.composite);
  }

  protected override onLoadEntity(id: string): void {
    combineLatest([
      this.service.loadById(id),
      toObservable(this.priceTypeService.priceTypes, { injector: this.injector }).pipe(
        filter((t) => t.length > 0),
        take(1),
      ),
    ]).subscribe({
      next: ([product, types]) => {
        this.isComposite.set(product.composite);
        this.baseUnitCode.set(product.baseUnit ?? 'UNIT');
        this.form.patchValue({
          code: product.code,
          name: product.name,
          categoryId: product.categoryId,
          description: product.description ?? '',
          active: product.active,
          composite: product.composite,
          baseUnit: product.baseUnit ?? 'UNIT',
          purchasePrice: product.purchasePrice ?? null,
          taxRate: product.taxRate ?? null,
          lotType: product.lotType ?? null,
          unitsPerLot: product.unitsPerLot ?? null,
        });
        while (this.componentsArray.length) this.componentsArray.removeAt(0);
        product.components.forEach((c) => {
          this.componentsArray.push(
            this.fb.group({
              componentProductId: [c.componentProductId, Validators.required],
              quantity: [c.quantity, [Validators.required, Validators.min(0.001)]],
              saleMode: ['UNIT'],
            }),
          );
        });
        this.buildPricesFormArray(types, product.productPrices);
        this.photoService.loadPhoto(product.photo);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cargar el producto.',
          life: 5000,
        });
        this.router.navigate(['/catalog/products']);
      },
    });
  }

  override onSubmit(): void {
    if (!this.form.valid) {
      this.form.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Por favor, complete todos los campos requeridos.',
        life: 5000,
      });
      return;
    }

    const value = this.form.getRawValue() as ProductFormData;
    const components: ProductComponentInput[] = value.composite
      ? value.components.map((c) => ({
          componentProductId: c.componentProductId!,
          quantity: c.quantity,
        }))
      : [];

    const lotEnabled = this.companySettings.sellByLotEnabled();
    const unitsEnabled = this.companySettings.unitsEnabled();
    const payload = {
      code: value.code?.trim() || undefined,
      name: value.name,
      categoryId: value.categoryId!,
      description: value.description || undefined,
      baseUnit: unitsEnabled ? undefined : 'UNIT',
      active: value.active,
      composite: value.composite,
      purchasePrice: value.purchasePrice ?? undefined,
      taxRate: value.taxRate ?? undefined,
      components,
      sellByLot: lotEnabled && value.baseUnit === 'UNIT' && !!value.lotType && !!value.unitsPerLot,
      lotType: lotEnabled && value.baseUnit === 'UNIT' ? (value.lotType ?? undefined) : undefined,
      unitsPerLot:
        lotEnabled && value.baseUnit === 'UNIT' ? (value.unitsPerLot ?? undefined) : undefined,
      productPrices: value.productPrices.map((p) => ({
        priceTypeId: p.priceTypeId,
        price: p.price,
        profitMargin: p.profitMargin ?? null,
      })),
    };

    if (this.isEditMode() && this.entityId()) {
      this.service
        .update(this.entityId()!, payload)
        .pipe(
          switchMap((product) => {
            if (value.photo) {
              return this.photoService.uploadPhoto(product?.id ?? this.entityId()!, value.photo);
            }
            return of(undefined);
          }),
          switchMap(() => this.savePendingMinimums(this.entityId()!, false)),
        )
        .subscribe({
          next: () => {
            this.markAsSubmitted();
            this.messageService.add({
              severity: 'success',
              summary: 'Éxito',
              detail: 'Producto actualizado exitosamente',
              life: 3000,
            });
            this.warnIfAtMinimum(this.entityId()!);
            this.router.navigate(['/catalog/products', this.entityId()!]);
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Error al actualizar el producto.',
              life: 5000,
            });
          },
        });
    } else {
      this.service
        .create({
          ...payload,
          baseUnit: unitsEnabled ? (value.baseUnit ?? 'UNIT') : 'UNIT',
        })
        .pipe(
          switchMap((product) => {
            if (value.photo && product?.id) {
              return this.photoService
                .uploadPhoto(product.id, value.photo)
                .pipe(map(() => product));
            }
            return of(product);
          }),
          switchMap((product) =>
            this.savePendingMinimums(product.id, true).pipe(map(() => product)),
          ),
        )
        .subscribe({
          next: (product) => {
            this.markAsSubmitted();
            this.messageService.add({
              severity: 'success',
              summary: 'Éxito',
              detail: 'Producto creado exitosamente',
              life: 3000,
            });
            this.warnIfAtMinimum(product.id);
            this.router.navigate(['/catalog/products', product.id]);
          },
          error: (err: { error?: { message?: string } }) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.message || 'Error al crear el producto.',
              life: 5000,
            });
          },
        });
    }
  }
}
