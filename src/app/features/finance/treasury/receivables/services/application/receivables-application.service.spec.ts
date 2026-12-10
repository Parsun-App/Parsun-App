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
  totalPendingValidationAmount: 2000,
  totalCustomerBalance: 5000,
  overdueDebt: 9000,
  overdueInvoicesCount: 30,
  overdueCustomersCount: 15,
  currentDebt: 6000,
  currentInvoicesCount: 10,
  currentCustomersCount: 10,
  calculatedAt: '2026-12-09T10:00:00',
};

describe('ReceivablesApplicationService', () => {
  let service: ReceivablesApplicationService;
  let api: { getGlobalSummary: ReturnType<typeof vi.fn> };
  let messages: { add: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    api = { getGlobalSummary: vi.fn(() => of(summary)) };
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
});
