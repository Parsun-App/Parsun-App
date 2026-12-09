import { Component, signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { beforeEach, describe, expect, it } from 'vitest';
import { MultiSelectComponent } from '@shared/components/ui/selection/multi-select/multi-select.component';

@Component({
  standalone: true,
  imports: [FormsModule, MultiSelectComponent],
  template: `
    <app-multi-select
      label="finance.billing.invoices.category"
      [options]="options"
      [(ngModel)]="value"
      optionLabel="label"
      optionValue="value"
      placeholder="finance.billing.invoices.allCategories"
    />
  `,
})
class MultiSelectHostComponent {
  readonly value = signal<string[]>([]);
  readonly options = [
    { label: 'Categoría A', value: 'a' },
    { label: 'Categoría B', value: 'b' },
  ];
}

describe('MultiSelectComponent', () => {
  let fixture: ComponentFixture<MultiSelectHostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MultiSelectHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(MultiSelectHostComponent);
    fixture.detectChanges();
  });

  it('should render the label', () => {
    const label = fixture.nativeElement.querySelector('.cashly-selection-label');
    expect(label?.textContent?.trim()).toBeTruthy();
  });

  it('should render the multiselect with the app selection class', () => {
    const select = fixture.nativeElement.querySelector('p-multiselect');
    expect(select).toBeTruthy();
    expect(select.classList.contains('cashly-multi-select')).toBe(true);
  });

  it('should render chips by default', () => {
    const control = fixture.debugElement.children[0].componentInstance as MultiSelectComponent;

    expect(control.display()).toBe('chip');
  });

  it('should write the incoming value', () => {
    const control = fixture.debugElement.children[0].componentInstance as MultiSelectComponent;

    control.writeValue(['a', 'b']);

    expect(control.value()).toEqual(['a', 'b']);
  });

  it('should emit value changes through the control value accessor', () => {
    const control = fixture.debugElement.children[0].componentInstance as MultiSelectComponent;
    let emitted: unknown[] | null = null;
    control.registerOnChange((value) => (emitted = value));

    control.updateValue(['a']);

    expect(emitted).toEqual(['a']);
  });

  it('should normalize null to an empty array', () => {
    const control = fixture.debugElement.children[0].componentInstance as MultiSelectComponent;
    let emitted: unknown[] | null = null;
    control.registerOnChange((value) => (emitted = value));

    control.updateValue(null);

    expect(emitted).toEqual([]);
  });
});
