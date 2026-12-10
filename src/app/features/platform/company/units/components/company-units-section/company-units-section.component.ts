import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { forkJoin } from 'rxjs';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { ALWAYS_ENABLED_UNIT, CompanyUnits } from '@core/units/models/unit.models';
import { MultiSelectComponent, SelectComponent } from '@shared/components/ui/selection';

interface UnitOptionView {
  label: string;
  value: string;
  disabled: boolean;
}

@Component({
  selector: 'app-company-units-section',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, FormsModule, ButtonModule, SelectComponent, MultiSelectComponent],
  templateUrl: './company-units-section.component.html',
})
export class CompanyUnitsSectionComponent implements OnInit {
  readonly service = inject(CompanyUnitsService);

  readonly editable = input(true);
  readonly embedded = input(false);

  readonly selectionChange = output<{ preset: string; units: string[] }>();
  readonly dirtyChange = output<boolean>();

  readonly selectedPreset = signal<string | null>(null);
  readonly selectedUnits = signal<string[]>([ALWAYS_ENABLED_UNIT]);

  readonly presetOptions = computed(() =>
    this.service.presets().map((preset) => ({ label: preset.label, value: preset.code })),
  );

  readonly unitOptions = computed<UnitOptionView[]>(() =>
    this.service.availableUnits().map((unit) => ({
      label: `${unit.label} (${unit.symbol})`,
      value: unit.code,
      disabled: unit.code === ALWAYS_ENABLED_UNIT,
    })),
  );

  readonly hasChanges = computed(() => {
    const current = this.service.units();
    if (!current) return false;
    const selected = this.normalize(this.selectedUnits());
    return (
      selected.join('|') !== current.enabledUnits.join('|') ||
      (this.selectedPreset() ?? current.preset) !== current.preset
    );
  });

  ngOnInit(): void {
    if (this.service.units() && this.service.presets().length > 0) {
      this.sync(this.service.units()!);
      return;
    }
    forkJoin([this.service.load(), this.service.loadPresets()]).subscribe({
      next: ([units]) => this.sync(units),
      error: () => this.syncFromService(),
    });
  }

  onPresetChange(code: string | null): void {
    if (!this.editable()) return;
    this.selectedPreset.set(code);
    const preset = this.service.presets().find((item) => item.code === code);
    if (!preset) return;
    this.selectedUnits.set(this.normalize([...preset.units, ALWAYS_ENABLED_UNIT]));
    this.emitSelection();
  }

  onUnitsChange(codes: string[] | null): void {
    if (!this.editable()) return;
    this.selectedUnits.set(this.normalize(codes ?? []));
    this.emitSelection();
  }

  retry(): void {
    forkJoin([this.service.load(true), this.service.loadPresets(true)]).subscribe({
      next: ([units]) => this.sync(units),
      error: () => this.syncFromService(),
    });
  }

  private sync(units: CompanyUnits): void {
    this.selectedPreset.set(units.preset);
    this.selectedUnits.set(this.normalize(units.enabledUnits));
    this.emitSelection();
  }

  private emitSelection(): void {
    this.selectionChange.emit({
      preset: this.selectedPreset() ?? '',
      units: this.selectedUnits(),
    });
    this.dirtyChange.emit(this.hasChanges());
  }

  private syncFromService(): void {
    const units = this.service.units();
    if (units) this.sync(units);
  }

  private normalize(codes: readonly string[]): string[] {
    return this.service.normalizeCodes(codes);
  }
}
