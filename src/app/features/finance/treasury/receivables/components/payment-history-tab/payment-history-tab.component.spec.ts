import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentHistoryTabComponent } from '@features/finance/treasury/receivables/components/payment-history-tab/payment-history-tab.component';
import { ReceivablesApiService } from '@features/finance/treasury/receivables/services/api/receivables-api.service';
import { ReceivablesApplicationService } from '@features/finance/treasury/receivables/services/application/receivables-application.service';
import { PendingPayment } from '@features/finance/treasury/receivables/models/interfaces/pending-payment.interface';

const payment: PendingPayment = {
  id: 'payment-1',
  paymentNumber: 'PAY-001',
  customerId: 'customer-1',
  customerName: 'Cliente',
  amount: 125,
  paymentMethodName: 'Transferencia',
  status: 'APPLIED',
  source: 'PAYMENT_METHOD',
  isAdvance: false,
  paymentDate: '2026-08-11',
  createdAt: '2026-08-11T12:00:00',
  invoiceNumber: 'FAC-001',
  voucherUrl: null,
};

describe('PaymentHistoryTabComponent', () => {
  let fixture: ComponentFixture<PaymentHistoryTabComponent>;
  let component: PaymentHistoryTabComponent;
  let api: { getPaymentHistory: ReturnType<typeof vi.fn>; loadVoucher: ReturnType<typeof vi.fn> };
  let application: { customerDebtChange: Subject<void> };

  beforeEach(async () => {
    TestBed.resetTestingModule();
    api = {
      getPaymentHistory: vi.fn(() =>
        of({ content: [payment], totalElements: 1, totalPages: 1, size: 10, number: 0 }),
      ),
      loadVoucher: vi.fn(() => of(new Blob(['voucher']))),
    };
    application = { customerDebtChange: new Subject<void>() };

    await TestBed.configureTestingModule({
      imports: [PaymentHistoryTabComponent],
      providers: [
        { provide: ReceivablesApiService, useValue: api },
        { provide: ReceivablesApplicationService, useValue: application },
      ],
    })
      .overrideComponent(PaymentHistoryTabComponent, { set: { template: '', imports: [] } })
      .compileComponents();

    fixture = TestBed.createComponent(PaymentHistoryTabComponent);
    component = fixture.componentInstance;
  });

  it('loads the payment history on init', () => {
    fixture.detectChanges();

    expect(api.getPaymentHistory).toHaveBeenCalledWith({ page: 0, size: 10 });
    expect(component.payments()).toEqual([payment]);
    expect(component.totalRecords()).toBe(1);
  });

  it('sends type and date range filters to the server', () => {
    fixture.detectChanges();
    api.getPaymentHistory.mockClear();

    component.filterType.set('ADVANCE');
    component.filterDateFrom.set(new Date(2026, 0, 1));
    component.filterDateTo.set(new Date(2026, 0, 31));
    component.applyFilters();

    expect(api.getPaymentHistory).toHaveBeenCalledWith({
      page: 0,
      size: 10,
      type: 'ADVANCE',
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    });
  });

  it('searches payment history by customer text', () => {
    fixture.detectChanges();
    api.getPaymentHistory.mockClear();

    component.onSearch('TIENDA A.B. CENTRO COMERCIAL AB LIZ');

    expect(api.getPaymentHistory).toHaveBeenCalledWith({
      page: 0,
      size: 10,
      search: 'TIENDA A.B. CENTRO COMERCIAL AB LIZ',
    });
  });

  it('clears all filters and reloads the history', () => {
    fixture.detectChanges();
    component.filterType.set('PAYMENT');
    component.filterDateFrom.set(new Date(2026, 0, 1));
    component.filterDateTo.set(new Date(2026, 0, 31));
    api.getPaymentHistory.mockClear();

    component.clearFilters();

    expect(component.filterType()).toBe('');
    expect(component.filterDateFrom()).toBeNull();
    expect(component.filterDateTo()).toBeNull();
    expect(api.getPaymentHistory).toHaveBeenCalledWith({ page: 0, size: 10 });
  });

  it('reloads the history when payments change', () => {
    fixture.detectChanges();
    const calls = api.getPaymentHistory.mock.calls.length;

    application.customerDebtChange.next();

    expect(api.getPaymentHistory).toHaveBeenCalledTimes(calls + 1);
  });

  it('labels payment types and statuses', () => {
    expect(component.typeLabelKey(payment)).toBe('finance.treasury.receivables.payment');
    expect(component.typeLabelKey({ ...payment, isAdvance: true })).toBe(
      'finance.treasury.receivables.advance',
    );
    expect(component.statusLabelKey('APPLIED')).toBe('finance.treasury.receivables.statusApplied');
    expect(component.statusSeverity('REJECTED')).toBe('danger');
  });
});
