import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs/operators';
import { MessageService } from 'primeng/api';
import { InvoiceActionDialogService } from '@core/layouts/services/invoice-action-dialog.service';
import { InvoiceApplicationService } from '@features/sales/invoices/services/application/invoice-application.service';
import { InvoiceApiService } from '@features/sales/invoices/services/api/invoice-api.service';
import { InvoiceMapper } from '@features/sales/invoices/services/mappers/invoice.mapper';
import { InvoiceList } from '@features/sales/invoices/models/interfaces/invoice-list.interface';
import { InvoiceDetails } from '@features/sales/invoices/models/interfaces/invoice-details.interface';
import {
  NoteFormDialogComponent,
  NoteInvoice,
} from '@shared/ui/note-form-dialog/note-form-dialog.component';
import { ReturnFormDialogComponent } from '@features/sales/invoices/components/return-form-dialog/return-form-dialog.component';
import { INVOICE_SUCCESS_MESSAGES } from '@features/sales/invoices/messages/success-messages';
import {
  INVOICE_ERROR_MESSAGES,
  invoiceErrorDetail,
} from '@features/sales/invoices/messages/error-messages';
import { CancelInvoiceDialogComponent } from '@features/sales/invoices/components/cancel-invoice-dialog/cancel-invoice-dialog.component';
import {
  ConfirmInvoiceDialogComponent,
  ConfirmInvoiceSubmit,
} from '@features/sales/invoices/components/confirm-invoice-dialog/confirm-invoice-dialog.component';
import { DuplicateInvoiceDialogComponent } from '@features/sales/invoices/components/duplicate-invoice-dialog/duplicate-invoice-dialog.component';

@Component({
  selector: 'app-invoice-action-dialog-host',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ConfirmInvoiceDialogComponent,
    CancelInvoiceDialogComponent,
    DuplicateInvoiceDialogComponent,
    NoteFormDialogComponent,
    ReturnFormDialogComponent,
  ],
  templateUrl: './invoice-action-dialog-host.component.html',
})
export class InvoiceActionDialogHostComponent {
  readonly actions = inject(InvoiceActionDialogService);
  private readonly invoiceService = inject(InvoiceApplicationService);
  private readonly invoiceApi = inject(InvoiceApiService);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);

  readonly invoice = signal<InvoiceList | null>(null);
  readonly invoiceDetails = signal<InvoiceDetails | null>(null);
  readonly noteInvoice = signal<NoteInvoice | null>(null);
  readonly confirmVisible = signal(false);
  readonly cancelVisible = signal(false);
  readonly duplicateVisible = signal(false);
  readonly noteVisible = signal(false);
  readonly returnVisible = signal(false);
  readonly duplicateInvoiceId = signal('');
  readonly submitting = signal(false);

  private requestVersion = 0;

  constructor() {
    effect(() => {
      const request = this.actions.request();
      if (!request) return;
      const version = ++this.requestVersion;
      this.confirmVisible.set(false);
      this.cancelVisible.set(false);
      this.duplicateVisible.set(false);
      this.noteVisible.set(false);
      this.returnVisible.set(false);
      this.duplicateInvoiceId.set('');
      this.invoice.set(null);
      this.invoiceDetails.set(null);
      this.noteInvoice.set(null);

      switch (request.action) {
        case 'confirm':
          this.confirmVisible.set(true);
          this.loadInvoice(request.invoiceId, version);
          return;
        case 'cancel':
          this.cancelVisible.set(true);
          this.loadInvoice(request.invoiceId, version);
          return;
        case 'duplicate':
          this.duplicateInvoiceId.set(request.invoiceId);
          this.duplicateVisible.set(true);
          return;
        case 'note':
          this.noteInvoice.set({
            id: request.invoiceId,
            invoiceNumber: request.invoiceNumber,
          });
          this.noteVisible.set(true);
          return;
        case 'return':
          this.returnVisible.set(true);
          this.loadInvoiceDetails(request.invoiceId, version);
          return;
      }
    });
  }

  onConfirm(data: ConfirmInvoiceSubmit): void {
    const request = this.actions.request();
    if (!request) return;
    this.submitting.set(true);
    this.invoiceService
      .confirm(request.invoiceId, data)
      .pipe(
        finalize(() => this.submitting.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.succeed(INVOICE_SUCCESS_MESSAGES.confirmed.detail),
        error: (err: unknown) =>
          this.fail(invoiceErrorDetail(err, INVOICE_ERROR_MESSAGES.confirm.detail)),
      });
  }

  onCancelConfirm(event: { invoiceId: string; reason: string }): void {
    this.invoiceService
      .cancel(event.invoiceId, event.reason)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.succeed(INVOICE_SUCCESS_MESSAGES.cancelled.detail),
        error: (err: unknown) =>
          this.fail(invoiceErrorDetail(err, INVOICE_ERROR_MESSAGES.cancel.detail)),
      });
  }

  onDuplicateConfirm(event: { invoiceId: string; customerId?: string }): void {
    this.invoiceService
      .duplicate(event.invoiceId, event.customerId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.succeed(INVOICE_SUCCESS_MESSAGES.duplicated.detail),
        error: (err: unknown) =>
          this.fail(invoiceErrorDetail(err, INVOICE_ERROR_MESSAGES.duplicate.detail)),
      });
  }

  onClose(): void {
    this.confirmVisible.set(false);
    this.cancelVisible.set(false);
    this.duplicateVisible.set(false);
    this.noteVisible.set(false);
    this.returnVisible.set(false);
    this.duplicateInvoiceId.set('');
    this.invoice.set(null);
    this.invoiceDetails.set(null);
    this.noteInvoice.set(null);
    this.submitting.set(false);
    this.actions.close();
  }

  onChildDialogConfirmed(): void {
    this.onClose();
  }

  private loadInvoice(invoiceId: string, version: number): void {
    this.invoiceApi
      .getById(invoiceId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (details) => {
          if (version !== this.requestVersion) return;
          this.invoice.set(InvoiceMapper.toList(details));
        },
        error: () => this.fail('No se pudieron cargar los datos de la factura.'),
      });
  }

  private loadInvoiceDetails(invoiceId: string, version: number): void {
    this.invoiceApi
      .getById(invoiceId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (details) => {
          if (version !== this.requestVersion) return;
          this.invoiceDetails.set(details);
          this.invoice.set(InvoiceMapper.toList(details));
        },
        error: () => {
          this.fail('No se pudieron cargar los datos de la factura.');
          this.onClose();
        },
      });
  }

  private succeed(detail: string): void {
    this.messages.add({ severity: 'success', summary: 'Éxito', detail, life: 3000 });
    this.onClose();
  }

  private fail(detail: string): void {
    this.messages.add({ severity: 'error', summary: 'Error', detail, life: 5000 });
  }
}
