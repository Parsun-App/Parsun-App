import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CreditNoteApiService } from '@features/sales/invoices/services/api/credit-note-api.service';
import { DebitNoteApiService } from '@features/sales/invoices/services/api/debit-note-api.service';
import { InvoiceDetails } from '@features/sales/invoices/models/interfaces/invoice-details.interface';
import { NoteFormDialogComponent } from '@shared/ui/note-form-dialog/note-form-dialog.component';

describe('NoteFormDialogComponent', () => {
  let fixture: ComponentFixture<NoteFormDialogComponent>;
  const creditNoteApi = { create: vi.fn(() => of({})) };
  const debitNoteApi = { create: vi.fn(() => of({})) };
  const messageService = { add: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    creditNoteApi.create.mockReturnValue(of({}));
    await TestBed.configureTestingModule({
      imports: [NoteFormDialogComponent],
      providers: [
        { provide: CreditNoteApiService, useValue: creditNoteApi },
        { provide: DebitNoteApiService, useValue: debitNoteApi },
        { provide: MessageService, useValue: messageService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NoteFormDialogComponent);
    fixture.componentRef.setInput('invoice', createInvoice());
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
  });

  it('shows a form warning instead of silently ignoring an invalid submission', () => {
    fixture.componentInstance.submit();

    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'warn', summary: 'Formulario incompleto' }),
    );
    expect(creditNoteApi.create).not.toHaveBeenCalled();
  });

  it('publishes a persistent success notification after creating a credit note', () => {
    const confirmed = vi.fn();
    fixture.componentInstance.confirmed.subscribe(confirmed);
    fixture.componentInstance.amount.set(25);
    fixture.componentInstance.reason.set('Ajuste comercial');

    fixture.componentInstance.submit();

    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
        detail: 'shared.notes.creditNoteCreatedSuccessfully',
      }),
    );
    expect(confirmed).toHaveBeenCalledOnce();
  });

  it('shows the API error and keeps the dialog open when creation fails', () => {
    creditNoteApi.create.mockReturnValue(
      throwError(() => ({ error: { message: 'El monto supera el saldo de la factura' } })),
    );
    fixture.componentInstance.amount.set(999);
    fixture.componentInstance.reason.set('Ajuste');

    fixture.componentInstance.submit();

    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        detail: 'El monto supera el saldo de la factura',
      }),
    );
    expect(fixture.componentInstance.isSubmitting()).toBe(false);
  });

  it('does not show customer data in the note dialog', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text).not.toContain('Cliente');
    expect(text).not.toContain('J-12345678-9');
  });

  it('shows only note types the user can create', () => {
    fixture.componentRef.setInput('canCreateCreditNote', false);
    fixture.detectChanges();

    expect(fixture.componentInstance.noteTypeOptions().map((option) => option.value)).toEqual([
      'DEBIT',
    ]);
    expect(fixture.componentInstance.noteType()).toBe('DEBIT');
  });

  it('blocks submission when no note type can be created', () => {
    fixture.componentRef.setInput('canCreateCreditNote', false);
    fixture.componentRef.setInput('canCreateDebitNote', false);
    fixture.componentInstance.amount.set(10);
    fixture.componentInstance.reason.set('Motivo');
    fixture.detectChanges();

    fixture.componentInstance.submit();

    expect(creditNoteApi.create).not.toHaveBeenCalled();
    expect(debitNoteApi.create).not.toHaveBeenCalled();
  });
});

function createInvoice(): InvoiceDetails {
  return {
    id: 'invoice-1',
    invoiceNumber: 'INV-2026-00054',
    customerId: 'customer-1',
    customerName: 'Cliente',
    customerRif: 'J-12345678-9',
  } as InvoiceDetails;
}
