import { Directive, signal } from '@angular/core';
import { ControlValueAccessor } from '@angular/forms';

@Directive()
export abstract class SelectionValueAccessor<TValue> implements ControlValueAccessor {
  protected readonly valueSignal = signal<TValue | null>(null);
  protected readonly disabledSignal = signal(false);
  protected onChange: (value: TValue | null) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  writeValue(value: TValue | null): void {
    this.valueSignal.set(value ?? null);
  }

  registerOnChange(fn: (value: TValue | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledSignal.set(isDisabled);
  }

  protected commit(value: TValue | null): void {
    this.valueSignal.set(value ?? null);
    this.onChange(value ?? null);
    this.onTouched();
  }
}
