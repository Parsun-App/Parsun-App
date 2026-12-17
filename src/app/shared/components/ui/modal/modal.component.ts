import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  TemplateRef,
  afterNextRender,
  computed,
  contentChild,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { Dialog, DialogModule } from 'primeng/dialog';
import { AppendTo, CSSProperties } from 'primeng/types/shared';
import { ModalLoadingOverlayComponent } from '@shared/components/ui/modal-loading-overlay/modal-loading-overlay.component';

@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [NgTemplateOutlet, DialogModule, ModalLoadingOverlayComponent],
  templateUrl: './modal.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModalComponent {
  readonly visible = input(false);
  readonly loading = input(false);
  readonly header = input<string | null | undefined>(null);
  readonly style = input<CSSProperties>(undefined);
  readonly styleClass = input<string | undefined>(undefined);
  readonly contentStyle = input<CSSProperties>(undefined);
  readonly contentStyleClass = input<string | undefined>(undefined);
  readonly breakpoints = input<Record<string, string> | undefined>(undefined);
  readonly dismissableMask = input(false);
  readonly closable = input(true);
  readonly closeOnEscape = input(true);
  readonly maximizable = input(true);
  readonly draggable = input(false);
  readonly resizable = input(false);
  readonly appendTo = input<AppendTo>(undefined);
  readonly showHeader = input(true);
  readonly closeAriaLabel = input<string | undefined>(undefined);
  readonly maskStyleClass = input<string | undefined>(undefined);
  readonly focusOnShow = input(true);

  readonly visibleChange = output<boolean>();
  readonly onShow = output<void>();
  readonly onHide = output<void>();

  readonly headerTemplate = contentChild('modalHeader', { read: TemplateRef });
  readonly footerTemplate = contentChild('modalFooter', { read: TemplateRef });

  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  private readonly ready = signal(false);
  private readonly closing = signal(false);
  private readonly shown = signal(false);
  readonly mounted = signal(false);

  readonly dialog = viewChild<Dialog>('dialog');

  readonly headerText = computed(() => this.header());

  readonly dialogVisible = computed(
    () => this.visible() && this.ready() && !this.closing() && (this.shown() || !this.loading()),
  );

  readonly showLoadingOverlay = computed(() => this.visible() && this.loading() && !this.shown());

  constructor() {
    afterNextRender(() => this.ready.set(true));
    effect(() => {
      if (this.visible()) {
        this.mounted.set(true);
        this.closing.set(false);
      } else {
        this.shown.set(false);
      }
    });

    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || !this.visible()) return;
      if (!this.closeOnEscape() || !this.isTopMostDialog()) return;
      if (this.isEditable(event.target)) return;

      event.preventDefault();
      event.stopPropagation();
      this.requestClose();
    };

    this.document.addEventListener('keydown', onEscape, true);
    this.destroyRef.onDestroy(() => this.document.removeEventListener('keydown', onEscape, true));
  }

  onVisibleChange(value: boolean): void {
    if (value) {
      this.visibleChange.emit(true);
      return;
    }

    this.requestClose();
  }

  onDialogShow(): void {
    this.shown.set(true);
    if (!this.focusOnShow() && this.document.activeElement instanceof HTMLElement) {
      this.document.activeElement.blur();
    }
    this.onShow.emit();
    if (!this.maximizable()) return;
    if (!this.document.documentElement.classList.contains('parsun-modal-large')) return;

    const dialog = this.dialog();
    if (dialog && !dialog.maximized) dialog.maximize();
  }

  onDialogHide(): void {
    const wasClosing = this.closing();
    this.closing.set(false);
    this.onHide.emit();
    if (wasClosing) this.visibleChange.emit(false);
  }

  private requestClose(): void {
    this.closing.set(true);
  }

  private isTopMostDialog(): boolean {
    const dialog = this.host.nativeElement.querySelector('.p-dialog');
    if (!dialog) return false;

    const dialogs = Array.from(this.document.querySelectorAll<HTMLElement>('.p-dialog'));
    return dialogs.at(-1) === dialog;
  }

  private isEditable(target: EventTarget | null): boolean {
    return (
      target instanceof HTMLElement &&
      !!target.closest('input, textarea, select, [contenteditable="true"]')
    );
  }
}
