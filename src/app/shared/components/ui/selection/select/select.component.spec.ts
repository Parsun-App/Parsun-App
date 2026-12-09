import { Component, signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { beforeEach, describe, expect, it } from 'vitest';
import { SelectComponent } from '@shared/components/ui/selection/select/select.component';

@Component({
  standalone: true,
  imports: [FormsModule, SelectComponent],
  template: `
    <app-select
      label="shared.status"
      [options]="options"
      [(ngModel)]="value"
      optionLabel="label"
      optionValue="value"
      placeholder="shared.all"
    />
  `,
})
class SelectHostComponent {
  readonly value = signal<string | null>(null);
  readonly options = [
    { label: 'Activo', value: 'active' },
    { label: 'Inactivo', value: 'inactive' },
  ];
}

describe('SelectComponent', () => {
  let fixture: ComponentFixture<SelectHostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectHostComponent);
    fixture.detectChanges();
  });

  it('should render the label', () => {
    const label = fixture.nativeElement.querySelector('.parsun-selection-label');
    expect(label?.textContent?.trim()).toBeTruthy();
  });

  it('should render the select with the app selection class', () => {
    const select = fixture.nativeElement.querySelector('p-select');
    expect(select).toBeTruthy();
    expect(select.classList.contains('parsun-select')).toBe(true);
  });

  it('should write the incoming value', () => {
    const options = fixture.componentInstance.options;
    const control = fixture.debugElement.children[0].componentInstance as SelectComponent;

    control.writeValue(options[1].value);

    expect(control.value()).toBe(options[1].value);
  });

  it('should emit value changes through the control value accessor', () => {
    const control = fixture.debugElement.children[0].componentInstance as SelectComponent;
    let emitted: unknown = null;
    control.registerOnChange((value) => (emitted = value));

    control.updateValue('active');

    expect(emitted).toBe('active');
  });

  it('should keep the two-way signal binding in sync', () => {
    const control = fixture.debugElement.children[0].componentInstance as SelectComponent;

    control.updateValue('inactive');
    fixture.componentInstance.value.set('inactive');
    fixture.detectChanges();

    expect(control.value()).toBe('inactive');
  });
});
