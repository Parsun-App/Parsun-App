import { TranslatePipe } from '@core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { SelectModule } from 'primeng/select';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-select-input',
  imports: [TranslatePipe, ReactiveFormsModule, SelectModule, NgOptimizedImage],
  templateUrl: './select-input.component.html',
})
export class SelectInputComponent {
  label = input.required<string>();
  icon = input<string>();
  placeholder = input<string>('Seleccionar');
  options = input<unknown[]>([]);
  optionLabel = input<string>('label');
  optionValue = input<string>('value');
  optionImage = input<string>('');
  control = input<FormControl>();
  colSpan = input<number>();
  errorMessage = input<string>('');
  filter = input<boolean>(false);
  filterPlaceholder = input<string>('Buscar...');
  disabled = input<boolean>(false);
  showClear = input<boolean>(false);
  required = input<boolean>(false);

  private readonly fallbackControl = new FormControl();

  internalControl = computed(() => this.control() || this.fallbackControl);

  readonly isRequired = computed(
    () => this.required() || this.internalControl().hasValidator(Validators.required),
  );
}
