import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';

@Component({
  selector: 'app-report-pdf-modal',
  standalone: true,
  imports: [TranslatePipe, ModalComponent],
  templateUrl: './report-pdf-modal.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportPdfModalComponent {
  readonly visible = input(false);
  readonly loading = input(false);
  readonly titleKey = input.required<string>();
  readonly width = input('500px');
  readonly focusOnShow = input(false);

  readonly visibleChange = output<boolean>();
  readonly show = output<void>();
}
