import { inject as i18nInject } from '@angular/core';
import { LanguageService as I18nLanguageService } from '@core/i18n/language.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import {
  Component,
  input,
  output,
  computed,
  effect,
  OnInit,
  inject,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormArray, FormGroup, FormControl } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import { ProductApplicationService } from '@features/catalog/products/services/application/product-application.service';
import { EmptyStateComponent } from '@shared/components/ui/empty-state/empty-state.component';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { CompanySettingsService } from '@core/company/company-settings.service';
import { quantityInputFor } from '@core/units/quantity-input';

interface ProductOption {
  id: string;
  label: string;
  unitLabel: string;
  unitCode: string;
  allowsDecimals: boolean;
}

@Component({
  selector: 'app-product-composition-section',
  standalone: true,
  imports: [
    TranslatePipe,
    PermissionDirective,
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    InputNumberModule,
    SelectModule,
    TooltipModule,
    EmptyStateComponent,
    TranslateOptionsPipe,
  ],
  templateUrl: './product-composition-section.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCompositionSectionComponent implements OnInit {
  readonly i18nLanguage = i18nInject(I18nLanguageService);
  private readonly productService = inject(ProductApplicationService);
  private readonly units = inject(CompanyUnitsService);
  private readonly settings = inject(CompanySettingsService);

  readonly lotEnabled = computed(() => this.settings.sellByLotEnabled());

  readonly componentsArray = input.required<FormArray>();
  readonly currentProductId = input<string | null>(null);

  readonly addComponent = output<void>();
  readonly removeComponent = output<number>();

  readonly productOptions = computed<ProductOption[]>(() =>
    this.productService
      .simpleProducts()
      .filter((p) => p.id !== this.currentProductId())
      .map((p) => ({
        id: p.id,
        label: p.name,
        unitLabel: this.units.displayLabel(p.baseUnit ?? 'UNIT'),
        unitCode: p.baseUnit ?? 'UNIT',
        allowsDecimals: this.units.allowsDecimals(p.baseUnit),
      })),
  );

  ngOnInit(): void {
    this.productService.loadSimpleProducts().subscribe();
    if (!this.units.units()) {
      this.units.load().subscribe({ error: () => undefined });
    }
  }

  selectedOption(index: number): ProductOption | null {
    const productId = this.getControl(index, 'componentProductId').value;
    return this.productOptions().find((option) => option.id === productId) ?? null;
  }

  isUnitProduct(index: number): boolean {
    return this.selectedOption(index)?.unitCode === 'UNIT';
  }

  onProductChange(index: number): void {
    const saleMode = this.getControl(index, 'saleMode');
    if (this.isUnitProduct(index)) {
      saleMode.enable({ emitEvent: false });
    } else {
      saleMode.setValue('UNIT', { emitEvent: false });
      saleMode.disable({ emitEvent: false });
    }
  }

  readonly saleModeOptions = computed(() =>
    this.lotEnabled()
      ? [
          { value: 'UNIT', label: 'catalog.products.byUnit' },
          { value: 'LOT', label: 'catalog.products.byLot' },
        ]
      : [{ value: 'UNIT', label: 'catalog.products.byUnit' }],
  );

  private readonly syncSaleModes = effect(() => {
    const options = this.productOptions();
    const array = this.componentsArray();
    if (!options.length) return;
    array.controls.forEach((control) => {
      const saleMode = control.get('saleMode');
      if (!saleMode) return;
      const productId = control.get('componentProductId')?.value;
      const isUnit = options.find((option) => option.id === productId)?.unitCode === 'UNIT';
      if (!this.lotEnabled()) {
        saleMode.setValue('UNIT', { emitEvent: false });
        saleMode.disable({ emitEvent: false });
      } else if (isUnit) {
        saleMode.enable({ emitEvent: false });
      } else {
        saleMode.setValue('UNIT', { emitEvent: false });
        saleMode.disable({ emitEvent: false });
      }
    });
  });

  quantityMin(index: number): number {
    return quantityInputFor(this.selectedOption(index)?.allowsDecimals).min;
  }

  quantityStep(index: number): number {
    return quantityInputFor(this.selectedOption(index)?.allowsDecimals).step;
  }

  quantityMaxFractionDigits(index: number): number {
    return quantityInputFor(this.selectedOption(index)?.allowsDecimals).maxFractionDigits;
  }

  getAvailableProductOptions(currentIndex: number): ProductOption[] {
    const allOptions = this.productOptions();
    const selectedIds = this.getSelectedProductIds(currentIndex);
    return allOptions.filter((option) => !selectedIds.includes(option.id));
  }

  private getSelectedProductIds(excludeIndex: number): string[] {
    const ids: string[] = [];
    this.componentsArray().controls.forEach((control, index) => {
      if (index !== excludeIndex) {
        const productId = (control as FormGroup).get('componentProductId')?.value;
        if (productId) ids.push(productId);
      }
    });
    return ids;
  }

  getComponentGroup(index: number): FormGroup {
    return this.componentsArray().at(index) as FormGroup;
  }

  getControl(index: number, field: string): FormControl {
    return this.getComponentGroup(index).get(field) as FormControl;
  }

  onAddComponent(): void {
    this.addComponent.emit();
  }

  onRemoveComponent(index: number): void {
    this.removeComponent.emit(index);
  }
}
