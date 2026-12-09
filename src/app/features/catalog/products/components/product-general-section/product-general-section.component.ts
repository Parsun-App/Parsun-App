import { TranslatePipe } from '@core/i18n/translate.pipe';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import {
  Component,
  input,
  output,
  ChangeDetectionStrategy,
  inject,
  computed,
  signal,
  effect,
  untracked,
  Injector,
  OnInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { ButtonModule } from 'primeng/button';
import {
  TextInputComponent,
  SelectInputComponent,
  NumberInputComponent,
  FileInputComponent,
} from '@core/forms/components/inputs';
import { TabContentComponent } from '@core/forms/components/cards';
import { CategoryApplicationService } from '@features/catalog/categories/services/application/category-application.service';
import { FormMode } from '@core/forms/enums/form-mode.enum';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { CompanySettingsService } from '@core/company/company-settings.service';
import { LOT_TYPES } from '@core/units/lot.models';

@Component({
  selector: 'app-product-general-section',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    TranslateOptionsPipe,
    CommonModule,
    ReactiveFormsModule,
    SelectModule,
    InputNumberModule,
    TextareaModule,
    ToggleSwitchModule,
    ButtonModule,
    TextInputComponent,
    SelectInputComponent,
    NumberInputComponent,
    FileInputComponent,
    TabContentComponent,
  ],
  templateUrl: './product-general-section.component.html',
})
export class ProductGeneralSectionComponent implements OnInit {
  private readonly categoryService = inject(CategoryApplicationService);
  private readonly companyUnits = inject(CompanyUnitsService);
  private readonly companySettings = inject(CompanySettingsService);
  private readonly injector = inject(Injector);

  readonly unitsEnabled = computed(() => this.companySettings.unitsEnabled());
  readonly lotEnabled = computed(() => this.companySettings.sellByLotEnabled());

  readonly canToggleActive = inject(AuthorizationService).canToggleActive;

  readonly form = input.required<FormGroup>();
  readonly mode = input.required<FormMode>();
  readonly existingPhotoUrl = input<string | null>(null);

  readonly deletePhoto = output<void>();

  readonly categoryOptions = computed(() =>
    this.categoryService.categories().map((c) => ({ value: c.id, label: c.name })),
  );

  readonly unitOptions = computed(() =>
    this.companyUnits.enabledUnitOptions().map((unit) => ({
      value: unit.code,
      label: `${unit.label} (${unit.symbol})`,
    })),
  );

  readonly productTypeOptions = [
    { value: false, label: 'Simple' },
    { value: true, label: 'Compuesto' },
  ];

  readonly baseUnit = signal('');
  readonly isUnit = computed(() => this.baseUnit() === 'UNIT');
  readonly lotTypeOptions = [{ value: null, label: 'catalog.products.noLot' }, ...LOT_TYPES];

  ngOnInit(): void {
    if (this.categoryService.categories().length === 0) {
      this.categoryService.loadAll({ size: 1000 }).subscribe();
    }
    if (!this.companyUnits.units()) {
      this.companyUnits.load().subscribe({ error: () => undefined });
    }
    this.baseUnit.set(this.form().get('baseUnit')?.value ?? '');
    this.applyGlobalSettings(this.unitsEnabled(), this.lotEnabled());
    this.syncLotControls();
    this.form()
      .get('baseUnit')
      ?.valueChanges.subscribe((value: string | null) => {
        this.baseUnit.set(value ?? '');
        this.syncLotControls();
      });
    this.form()
      .get('lotType')
      ?.valueChanges.subscribe(() => this.syncLotControls());
    this.form()
      .get('unitsPerLot')
      ?.valueChanges.subscribe(() => this.syncLotControls());
    effect(
      () => {
        const unitsEnabled = this.unitsEnabled();
        const lotEnabled = this.lotEnabled();
        untracked(() => this.applyGlobalSettings(unitsEnabled, lotEnabled));
      },
      { injector: this.injector },
    );
  }

  private applyGlobalSettings(unitsEnabled: boolean, lotEnabled: boolean): void {
    const baseUnit = this.form().get('baseUnit');
    if (!unitsEnabled && baseUnit && baseUnit.value !== 'UNIT') {
      baseUnit.setValue('UNIT', { emitEvent: false });
      this.baseUnit.set('UNIT');
    }
    if (!lotEnabled) {
      const lotType = this.form().get('lotType');
      const unitsPerLot = this.form().get('unitsPerLot');
      lotType?.setValue(null, { emitEvent: false });
      unitsPerLot?.setValue(null, { emitEvent: false });
      unitsPerLot?.disable({ emitEvent: false });
    }
    this.syncLotControls();
  }

  private syncLotControls(): void {
    const unitsPerLot = this.form().get('unitsPerLot');
    if (!unitsPerLot) return;
    if (!this.lotEnabled()) {
      unitsPerLot.setValue(null, { emitEvent: false });
      unitsPerLot.disable({ emitEvent: false });
      return;
    }
    const lotType = this.form().get('lotType')?.value as string | null;
    if (!this.isUnit() || !lotType) {
      unitsPerLot.disable({ emitEvent: false });
      unitsPerLot.setValue(null, { emitEvent: false });
      return;
    }
    if (lotType === 'DOZEN') {
      unitsPerLot.setValue(12, { emitEvent: false });
      unitsPerLot.disable({ emitEvent: false });
      return;
    }
    unitsPerLot.enable({ emitEvent: false });
  }

  get photoControl(): FormControl<File | null> {
    return this.form().get('photo') as FormControl<File | null>;
  }

  selectedUnitLabel(): string {
    return this.companyUnits.displayLabel(this.form().get('baseUnit')?.value ?? 'UNIT');
  }

  asFormControl(field: string): FormControl {
    return this.form().get(field) as FormControl;
  }
}
