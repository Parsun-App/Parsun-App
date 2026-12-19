import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { AuthService } from '@features/platform/auth/services/application/auth-application.service';
import { ReceivablesApplicationService } from '@features/finance/treasury/receivables/services/application/receivables-application.service';
import { ReceivablesApiService } from '@features/finance/treasury/receivables/services/api/receivables-api.service';
import { GlobalDebtSummary } from '@features/finance/treasury/receivables/models/interfaces/global-debt-summary.interface';

const summary: GlobalDebtSummary = {
  totalDebt: 15000,
  totalCustomersWithDebt: 25,
  totalInvoicesWithDebt: 40,
  overdueDebt: 9000,
  currentDebt: 6000,
  calculatedAt: '2026-12-09T10:00:00',
};

describe('ReceivablesApplicationService', () => {
  let service: ReceivablesApplicationService;
  let api: {
    getGlobalSummary: ReturnType<typeof vi.fn>;
    getCustomerInvoices: ReturnType<typeof vi.fn>;
    createPayment: ReturnType<typeof vi.fn>;
  };
  let messages: { add: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    api = {
      getGlobalSummary: vi.fn(() => of(summary)),
      getCustomerInvoices: vi.fn(),
      createPayment: vi.fn(
        (request: { targetInvoiceId?: string; targets?: { invoiceId: string }[] }) =>
          of({
            id: `payment-${request.targets?.[0]?.invoiceId ?? request.targetInvoiceId}`,
            status: 'PENDING',
          }),
      ),
    };
    messages = { add: vi.fn() };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        ReceivablesApplicationService,
        { provide: ReceivablesApiService, useValue: api },
        { provide: MessageService, useValue: messages },
        { provide: AuthService, useValue: { hasPermission: vi.fn(() => true) } },
      ],
    });

    service = TestBed.inject(ReceivablesApplicationService);
  });

  it('should store the summary returned by the server', () => {
    service.loadGlobalSummary().subscribe();

    expect(api.getGlobalSummary).toHaveBeenCalledTimes(1);
    expect(service.globalSummary()).toEqual(summary);
  });

  it('should not request invoices or any extra endpoint when loading the summary', () => {
    service.loadGlobalSummary().subscribe();

    expect(api.getGlobalSummary).toHaveBeenCalledTimes(1);
    expect(messages.add).not.toHaveBeenCalled();
  });

  it('should set an error message when the summary request fails', () => {
    api.getGlobalSummary = vi.fn(() => throwError(() => new Error('boom')));

    service.loadGlobalSummary().subscribe();

    expect(service.error()).toBeTruthy();
    expect(messages.add).toHaveBeenCalledTimes(1);
  });

  it('plans validation payments using balance when realBalance is absent', () => {
    api.getCustomerInvoices.mockReturnValue(
      of({
        content: [
          {
            invoiceId: 'invoice-later',
            balance: 80,
            invoiceDate: '2026-02-01',
            dueDate: '2026-02-10',
          },
          {
            invoiceId: 'invoice-sooner',
            balance: 70,
            invoiceDate: '2026-01-01',
            dueDate: '2026-01-10',
          },
          {
            invoiceId: 'invoice-pending-covered',
            balance: 50,
            realBalance: 0,
            invoiceDate: '2026-01-02',
            dueDate: '2026-01-05',
          },
        ],
        totalElements: 3,
      }),
    );

    let result: unknown;
    service
      .createValidationPayment('customer-1', {
        paymentMethodId: 'method-1',
        paymentDate: '2026-01-15',
        amount: 100,
      })
      .subscribe((value) => (result = value));

    expect(api.getCustomerInvoices).toHaveBeenCalledWith('customer-1', {
      page: 0,
      size: 200,
      statuses: ['PENDING_PAYMENT', 'PARTIALLY_PAID'],
    });
    expect(api.createPayment).toHaveBeenCalledTimes(1);
    expect(api.createPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'customer-1',
        targets: [
          { invoiceId: 'invoice-sooner', amount: 70 },
          { invoiceId: 'invoice-later', amount: 30 },
        ],
        status: 'PENDING',
        amount: 100,
      }),
    );
    expect(result).toMatchObject({ id: 'payment-invoice-sooner', status: 'PENDING' });
  });

  it('uses realBalance instead of balance when present', () => {
    api.getCustomerInvoices.mockReturnValue(
      of({
        content: [
          {
            invoiceId: 'invoice-1',
            balance: 100,
            realBalance: 40,
            invoiceDate: '2026-01-01',
            dueDate: '2026-01-10',
          },
        ],
      }),
    );

    service
      .createValidationPayment('customer-1', {
        paymentMethodId: 'method-1',
        paymentDate: '2026-01-15',
        amount: 100,
      })
      .subscribe();

    expect(api.createPayment).toHaveBeenCalledTimes(1);
    expect(api.createPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        targets: [{ invoiceId: 'invoice-1', amount: 40 }],
        amount: 40,
      }),
    );
  });

  it('loads additional invoice pages only when the amount requires them', () => {
    const content = Array.from({ length: 200 }, (_, index) => ({
      invoiceId: `invoice-${index}`,
      balance: 10,
      realBalance: 10,
      invoiceDate: '2026-01-01',
      dueDate: '2026-01-10',
    }));
    api.getCustomerInvoices
      .mockReturnValueOnce(of({ content, totalElements: 201 }))
      .mockReturnValueOnce(
        of({
          content: [
            {
              invoiceId: 'invoice-200',
              balance: 10,
              realBalance: 10,
              invoiceDate: '2026-01-01',
              dueDate: '2026-01-10',
            },
          ],
          totalElements: 201,
        }),
      );

    service
      .createValidationPayment('customer-1', {
        paymentMethodId: 'method-1',
        paymentDate: '2026-01-15',
        amount: 2001,
      })
      .subscribe();

    expect(api.getCustomerInvoices).toHaveBeenCalledTimes(2);
    expect(api.getCustomerInvoices).toHaveBeenLastCalledWith('customer-1', {
      page: 1,
      size: 200,
      statuses: ['PENDING_PAYMENT', 'PARTIALLY_PAID'],
    });
    expect(api.createPayment).toHaveBeenCalledTimes(1);
    expect(api.createPayment.mock.calls[0][0].targets).toHaveLength(201);
    expect(api.createPayment.mock.calls[0][0].amount).toBe(2001);
  });

  it('creates a single validation payment with balance breakdown', () => {
    api.getCustomerInvoices.mockReturnValue(
      of({
        content: [
          {
            invoiceId: 'invoice-mixed',
            balance: 100,
            realBalance: 100,
            invoiceDate: '2026-01-01',
            dueDate: '2026-01-10',
          },
        ],
        totalElements: 1,
      }),
    );

    service
      .createValidationPayment('customer-1', {
        paymentMethodId: 'method-1',
        paymentDate: '2026-01-15',
        amount: 100,
        useBalance: true,
        balanceAmount: 40,
      })
      .subscribe();

    expect(api.createPayment).toHaveBeenCalledTimes(1);
    expect(api.createPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'customer-1',
        amount: 100,
        balanceAmount: 40,
        status: 'PENDING',
        targets: [{ invoiceId: 'invoice-mixed', amount: 100 }],
      }),
    );
  });
});
