import { ChangeDetectionStrategy, Component, computed, forwardRef, input } from '@angular/core';
import { FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { AppendTo } from 'primeng/types/shared';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { SelectionValueAccessor } from '@shared/components/ui/selection/selection-value-accessor';

@Component({
  selector: 'app-select',
  standalone: true,
  imports: [FormsModule, SelectModule, TranslatePipe],
  templateUrl: './select.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SelectComponent),
      multi: true,
    },
  ],
})
export class SelectComponent extends SelectionValueAccessor<unknown> {
  readonly label = input('');
  readonly icon = input('');
  readonly hint = input('');
  readonly errorMessage = input('');
  readonly options = input<unknown[]>([]);
  readonly optionLabel = input('label');
  readonly optionValue = input<string | undefined>(undefined);
  readonly placeholder = input('');
  readonly filter = input(false);
  readonly filterBy = input<string | undefined>(undefined);
  readonly filterPlaceholder = input('Buscar...');
  readonly showClear = input(false);
  readonly appendTo = input<AppendTo>('body');
  readonly inputId = input<string | undefined>(undefined);
  readonly emptyMessage = input('');
  readonly disabled = input(false);

  readonly value = this.valueSignal.asReadonly();
  readonly isDisabled = computed(() => this.disabled() || this.disabledSignal());

  updateValue(value: unknown): void {
    this.commit(value);
  }
}
