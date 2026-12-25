import { Directive, HostListener } from '@angular/core';

const NUMERIC_INPUT_SELECTOR =
  'input.p-inputnumber-input, input[type="number"], input[inputmode="decimal"], input[inputmode="numeric"]';

@Directive({
  selector: '[appSelectAllOnFocus]',
  standalone: true,
})
export class SelectAllOnFocusDirective {
  @HostListener('document:focusin', ['$event'])
  onFocusIn(event: FocusEvent): void {
    this.selectNumericInput(event.target);
  }

  @HostListener('document:click', ['$event'])
  onClick(event: MouseEvent): void {
    this.selectNumericInput(event.target);
  }

  private selectNumericInput(target: EventTarget | null): void {
    if (!(target instanceof HTMLInputElement) || !target.matches(NUMERIC_INPUT_SELECTOR)) return;
    setTimeout(() => {
      if (document.activeElement === target) target.select();
    }, 0);
  }
}
