import { ChangeDetectionStrategy, Component, computed, forwardRef, input } from '@angular/core';
import { FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { DatePickerModule } from 'primeng/datepicker';
import { AppendTo } from 'primeng/types/shared';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { SelectionValueAccessor } from '@shared/components/ui/selection/selection-value-accessor';

@Component({
  selector: 'app-date-input',
  standalone: true,
  imports: [FormsModule, DatePickerModule, TranslatePipe],
  templateUrl: './date-input.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DateInputComponent),
      multi: true,
    },
  ],
})
export class DateInputComponent extends SelectionValueAccessor<Date> {
  readonly label = input('');
  readonly icon = input('');
  readonly hint = input('');
  readonly errorMessage = input('');
  readonly placeholder = input('');
  readonly dateFormat = input('dd/mm/yy');
  readonly showClear = input(true);
  readonly defaultDate = input<Date | null>(null);
  readonly minDate = input<Date | null>(null);
  readonly maxDate = input<Date | null>(null);
  readonly appendTo = input<AppendTo>('body');
  readonly inputId = input<string | undefined>(undefined);
  readonly disabled = input(false);

  readonly value = this.valueSignal.asReadonly();
  readonly isDisabled = computed(() => this.disabled() || this.disabledSignal());

  updateValue(value: Date | null): void {
    this.commit(value);
  }
}
