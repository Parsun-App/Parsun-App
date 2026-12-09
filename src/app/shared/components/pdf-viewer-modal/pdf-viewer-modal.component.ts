import { TranslatePipe } from '@core/i18n/translate.pipe';
import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SafeResourceUrl } from '@angular/platform-browser';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';

@Component({
  selector: 'app-pdf-viewer-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, CommonModule, ModalComponent],
  templateUrl: './pdf-viewer-modal.component.html',
})
export class PdfViewerModalComponent {
  readonly visible = input(false);
  readonly pdfUrl = input<SafeResourceUrl | null>(null);
  readonly title = input('');
  readonly loading = input(false);

  readonly visibleChange = output<boolean>();
}
