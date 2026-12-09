import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
  HostListener,
  OnInit,
  OnDestroy,
} from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { PdfViewerService } from '@core/pdf-viewer/services';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-pdf-viewer-dialog',
  standalone: true,
  imports: [TranslatePipe, ButtonModule, TooltipModule, ModalComponent],
  templateUrl: './pdf-viewer-dialog.component.html',
})
export class PdfViewerDialogComponent implements OnInit, OnDestroy {
  protected pdfService = inject(PdfViewerService);

  isMobile = signal<boolean>(false);
  isSmallScreen = signal<boolean>(false);

  private readonly MOBILE_BREAKPOINT = 640;
  private readonly SMALL_SCREEN_BREAKPOINT = 768;

  ngOnInit(): void {
    this.checkScreenSize();
  }

  ngOnDestroy(): void {
    document.body.style.overflow = '';
  }

  @HostListener('window:resize')
  onResize(): void {
    this.checkScreenSize();
  }

  private checkScreenSize(): void {
    const width = window.innerWidth;
    this.isMobile.set(width < this.MOBILE_BREAKPOINT);
    this.isSmallScreen.set(width < this.SMALL_SCREEN_BREAKPOINT);
  }

  onClose(): void {
    document.body.style.overflow = '';
    this.pdfService.close();
  }

  onDownload(): void {
    this.pdfService.download();
  }

  getDialogStyle(): Record<string, string> {
    if (this.isMobile() || this.pdfService.fullscreen()) {
      return {
        width: '100vw',
        height: '100vh',
        maxHeight: '100vh',
        margin: '0',
        borderRadius: '0',
      };
    }
    if (this.isSmallScreen()) {
      return {
        width: '95vw',
        height: '95vh',
        maxHeight: '95vh',
      };
    }
    return {
      width: '90vw',
      height: '90vh',
      maxHeight: '90vh',
    };
  }

  getContentStyle(): Record<string, string> {
    if (this.isMobile() || this.pdfService.fullscreen()) {
      return {
        height: 'calc(100vh - 60px)',
        padding: '0',
        overflow: 'hidden',
      };
    }
    if (this.isSmallScreen()) {
      return {
        height: 'calc(95vh - 80px)',
        padding: '0',
        overflow: 'hidden',
      };
    }
    return {
      height: 'calc(90vh - 100px)',
      padding: '0',
      overflow: 'hidden',
    };
  }
}
