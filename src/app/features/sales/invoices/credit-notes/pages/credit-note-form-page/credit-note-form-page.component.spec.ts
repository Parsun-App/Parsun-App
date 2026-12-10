import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PendingTabsService } from '@core/pending-tabs';
import { CustomerApiService } from '@features/partners/customers/services/api/customer-api.service';
import { InvoiceApiService } from '@features/sales/invoices/invoices/services/api/invoice-api.service';
import { CreditNoteApplicationService } from '@features/sales/invoices/credit-notes/services/application/credit-note-application.service';
import { CreditNoteFormPageComponent } from '@features/sales/invoices/credit-notes/pages/credit-note-form-page/credit-note-form-page.component';
import { InvoiceStatus } from '@features/sales/invoices/invoices/models/enums/invoice-status.enum';
import { PaymentType } from '@features/sales/invoices/invoices/models/enums/payment-type.enum';

describe('CreditNoteFormPageComponent', () => {
  let fixture: ComponentFixture<CreditNoteFormPageComponent>;
  const messageService = { add: vi.fn() };
  const service = {
    loading: signal(false),
    createCreditNote: vi.fn(() => of({ id: 'credit-1' })),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [CreditNoteFormPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({})),
            snapshot: { queryParamMap: convertToParamMap({}) },
          },
        },
        { provide: CreditNoteApplicationService, useValue: service },
        { provide: MessageService, useValue: messageService },
        { provide: PendingTabsService, useValue: { get: vi.fn(), save: vi.fn(), remove: vi.fn() } },
        { provide: CustomerApiService, useValue: { getForPicker: vi.fn(() => of({})) } },
        { provide: InvoiceApiService, useValue: { getAll: vi.fn(() => of([])) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CreditNoteFormPageComponent);
    fixture.detectChanges();
  });

  it('only asks for the invoice and derives the customer from it', () => {
    expect(fixture.nativeElement.textContent).not.toContain('Buscar y seleccionar cliente');
    expect(fixture.nativeElement.textContent).toContain(
      'Buscar factura por número, cliente o fecha',
    );
  });

  it('fills the customer from the selected invoice', () => {
    fixture.componentInstance.onInvoiceSelected({
      id: 'inv-1',
      invoiceNumber: 'FAC-001',
      customerId: 'customer-1',
      customerName: 'Cliente Uno',
      status: InvoiceStatus.PAID,
      statusLabel: 'Pagada',
      paymentType: PaymentType.CREDIT,
      subtotal: 10,
      total: 10,
      paidAmount: 0,
      creditApplied: 0,
      debitApplied: 0,
      lineCount: 1,
      orderId: null,
      orderNumber: null,
      createdAt: '2026-01-01',
      returnStatus: null,
    });

    expect(fixture.componentInstance.form.getRawValue()).toMatchObject({
      customerId: 'customer-1',
      customerName: 'Cliente Uno',
      invoiceId: 'inv-1',
      invoiceNumber: 'FAC-001',
    });
  });

  it('notifies which required fields are invalid when submitting an incomplete form', () => {
    fixture.componentInstance.onSubmit();

    expect(messageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'warn',
        summary: 'Formulario incompleto',
      }),
    );
  });
  it('opens the created credit note detail after saving', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.componentInstance.form.patchValue({
      customerId: 'c',
      customerName: 'Customer',
      invoiceId: 'i',
      invoiceNumber: 'INV-1',
      amount: 10,
      reason: 'Adjustment',
    });
    fixture.componentInstance.onSubmit();
    expect(navigate).toHaveBeenCalledWith(['/sales/credit-notes', 'credit-1']);
  });
});
