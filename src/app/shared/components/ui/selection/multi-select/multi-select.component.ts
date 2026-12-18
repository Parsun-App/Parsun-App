import { ChangeDetectionStrategy, Component, computed, forwardRef, input } from '@angular/core';
import { FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { MultiSelectModule } from 'primeng/multiselect';
import { AppendTo } from 'primeng/types/shared';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { SelectionValueAccessor } from '@shared/components/ui/selection/selection-value-accessor';

@Component({
  selector: 'app-multi-select',
  standalone: true,
  imports: [FormsModule, MultiSelectModule, TranslatePipe],
  templateUrl: './multi-select.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => MultiSelectComponent),
      multi: true,
    },
  ],
})
export class MultiSelectComponent extends SelectionValueAccessor<unknown[]> {
  readonly label = input('');
  readonly icon = input('');
  readonly hint = input('');
  readonly errorMessage = input('');
  readonly options = input<unknown[]>([]);
  readonly optionLabel = input('label');
  readonly optionValue = input<string | undefined>(undefined);
  readonly optionGroupLabel = input<string>('');
  readonly optionGroupChildren = input<string>('');
  readonly optionDisabled = input<string>('');
  readonly placeholder = input('');
  readonly filter = input(true);
  readonly filterBy = input<string | undefined>(undefined);
  readonly filterPlaceholder = input('Buscar...');
  readonly showClear = input(true);
  readonly showToggleAll = input(true);
  readonly display = input<'chip' | 'comma'>('chip');
  readonly maxSelectedLabels = input(3);
  readonly selectedItemsLabel = input('{0} seleccionados');
  readonly appendTo = input<AppendTo>('body');
  readonly inputId = input<string | undefined>(undefined);
  readonly emptyMessage = input('');
  readonly disabled = input(false);

  readonly value = this.valueSignal.asReadonly();
  readonly isDisabled = computed(() => this.disabled() || this.disabledSignal());

  updateValue(value: unknown[] | null): void {
    this.commit(value ?? []);
  }
}
