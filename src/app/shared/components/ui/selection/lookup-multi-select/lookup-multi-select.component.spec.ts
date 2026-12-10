import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import { LookupMultiSelectComponent } from '@shared/components/ui/selection/lookup-multi-select/lookup-multi-select.component';

describe('LookupMultiSelectComponent', () => {
  const selection = { open: vi.fn() };
  let fixture: ComponentFixture<LookupMultiSelectComponent>;
  let component: LookupMultiSelectComponent;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [LookupMultiSelectComponent],
      providers: [{ provide: RecordSelectionService, useValue: selection }],
    });
    fixture = TestBed.createComponent(LookupMultiSelectComponent);
    component = fixture.componentInstance;
    selection.open.mockReset();
  });

  it('resolves selected labels from the provided options', () => {
    fixture.componentRef.setInput('route', '/catalog/categories');
    fixture.componentRef.setInput('options', [
      { id: 'cat-1', name: 'Food' },
      { id: 'cat-2', name: 'Drinks' },
    ]);
    fixture.componentRef.setInput('optionLabel', 'name');
    fixture.componentRef.setInput('optionValue', 'id');
    component.writeValue(['cat-2']);

    expect(component.selectedItems()).toEqual([{ value: 'cat-2', label: 'Drinks' }]);
  });

  it('opens the lookup in multiple mode with the category selected label', () => {
    fixture.componentRef.setInput('route', '/catalog/categories');
    component.writeValue(['cat-1']);

    component.openPicker();

    expect(selection.open).toHaveBeenCalledWith('/catalog/categories', {
      title: '',
      multiple: true,
      selectedIds: ['cat-1'],
      selectedLabel: 'shared.selectedCategories',
      onConfirm: expect.any(Function),
    });
  });

  it('derives the selected label for each entity route', () => {
    fixture.componentRef.setInput('route', '/catalog/products');
    expect(component.effectiveSelectedLabel()).toBe('shared.selectedProducts');

    fixture.componentRef.setInput('route', '/inventory/warehouses');
    expect(component.effectiveSelectedLabel()).toBe('shared.selectedWarehouses');

    fixture.componentRef.setInput('route', '/partners/customers');
    expect(component.effectiveSelectedLabel()).toBe('shared.selectedCustomers');
  });

  it('emits the remaining values when removing an item', () => {
    fixture.componentRef.setInput('route', '/catalog/categories');
    const onChange = vi.fn();
    component.registerOnChange(onChange);
    component.writeValue(['cat-1', 'cat-2']);

    component.remove('cat-1');

    expect(onChange).toHaveBeenCalledWith(['cat-2']);
  });
});
