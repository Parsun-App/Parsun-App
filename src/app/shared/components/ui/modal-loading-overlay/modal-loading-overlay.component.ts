import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';

@Component({
  selector: 'app-modal-loading-overlay',
  standalone: true,
  imports: [LoadingSpinnerComponent],
  templateUrl: './modal-loading-overlay.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModalLoadingOverlayComponent {}
