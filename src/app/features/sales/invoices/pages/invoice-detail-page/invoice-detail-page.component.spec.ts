import { provideRouter } from '@angular/router';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { ComponentFixture, TestBed, TestBedStatic } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { signal, NO_ERRORS_SCHEMA } from '@angular/core';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { InvoiceDetailPageComponent } from '@features/sales/invoices/pages/invoice-detail-page/invoice-detail-page.component';
import { InvoiceApplicationService } from '@features/sales/invoices/services/application/invoice-application.service';
import { ReceivablesApiService } from '@features/finance/treasury/receivables/services/api/receivables-api.service';
import { InvoiceStatus } from '@features/sales/invoices/models/enums/invoice-status.enum';
import { PaymentType } from '@features/sales/invoices/models/enums/payment-type.enum';
import { NoteInfo } from '@features/sales/invoices/models/interfaces/invoice-details.interface';

describe('InvoiceDetailPageComponent', () => {
  const authorization = { can: vi.fn(() => true) };
  let component: InvoiceDetailPageComponent;
  let fixture: ComponentFixture<InvoiceDetailPageComponent>;
  let mockService: Partial<InvoiceApplicationService>;
  let router: Router;
  let messageService: MessageService;
  let paramMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  const mockInvoice = {
    id: 'inv-001',
    invoiceNumber: 'FAC-001',
    customerId: 'c1',
    customerName: 'Test Customer',
    customerRif: 'J-12345678-9',
    createdBy: 'user-001',
    createdByName: 'John Doe',
    orderId: null,
    orderNumber: null,
    status: InvoiceStatus.DRAFT,
    paymentType: PaymentType.CASH,
    notes: 'Test notes',
    subtotal: 500,
    creditApplied: 0,
    debitApplied: 0,
    total: 500,
    notesList: [],
    returns: [],
    cancelledAt: null,
    cancelledReason: null,
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-01T00:00:00Z',
    lines: [],
  };

  beforeEach(() => {
    authorization.can.mockReset();
    authorization.can.mockReturnValue(true);
    paramMap$ = new BehaviorSubject(convertToParamMap({ id: 'inv-001' }));
    mockService = {
      loadById: vi.fn().mockReturnValue(of(mockInvoice)),
      currentInvoice: signal(mockInvoice),
      loading: signal(false),
      duplicate: vi.fn().mockReturnValue(of(mockInvoice)),
    };

    (TestBed as TestBedStatic).resetTestingModule();
    TestBed.configureTestingModule({
      imports: [InvoiceDetailPageComponent],
      providers: [
        provideRouter([]),
        { provide: AuthorizationService, useValue: authorization },
        { provide: ActivatedRoute, useValue: { paramMap: paramMap$.asObservable() } },
        { provide: InvoiceApplicationService, useValue: mockService },
        MessageService,
        ConfirmationService,
        {
          provide: ReceivablesApiService,
          useValue: { getCreditSummary: vi.fn(() => of({ availableCredit: 250 })) },
        },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });

    fixture = TestBed.createComponent(InvoiceDetailPageComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    messageService = TestBed.inject(MessageService);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load invoice on init', () => {
    fixture.detectChanges();
    expect(mockService.loadById).toHaveBeenCalledWith('inv-001');
  });

  it('should reload the invoice when the route id changes', () => {
    fixture.detectChanges();
    paramMap$.next(convertToParamMap({ id: 'inv-002' }));
    expect(mockService.loadById).toHaveBeenCalledWith('inv-002');
    expect(mockService.loadById).toHaveBeenCalledTimes(2);
  });

  it('should navigate back to /facturas', () => {
    fixture.detectChanges();
    const navigateSpy = vi.spyOn(router, 'navigate');
    component.onBack();
    expect(navigateSpy).toHaveBeenCalledWith(['/sales/invoices']);
  });

  it('should navigate to edit route', () => {
    fixture.detectChanges();
    const navigateSpy = vi.spyOn(router, 'navigate');
    component.onEdit();
    expect(navigateSpy).toHaveBeenCalledWith(['/sales/invoices', 'inv-001', 'edit']);
  });

  it('should open duplicate dialog', () => {
    fixture.detectChanges();
    component.onDuplicate();
    expect(component.duplicateDialogVisible()).toBe(true);
  });

  it('should call duplicate service on dialog confirmed', () => {
    fixture.detectChanges();
    component.onDuplicateDialogConfirmed({ invoiceId: 'inv-001' });
    expect(mockService.duplicate).toHaveBeenCalledWith('inv-001', undefined);
  });

  it('should navigate to /facturas on duplicate success', () => {
    fixture.detectChanges();
    const navigateSpy = vi.spyOn(router, 'navigate');
    component.onDuplicateDialogConfirmed({ invoiceId: 'inv-001' });
    expect(navigateSpy).toHaveBeenCalledWith(['/sales/invoices']);
  });

  it('should close duplicate dialog on dismissed', () => {
    fixture.detectChanges();
    component.duplicateDialogVisible.set(true);
    component.onDuplicateDialogDismissed();
    expect(component.duplicateDialogVisible()).toBe(false);
  });

  it('should get status label', () => {
    fixture.detectChanges();
    expect(component.getStatusLabel(InvoiceStatus.DRAFT)).toBe('Borrador');
    expect(component.getStatusLabel(InvoiceStatus.PAID)).toBe('Pagada');
  });

  it('should get status variant', () => {
    fixture.detectChanges();
    expect(component.getStatusVariant(InvoiceStatus.DRAFT)).toBe('secondary');
    expect(component.getStatusVariant(InvoiceStatus.PAID)).toBe('success');
    expect(component.getStatusVariant(InvoiceStatus.CANCELLED)).toBe('danger');
    expect(component.getStatusVariant(InvoiceStatus.PENDING_PAYMENT)).toBe('info');
  });

  it('should get payment type label', () => {
    fixture.detectChanges();
    expect(component.getPaymentTypeLabel(PaymentType.CASH)).toBe('Contado');
    expect(component.getPaymentTypeLabel(PaymentType.CREDIT)).toBe('Crédito');
  });

  it('blocks note and return actions and delete guards when permissions are disabled', () => {
    authorization.can.mockImplementation(
      (code: string) =>
        ![
          'SALES_INVOICES_CREDIT_NOTES_CREATE',
          'SALES_INVOICES_DEBIT_NOTES_CREATE',
          'SALES_INVOICES_RETURNS_CREATE',
          'SALES_INVOICES_CREDIT_NOTES_VIEW_LIST',
          'SALES_INVOICES_DEBIT_NOTES_VIEW_LIST',
          'SALES_INVOICES_RETURNS_VIEW_LIST',
          'SALES_INVOICES_CREDIT_NOTES_DELETE',
          'SALES_INVOICES_DEBIT_NOTES_DELETE',
          'SALES_INVOICES_RETURNS_DELETE',
        ].includes(code),
    );
    (mockService.currentInvoice as ReturnType<typeof signal>).set({
      ...mockInvoice,
      status: InvoiceStatus.PENDING_PAYMENT,
    });
    fixture.detectChanges();

    expect(component.canCreateAnyNote()).toBe(false);
    expect(component.canCreateReturn()).toBe(false);
    expect(component.canViewCreditNotes()).toBe(false);
    expect(component.canViewDebitNotes()).toBe(false);
    expect(component.canViewReturns()).toBe(false);
    expect(component.canDeleteCreditNote()).toBe(false);
    expect(component.canDeleteDebitNote()).toBe(false);
    expect(component.canDeleteReturn()).toBe(false);

    component.openNoteDialog();
    expect(component.noteDialogVisible()).toBe(false);
    component.openReturnDialog();
    expect(component.returnDialogVisible()).toBe(false);
  });

  it('hides the credit note section and delete buttons when their permissions are disabled', () => {
    authorization.can.mockImplementation(
      (code: string) =>
        !['SALES_INVOICES_CREDIT_NOTES_VIEW_LIST', 'SALES_INVOICES_CREDIT_NOTES_DELETE'].includes(
          code,
        ),
    );
    (mockService.currentInvoice as ReturnType<typeof signal>).set({
      ...mockInvoice,
      status: InvoiceStatus.PENDING_PAYMENT,
      notesList: [
        {
          id: 'credit-1',
          noteNumber: 'CN-001',
          type: 'CREDIT',
          amount: 10,
          reason: 'Ajuste',
          applicationDate: '2026-01-01T00:00:00',
        },
      ],
    });
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).not.toContain('CN-001');
  });

  it('hides the credit note delete button when delete permission is disabled', () => {
    authorization.can.mockImplementation(
      (code: string) => code !== 'SALES_INVOICES_CREDIT_NOTES_DELETE',
    );
    (mockService.currentInvoice as ReturnType<typeof signal>).set({
      ...mockInvoice,
      status: InvoiceStatus.PENDING_PAYMENT,
      notesList: [
        {
          id: 'credit-1',
          noteNumber: 'CN-001',
          type: 'CREDIT',
          amount: 10,
          reason: 'Ajuste',
          applicationDate: '2026-01-01T00:00:00',
        },
      ],
    });
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('CN-001');
    const deleteButtons = Array.from(element.querySelectorAll('button')).filter(
      (button) => button.getAttribute('aria-label') === 'Eliminar nota de crédito',
    );
    expect(deleteButtons.length).toBeGreaterThan(0);
    expect(
      deleteButtons.every(
        (button) =>
          (button as HTMLElement).style.display === 'none' ||
          button.closest('[style*="display: none"]') !== null ||
          button.closest('[aria-hidden="true"]') !== null,
      ),
    ).toBe(true);
  });
});
