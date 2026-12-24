import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  computed,
  contentChild,
  input,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslatePipe } from '@core/i18n/translate.pipe';

@Component({
  selector: 'app-panel-card',
  standalone: true,
  imports: [NgTemplateOutlet, TranslatePipe],
  templateUrl: './panel-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class PanelCardComponent {
  readonly padding = input('');
  readonly extraClass = input('');
  readonly overflowHidden = input(false);
  readonly title = input<string>();
  readonly icon = input<string>();
  readonly headerActions = contentChild('panelActions', { read: TemplateRef });
  readonly maxHeightClass = input('max-h-96');

  readonly panelClass = computed(() =>
    [
      'parsun-panel',
      this.overflowHidden() ? 'overflow-hidden' : '',
      this.padding(),
      this.extraClass(),
    ]
      .filter(Boolean)
      .join(' '),
  );
}
