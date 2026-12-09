import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-form-container',
  imports: [],
  templateUrl: './form-container.component.html',
})
export class FormContainerComponent {
  maxWidth = input<string>('max-w-[1800px]');
}
