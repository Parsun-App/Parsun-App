import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  inject,
  input,
} from '@angular/core';
import { FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import { SelectionValueAccessor } from '@shared/components/ui/selection/selection-value-accessor';

interface SelectedLookupItem {
  value: string;
  label: string;
}

@Component({
  selector: 'app-lookup-multi-select',
  standalone: true,
  imports: [FormsModule, ButtonModule, TranslatePipe],
  templateUrl: './lookup-multi-select.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => LookupMultiSelectComponent),
      multi: true,
    },
  ],
})
export class LookupMultiSelectComponent extends SelectionValueAccessor<readonly string[]> {
  private readonly selection = inject(RecordSelectionService);
  private readonly labels = new Map<string, string>();

  readonly route = input.required<string>();
  readonly title = input('');
  readonly selectedLabel = input('');
  readonly label = input('');
  readonly buttonLabel = input('shared.select');
  readonly icon = input('pi pi-search');
  readonly options = input<readonly unknown[] | undefined>([]);
  readonly optionLabel = input('label');
  readonly optionValue = input('value');
  readonly inputId = input<string | undefined>(undefined);
  readonly disabled = input(false);
  readonly showSelectedItems = input(true);

  readonly value = this.valueSignal.asReadonly();
  readonly isDisabled = computed(() => this.disabled() || this.disabledSignal());

  readonly effectiveSelectedLabel = computed(() => {
    if (this.selectedLabel()) return this.selectedLabel();
    const route = this.route();
    if (route.includes('/catalog/categories')) return 'shared.selectedCategories';
    if (route.includes('/catalog/products')) return 'shared.selectedProducts';
    if (route.includes('/inventory/warehouses')) return 'shared.selectedWarehouses';
    if (route.includes('/partners/customers')) return 'shared.selectedCustomers';
    if (route.includes('/platform/users')) return 'shared.selectedUsers';
    if (route.includes('/platform/roles')) return 'shared.selectedRoles';
    return 'shared.selectedRecords';
  });

  readonly selectedItems = computed<readonly SelectedLookupItem[]>(() => {
    const values = this.value() ?? [];
    const labelKey = this.optionLabel();
    const valueKey = this.optionValue();
    const options = (this.options() ?? []) as readonly Record<string, unknown>[];

    return values.map((value) => {
      const option = options.find((item) => String(item[valueKey]) === String(value));
      return {
        value: String(value),
        label: option
          ? String(option[labelKey])
          : (this.labels.get(String(value)) ?? String(value)),
      };
    });
  });

  openPicker(): void {
    this.selection.open(this.route(), {
      title: this.title() || this.label(),
      multiple: true,
      selectedIds: this.value() ?? [],
      selectedLabel: this.effectiveSelectedLabel(),
      onConfirm: (items) => {
        for (const item of items) this.labels.set(item.id, item.label);
        this.commit(items.map((item) => item.id));
      },
    });
  }

  remove(value: string): void {
    this.commit((this.value() ?? []).filter((current) => current !== value));
  }
}
