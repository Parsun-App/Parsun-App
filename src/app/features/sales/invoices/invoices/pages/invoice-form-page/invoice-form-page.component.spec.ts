import { CustomerType } from '@features/partners/customers/models/enums/customer-type.enum';
import { ComponentFixture, TestBed, TestBedStatic } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { ActivatedRoute, Router } from '@angular/router';
import { signal, NO_ERRORS_SCHEMA } from '@angular/core';
import { of, throwError } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { InvoiceFormPageComponent } from '@features/sales/invoices/invoices/pages/invoice-form-page/invoice-form-page.component';
import { InvoiceApplicationService } from '@features/sales/invoices/invoices/services/application/invoice-application.service';
import { PaymentType } from '@features/sales/invoices/invoices/models/enums/payment-type.enum';
import { InvoiceStatus } from '@features/sales/invoices/invoices/models/enums/invoice-status.enum';
import { PendingTabsService } from '@core/pending-tabs';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { CustomerList } from '@features/partners/customers/models/interfaces/customer-list.interface';
import { CreditStatusResponse } from '@features/finance/treasury/receivables/models/interfaces/credit-status.interface';
import { LanguageService } from '@core/i18n/language.service';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';
import { SingleWarehouseResolverService } from '@features/inventory/warehouses/services/application/single-warehouse-resolver.service';

describe('InvoiceFormPageComponent', () => {
  let component: InvoiceFormPageComponent;
  let fixture: ComponentFixture<InvoiceFormPageComponent>;
  let mockService: Partial<InvoiceApplicationService>;
  let router: Router;
  let messageService: MessageService;
  let httpMock: HttpTestingController;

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
    cancelledAt: null,
    cancelledReason: null,
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-01T00:00:00Z',
    lines: [
      {
        id: 'line-001',
        productId: 'p1',
        productName: 'Motor 10HP',
        productCode: 'MOT-10',
        quantity: 5,
        unitPrice: 100,
        lineTotal: 500,
        warehouseAllocations: [
          {
            id: 'alloc-001',
            warehouseId: 'wh-001',
            warehouseCode: 'WH1',
            warehouseName: 'Central',
            quantity: 50,
            reserved: 10,
            available: 40,
            allocated: 5,
          },
        ],
      },
    ],
  };

  function customer(overrides: Partial<CustomerList> & { id: string }): CustomerList {
    return {
      id: overrides.id,
      code: 1,
      alias: overrides.id,
      legalName: overrides.id,
      rif: '',
      type: CustomerType.BUSINESS,
      active: true,
      deletable: false,
      ...overrides,
    };
  }

  function bulkItem(quantity: number, available: number) {
    return {
      productId: 'p1',
      productCode: 'P1',
      productName: 'Product 1',
      quantity,
      unitPrice: 10,
      stock: [
        {
          warehouseId: 'wh1',
          warehouseCode: 'WH1',
          warehouseName: 'Central',
          quantity: available,
          reserved: 0,
          available,
        },
      ],
      warehouseAllocations: [
        {
          warehouseId: 'wh1',
          warehouseCode: 'WH1',
          warehouseName: 'Central',
          available,
          allocated: quantity,
        },
      ],
    };
  }

  const mockBulkResponse = {
    invoices: [
      {
        id: 'inv-001',
        invoiceNumber: 'INV-2026-00001',
        customerId: 'c1',
        customerName: 'c1',
        paymentType: PaymentType.CASH,
        issueDate: '2026-12-04',
        dueDate: '2026-12-04',
      },
      {
        id: 'inv-002',
        invoiceNumber: 'INV-2026-00002',
        customerId: 'c2',
        customerName: 'c2',
        paymentType: PaymentType.CASH,
        issueDate: '2026-12-04',
        dueDate: '2026-12-04',
      },
    ],
  };

  const mockPendingTabsService = {
    get: vi.fn().mockReturnValue(null),
    save: vi.fn(),
    remove: vi.fn(),
    tabCount: signal(0),
    allTabs: signal([]),
  };

  function configureTestBed(
    id: string | null = null,
    loadByIdValue: any = of(mockInvoice),
    createValue: any = of(mockInvoice),
    updateValue: any = of(mockInvoice),
    bulkCreateValue: any = of(mockBulkResponse),
  ) {
    mockService = {
      loadById: vi.fn().mockReturnValue(loadByIdValue),
      create: vi.fn().mockReturnValue(createValue),
      createBulk: vi.fn().mockReturnValue(bulkCreateValue),
      update: vi.fn().mockReturnValue(updateValue),
      loadAll: vi.fn().mockReturnValue(of([])),
      invoices: signal([]),
      currentInvoice: signal(null),
      loading: signal(false),
      error: signal(null),
      totalElements: signal(0),
    };

    const paramMap = { get: (key: string) => (key === 'id' ? id : null) };

    TestBed.configureTestingModule({
      imports: [InvoiceFormPageComponent, ReactiveFormsModule],
      providers: [
        FormBuilder,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap, queryParamMap: { get: () => null } },
            paramMap: of({ get: () => id }),
          },
        },
        { provide: InvoiceApplicationService, useValue: mockService },
        { provide: PendingTabsService, useValue: mockPendingTabsService },
        MessageService,
        ConfirmationService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });

    TestBed.compileComponents();
  }

  function createComponent() {
    fixture = TestBed.createComponent(InvoiceFormPageComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    messageService = fixture.debugElement.injector.get(MessageService);
    httpMock = TestBed.inject(HttpTestingController);
  }

  beforeEach(() => {
    mockPendingTabsService.get.mockReturnValue(null);
    mockPendingTabsService.save.mockClear();
    mockPendingTabsService.remove.mockClear();
    (TestBed as TestBedStatic).resetTestingModule();
    configureTestBed();
    createComponent();
  });

  afterEach(() => {
    if (httpMock) {
      httpMock.match(() => true).forEach((req) => req.flush([]));
    }
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should be in CREATE mode when no id', () => {
    fixture.detectChanges();
    expect(component.isEditMode()).toBe(false);
  });

  it('should inject the root MessageService so toasts reach the global outlet', () => {
    expect(fixture.debugElement.injector.get(MessageService)).toBe(TestBed.inject(MessageService));
  });

  it('should be in EDIT mode when id is provided', () => {
    (TestBed as TestBedStatic).resetTestingModule();
    configureTestBed('inv-001');
    createComponent();
    fixture.detectChanges();
    expect(component.isEditMode()).toBe(true);
  });

  it('should have correct form structure', () => {
    fixture.detectChanges();
    expect(component.form.get('customerId')).toBeTruthy();
    expect(component.form.get('paymentType')).toBeTruthy();
    expect(component.form.get('notes')).toBeTruthy();
  });

  it('should mark customerId as required', () => {
    fixture.detectChanges();
    const ctrl = component.form.get('customerId');
    ctrl?.setValue('');
    expect(ctrl?.hasError('required')).toBe(true);
  });

  it('should mark paymentType as required', () => {
    fixture.detectChanges();
    const ctrl = component.form.get('paymentType');
    ctrl?.setValue('');
    expect(ctrl?.hasError('required')).toBe(true);
  });

  it('should have default paymentType as CASH', () => {
    fixture.detectChanges();
    expect(component.form.get('paymentType')?.value).toBe(PaymentType.CASH);
  });

  it('should compute total from items', () => {
    fixture.detectChanges();
    component.items.set([
      {
        productId: 'p1',
        productCode: 'MOT-10',
        productName: 'Motor 10HP',
        quantity: 5,
        unitPrice: 100,
        stock: [],
        warehouseAllocations: [],
      },
    ]);
    expect(component.total()).toBe(500);
  });

  it('should update submit tooltip when form is invalid', () => {
    fixture.detectChanges();
    expect(component.submitTooltip()).toContain('Campos requeridos');
  });

  it('should clear submit tooltip when form is valid', () => {
    fixture.detectChanges();
    component.form.patchValue({ customerId: 'c1' });
    component.onItemsChange([
      {
        productId: 'p1',
        productCode: 'PRD-1',
        productName: 'Product',
        quantity: 1,
        unitPrice: 10,
        stock: [],
        warehouseAllocations: [],
      },
    ]);
    fixture.detectChanges();
    expect(component.submitTooltip()).toBe('');
  });

  describe('customer picker', () => {
    it('should open picker', () => {
      fixture.detectChanges();
      const selection = TestBed.inject(RecordSelectionService);
      const openSpy = vi.spyOn(selection, 'open');

      component.openPicker();

      expect(openSpy).toHaveBeenCalledWith(
        '/partners/customers',
        expect.objectContaining({ title: 'shared.customer' }),
      );
    });

    it('should ask for the batch payment type before opening the multiple customer picker', () => {
      fixture.detectChanges();
      const selection = TestBed.inject(RecordSelectionService);
      const openSpy = vi.spyOn(selection, 'open');

      component.toggleBulkMode();

      expect(component.bulkPaymentTypeDialogVisible()).toBe(true);
      expect(component.bulkMode()).toBe(false);
      expect(openSpy).not.toHaveBeenCalled();
    });

    it('should confirm before changing a selection with invoice data', () => {
      fixture.detectChanges();
      const selection = TestBed.inject(RecordSelectionService);
      const openSpy = vi.spyOn(selection, 'open');
      const confirmation = TestBed.inject(ConfirmationService);
      const confirmSpy = vi.spyOn(confirmation, 'confirm');
      component.selectedCustomer.set({ id: 'c1' } as CustomerList);
      component.items.set([bulkItem(1, 10)]);

      component.openPicker();

      expect(confirmSpy).toHaveBeenCalled();
      expect(openSpy).not.toHaveBeenCalled();

      confirmSpy.mock.calls[0][0].accept?.();
      expect(openSpy).toHaveBeenCalledWith(
        '/partners/customers',
        expect.objectContaining({ title: 'shared.customer' }),
      );
    });

    it('should warn that changing the payment type resets the invoice', () => {
      fixture.detectChanges();
      component.bulkMode.set(true);
      component.bulkPaymentType.set(PaymentType.CREDIT);
      component.selectedCustomers.set([customer({ id: 'c1', paymentType: 'CREDIT' })]);

      expect(component.showBulkPaymentTypeResetWarning()).toBe(true);
    });

    it('should filter the customer picker to credit customers for a credit batch', () => {
      fixture.detectChanges();
      const selection = TestBed.inject(RecordSelectionService);
      const openSpy = vi.spyOn(selection, 'open');

      component.onBulkPaymentTypeSelected(PaymentType.CREDIT);

      expect(component.bulkMode()).toBe(true);
      expect(component.bulkPaymentType()).toBe(PaymentType.CREDIT);
      expect(openSpy).toHaveBeenCalledWith(
        '/partners/customers',
        expect.objectContaining({
          multiple: true,
          filters: { paymentType: 'CREDIT' },
        }),
      );
    });

    it('should not filter the customer picker for a cash batch', () => {
      fixture.detectChanges();
      const selection = TestBed.inject(RecordSelectionService);
      const openSpy = vi.spyOn(selection, 'open');

      component.onBulkPaymentTypeSelected(PaymentType.CASH);

      expect(component.bulkPaymentType()).toBe(PaymentType.CASH);
      expect(openSpy).toHaveBeenCalledWith(
        '/partners/customers',
        expect.objectContaining({ multiple: true, filters: undefined }),
      );
    });

    it('should keep only credit customers in a credit batch', () => {
      fixture.detectChanges();
      component.bulkMode.set(true);
      component.bulkPaymentType.set(PaymentType.CREDIT);

      component.onCustomersSelected([
        customer({ id: 'c-credit', paymentType: 'CREDIT', creditDays: 30 }),
        customer({ id: 'c-cash', paymentType: 'CASH' }),
      ]);

      expect(component.selectedCustomers().map((entry) => entry.id)).toEqual(['c-credit']);
      expect(component.form.controls.paymentType.value).toBe(PaymentType.CREDIT);
    });

    it('should use the batch payment type for every bulk invoice', () => {
      fixture.detectChanges();
      component.form.patchValue({ customerId: 'c1', paymentType: PaymentType.CASH });
      component.items.set([bulkItem(5, 12)]);
      component.bulkMode.set(true);
      component.bulkPaymentType.set(PaymentType.CASH);
      component.selectedCustomers.set([
        customer({ id: 'c1', paymentType: 'CREDIT' }),
        customer({ id: 'c2', paymentType: 'CREDIT' }),
      ]);

      component.submit();

      expect(mockService.createBulk).toHaveBeenCalledTimes(1);
      expect(mockService.createBulk).toHaveBeenCalledWith(
        expect.objectContaining({
          customerIds: ['c1', 'c2'],
          paymentType: PaymentType.CASH,
          issueDate: expect.any(String),
          lines: expect.any(Array),
        }),
      );
    });

    it('should use the shared single warehouse for the bulk selection', () => {
      const resolver = TestBed.inject(SingleWarehouseResolverService);
      const resolveSpy = vi
        .spyOn(resolver, 'resolveForCustomers')
        .mockReturnValue(of({ id: 'wh-1', code: '', name: 'Central' }));
      fixture.detectChanges();
      component.bulkMode.set(true);
      component.bulkPaymentType.set(PaymentType.CREDIT);

      component.onCustomersSelected([
        customer({ id: 'c1', paymentType: 'CREDIT' }),
        customer({ id: 'c2', paymentType: 'CREDIT' }),
      ]);

      expect(resolveSpy).toHaveBeenCalledWith(['c1', 'c2']);
      expect(component.singleWarehouse()).toEqual({ id: 'wh-1', code: '', name: 'Central' });
    });

    it('should calculate a different due date for each customer credit days', () => {
      fixture.detectChanges();
      component.form.controls.issueDate.setValue(new Date(2026, 0, 1));
      component.bulkMode.set(true);
      component.bulkPaymentType.set(PaymentType.CREDIT);

      component.onCustomersSelected([
        customer({ id: 'c1', paymentType: 'CREDIT', creditDays: 30 }),
        customer({ id: 'c2', paymentType: 'CREDIT', creditDays: 45 }),
      ]);

      expect(component.dueDateForCustomer('c1')?.getMonth()).toBe(0);
      expect(component.dueDateForCustomer('c1')?.getDate()).toBe(31);
      expect(component.dueDateForCustomer('c2')?.getMonth()).toBe(1);
      expect(component.dueDateForCustomer('c2')?.getDate()).toBe(15);
    });

    it('should report the stock required for every customer in the batch', () => {
      fixture.detectChanges();
      component.bulkMode.set(true);
      component.bulkPaymentType.set(PaymentType.CREDIT);
      component.selectedCustomers.set([
        customer({ id: 'c1', paymentType: 'CREDIT' }),
        customer({ id: 'c2', paymentType: 'CREDIT' }),
        customer({ id: 'c3', paymentType: 'CREDIT' }),
      ]);
      component.items.set([bulkItem(5, 12)]);

      expect(component.hasBulkStockShortage()).toBe(true);
      expect(component.bulkStockIssues()[0].issue).toEqual(
        expect.objectContaining({ required: 15, available: 12 }),
      );
    });

    it('should block the submit when the batch stock is not enough', () => {
      fixture.detectChanges();
      component.form.patchValue({ customerId: 'c1', paymentType: PaymentType.CREDIT });
      component.bulkMode.set(true);
      component.bulkPaymentType.set(PaymentType.CREDIT);
      component.selectedCustomers.set([
        customer({ id: 'c1', paymentType: 'CREDIT' }),
        customer({ id: 'c2', paymentType: 'CREDIT' }),
        customer({ id: 'c3', paymentType: 'CREDIT' }),
      ]);
      component.items.set([bulkItem(5, 12)]);

      component.submit();

      expect(mockService.createBulk).not.toHaveBeenCalled();
    });

    it('should open the orders lookup with paginated source loader', () => {
      fixture.detectChanges();
      const selection = TestBed.inject(RecordSelectionService);
      const openSpy = vi.spyOn(selection, 'open');
      component.selectedCustomer.set({ id: 'c1' } as CustomerList);

      component.openOrdersPicker();

      expect(openSpy).toHaveBeenCalledWith(
        '/sales/orders',
        expect.objectContaining({
          multiple: true,
          detailColumns: expect.any(Array),
          loader: expect.any(Function),
        }),
      );
    });

    it('should open the quotes lookup with paginated source loader', () => {
      fixture.detectChanges();
      const selection = TestBed.inject(RecordSelectionService);
      const openSpy = vi.spyOn(selection, 'open');
      component.selectedCustomer.set({ id: 'c1' } as CustomerList);

      component.openQuotesPicker();

      expect(openSpy).toHaveBeenCalledWith(
        '/sales/quotes',
        expect.objectContaining({
          multiple: true,
          detailColumns: expect.any(Array),
          loader: expect.any(Function),
        }),
      );
    });

    it('should set selected customer on selection', () => {
      fixture.detectChanges();
      component.onCustomerSelected({ id: 'c1', alias: 'Test', legalName: 'Test C.A.' } as any);
      expect(component.selectedCustomer()?.id).toBe('c1');
      expect(component.form.get('customerId')?.value).toBe('c1');
    });

    it('should calculate and show the due date from the issue date and customer credit days', () => {
      fixture.detectChanges();
      const issueDate = new Date(2026, 0, 1);
      component.form.controls.issueDate.setValue(issueDate);

      component.onCustomerSelected({
        id: 'c1',
        alias: 'Test',
        legalName: 'Test C.A.',
        creditDays: 29,
      } as any);

      expect(component.selectedCustomer()?.id).toBe('c1');
      expect(component.form.controls.issueDate.value).toEqual(issueDate);
      expect(component.dueDate()?.getFullYear()).toBe(2026);
      expect(component.dueDate()?.getMonth()).toBe(0);
      expect(component.dueDate()?.getDate()).toBe(30);
    });

    it('should apply the credit payment type from the selected customer', () => {
      fixture.detectChanges();
      const customer: CustomerList = {
        id: 'c1',
        code: 1001,
        alias: 'Ana',
        legalName: 'Ana Pérez',
        rif: 'V-1001',
        type: CustomerType.INDIVIDUAL,
        active: true,
        deletable: false,
        paymentType: 'CREDIT',
        creditDays: 120,
      };

      component.onCustomerSelected(customer);

      expect(component.form.controls.paymentType.value).toBe(PaymentType.CREDIT);
      expect(component.isCreditPayment()).toBe(true);
      expect(component.hasCreditEnabled()).toBe(true);
    });

    it('should render the due date for a credit customer', () => {
      fixture.detectChanges();
      component.form.controls.issueDate.setValue(new Date(2026, 0, 1));
      const customer: CustomerList = {
        id: 'c1',
        code: 1001,
        alias: 'Ana',
        legalName: 'Ana Pérez',
        rif: 'V-1001',
        type: CustomerType.INDIVIDUAL,
        active: true,
        deletable: false,
        paymentType: 'CREDIT',
        creditDays: 120,
      };

      component.onCustomerSelected(customer);
      fixture.detectChanges();

      expect(component.dueDate()?.getDate()).toBe(1);
      expect(component.dueDate()?.getMonth()).toBe(4);
      expect(fixture.nativeElement.textContent).toContain('01/05/2026');
    });

    it('should keep the cash payment type when the selected customer pays cash', () => {
      fixture.detectChanges();
      const customer: CustomerList = {
        id: 'c2',
        code: 1002,
        alias: 'Mercado',
        legalName: 'Mercado Central, C.A.',
        rif: 'J-1001',
        type: CustomerType.BUSINESS,
        active: true,
        deletable: false,
        paymentType: 'CASH',
        creditDays: 0,
      };

      component.onCustomerSelected(customer);

      expect(component.form.controls.paymentType.value).toBe(PaymentType.CASH);
      expect(component.isCreditPayment()).toBe(false);
    });
  });

  describe('credit warning', () => {
    const status: CreditStatusResponse = {
      customerId: 'c1',
      customerName: 'Ana Pérez',
      customerRif: 'V-1001',
      creditLimit: 1000,
      pendingBalance: 950,
      customerBalance: 0,
      availableCredit: 50,
      overdueInvoices: [],
      hasOverdue: true,
      canCreateCreditInvoice: false,
    };

    function setInvoice(hasItems: boolean): void {
      component.creditStatus.set(status);
      component.isCreditPayment.set(true);
      component.items.set(
        hasItems
          ? [
              {
                productId: 'p1',
                productCode: 'MOT-10',
                productName: 'Motor 10HP',
                quantity: 2,
                unitPrice: 100,
                stock: [],
                warehouseAllocations: [],
              },
            ]
          : [],
      );
    }

    it('should not show the warning before adding items', () => {
      fixture.detectChanges();
      setInvoice(false);
      expect(component.creditWarningMessage()).toBeNull();
    });

    it('should only warn about the credit deficit and ignore overdue invoices', () => {
      fixture.detectChanges();
      setInvoice(true);
      const message = component.creditWarningMessage()?.message ?? '';
      expect(message).toContain('crédito disponible');
      expect(message).not.toContain('facturas vencidas');
      expect(message).not.toContain('no puede crear facturas');
    });

    it('should translate the warning message', () => {
      TestBed.inject(LanguageService).setLanguage('en');
      fixture.detectChanges();
      setInvoice(true);
      expect(component.creditWarningMessage()?.message).toContain('available credit');
    });
  });

  describe('items change', () => {
    it('should update items signal', () => {
      fixture.detectChanges();
      const newItems = [
        {
          productId: 'p1',
          productCode: 'MOT-10',
          productName: 'Motor 10HP',
          quantity: 3,
          unitPrice: 100,
          stock: [],
          warehouseAllocations: [],
        },
      ];
      component.onItemsChange(newItems);
      expect(component.items()).toHaveLength(1);
    });
  });

  describe('submit - CREATE mode', () => {
    it('should call service.create when form is valid', () => {
      fixture.detectChanges();
      component.form.patchValue({ customerId: 'c1', paymentType: PaymentType.CASH });
      component.items.set([
        {
          productId: 'p1',
          productCode: 'MOT-10',
          productName: 'Motor 10HP',
          quantity: 5,
          unitPrice: 100,
          stock: [],
          warehouseAllocations: [
            {
              warehouseId: 'wh-001',
              warehouseCode: 'WH1',
              warehouseName: 'Central',
              available: 50,
              allocated: 5,
            },
          ],
        },
      ]);

      component.submit();

      expect(mockService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          customerId: 'c1',
          paymentType: PaymentType.CASH,
        }),
      );
    });

    it('should navigate to invoice detail on create success', () => {
      fixture.detectChanges();
      component.form.patchValue({ customerId: 'c1', paymentType: PaymentType.CASH });
      component.items.set([
        {
          productId: 'p1',
          productCode: 'MOT-10',
          productName: 'Motor 10HP',
          quantity: 5,
          unitPrice: 100,
          stock: [],
          warehouseAllocations: [
            {
              warehouseId: 'wh-001',
              warehouseCode: 'WH1',
              warehouseName: 'Central',
              available: 50,
              allocated: 5,
            },
          ],
        },
      ]);

      const navigateSpy = vi.spyOn(router, 'navigate');
      component.submit();

      expect(navigateSpy).toHaveBeenCalledWith(['/sales/invoices', 'inv-001']);
    });

    it('should open the first created detail after creating multiple invoices', () => {
      fixture.detectChanges();
      component.form.patchValue({ customerId: 'c1', paymentType: PaymentType.CASH });
      component.items.set([
        {
          productId: 'p1',
          productCode: 'MOT-10',
          productName: 'Motor 10HP',
          quantity: 5,
          unitPrice: 100,
          stock: [
            {
              warehouseId: 'wh-001',
              warehouseCode: 'WH1',
              warehouseName: 'Central',
              quantity: 50,
              reserved: 0,
              available: 50,
            },
          ],
          warehouseAllocations: [
            {
              warehouseId: 'wh-001',
              warehouseCode: 'WH1',
              warehouseName: 'Central',
              available: 50,
              allocated: 5,
            },
          ],
        },
      ]);

      component.bulkMode.set(true);
      component.bulkPaymentType.set(PaymentType.CREDIT);
      component.selectedCustomers.set(
        ['c1', 'c2'].map((id) => ({
          id,
          code: 1,
          alias: id,
          legalName: id,
          rif: '',
          type: CustomerType.BUSINESS,
          active: true,
          deletable: true,
          paymentType: 'CREDIT',
        })),
      );
      const navigateSpy = vi.spyOn(router, 'navigate');
      component.submit();

      expect(mockService.createBulk).toHaveBeenCalledTimes(1);
      expect(mockService.createBulk).toHaveBeenCalledWith(
        expect.objectContaining({
          customerIds: ['c1', 'c2'],
          paymentType: PaymentType.CREDIT,
        }),
      );
      expect(navigateSpy).toHaveBeenCalledWith(['/sales/invoices', 'inv-001']);
    });

    it('should show error on create failure', () => {
      (TestBed as TestBedStatic).resetTestingModule();
      configureTestBed(
        null,
        of(mockInvoice),
        throwError(() => new Error('Fail')),
      );
      createComponent();
      fixture.detectChanges();
      component.form.patchValue({ customerId: 'c1', paymentType: PaymentType.CASH });
      component.items.set([
        {
          productId: 'p1',
          productCode: 'MOT-10',
          productName: 'Motor 10HP',
          quantity: 5,
          unitPrice: 100,
          stock: [],
          warehouseAllocations: [
            {
              warehouseId: 'wh-001',
              warehouseCode: 'WH1',
              warehouseName: 'Central',
              available: 50,
              allocated: 5,
            },
          ],
        },
      ]);

      const addSpy = vi.spyOn(messageService, 'add');
      component.submit();

      expect(addSpy).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }));
    });

    it('should show the bulk 422 errors detail', () => {
      (TestBed as TestBedStatic).resetTestingModule();
      configureTestBed(
        null,
        of(mockInvoice),
        of(mockInvoice),
        of(mockInvoice),
        throwError(() => ({
          error: {
            errors: [{ message: 'El cliente no tiene crédito habilitado: Cliente 2' }],
          },
        })),
      );
      createComponent();
      fixture.detectChanges();
      component.form.patchValue({ customerId: 'c1', paymentType: PaymentType.CASH });
      component.items.set([bulkItem(1, 10)]);
      component.bulkMode.set(true);
      component.bulkPaymentType.set(PaymentType.CASH);
      component.selectedCustomers.set([
        customer({ id: 'c1', paymentType: 'CASH' }),
        customer({ id: 'c2', paymentType: 'CASH' }),
      ]);

      const addSpy = vi.spyOn(messageService, 'add');
      component.submit();

      expect(addSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'error',
          detail: expect.stringContaining('El cliente no tiene crédito habilitado: Cliente 2'),
        }),
      );
    });

    it('should not submit when form is invalid', () => {
      fixture.detectChanges();
      const addSpy = vi.spyOn(messageService, 'add');
      component.submit();
      expect(mockService.create).not.toHaveBeenCalled();
      expect(addSpy).toHaveBeenCalledWith(expect.objectContaining({ severity: 'warn' }));
    });

    it('should not submit when no items', () => {
      fixture.detectChanges();
      component.form.patchValue({ customerId: 'c1' });
      component.submit();
      expect(mockService.create).not.toHaveBeenCalled();
    });

    it('should show warning when no items', () => {
      fixture.detectChanges();
      component.form.patchValue({ customerId: 'c1' });
      const addSpy = vi.spyOn(messageService, 'add');
      component.submit();
      expect(addSpy).toHaveBeenCalledWith(expect.objectContaining({ severity: 'warn' }));
    });

    it('should not submit when no warehouse allocations', () => {
      fixture.detectChanges();
      component.form.patchValue({ customerId: 'c1', paymentType: PaymentType.CASH });
      component.items.set([
        {
          productId: 'p1',
          productCode: 'MOT-10',
          productName: 'Motor 10HP',
          quantity: 5,
          unitPrice: 100,
          stock: [],
          warehouseAllocations: [],
        },
      ]);

      const addSpy = vi.spyOn(messageService, 'add');
      component.submit();

      expect(mockService.create).not.toHaveBeenCalled();
      expect(addSpy).toHaveBeenCalledWith(expect.objectContaining({ severity: 'warn' }));
    });
  });

  describe('submit - EDIT mode', () => {
    beforeEach(() => {
      (TestBed as TestBedStatic).resetTestingModule();
      configureTestBed('inv-001');
      createComponent();
      fixture.detectChanges();
    });

    it('should call service.update when form is valid', () => {
      component.form.patchValue({ customerId: 'c1', paymentType: PaymentType.CREDIT });
      component.items.set([
        {
          productId: 'p1',
          productCode: 'MOT-10',
          productName: 'Motor 10HP',
          quantity: 5,
          unitPrice: 100,
          stock: [],
          warehouseAllocations: [
            {
              warehouseId: 'wh-001',
              warehouseCode: 'WH1',
              warehouseName: 'Central',
              available: 50,
              allocated: 5,
            },
          ],
        },
      ]);

      component.submit();

      expect(mockService.update).toHaveBeenCalledWith(
        'inv-001',
        expect.objectContaining({
          paymentType: PaymentType.CREDIT,
        }),
      );
    });

    it('should show error on update failure', () => {
      (TestBed as TestBedStatic).resetTestingModule();
      configureTestBed(
        'inv-001',
        of(mockInvoice),
        of(mockInvoice),
        throwError(() => new Error('Fail')),
      );
      createComponent();
      fixture.detectChanges();
      component.form.patchValue({ customerId: 'c1', paymentType: PaymentType.CASH });
      component.items.set([
        {
          productId: 'p1',
          productCode: 'MOT-10',
          productName: 'Motor 10HP',
          quantity: 5,
          unitPrice: 100,
          stock: [],
          warehouseAllocations: [
            {
              warehouseId: 'wh-001',
              warehouseCode: 'WH1',
              warehouseName: 'Central',
              available: 50,
              allocated: 5,
            },
          ],
        },
      ]);

      const addSpy = vi.spyOn(messageService, 'add');
      component.submit();

      expect(addSpy).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }));
    });
  });

  describe('cancel', () => {
    it('should navigate to /facturas', () => {
      fixture.detectChanges();
      const navigateSpy = vi.spyOn(router, 'navigate');
      component.cancel();
      expect(navigateSpy).toHaveBeenCalledWith(['/sales/invoices']);
    });
  });

  describe('loadInvoice', () => {
    it('should load invoice and patch form', () => {
      (TestBed as TestBedStatic).resetTestingModule();
      configureTestBed('inv-001');
      createComponent();
      fixture.detectChanges();

      expect(component.form.get('notes')?.value).toBe('Test notes');
      expect(component.form.get('paymentType')?.value).toBe(PaymentType.CASH);
      expect(component.invoiceNumber()).toBe('FAC-001');
    });

    it('should navigate to /facturas on load failure', async () => {
      (TestBed as TestBedStatic).resetTestingModule();
      configureTestBed(
        'inv-999',
        throwError(() => new Error('Not found')),
      );
      createComponent();

      const navigateSpy = vi.spyOn(router, 'navigate');
      fixture.detectChanges();
      await fixture.whenStable();

      httpMock.match(() => true).forEach((req) => req.flush([]));

      expect(navigateSpy).toHaveBeenCalledWith(['/sales/invoices']);
    });

    it('should detect external changes when the stock allocations are modified', () => {
      (TestBed as TestBedStatic).resetTestingModule();
      configureTestBed('inv-001');
      createComponent();
      fixture.detectChanges();

      expect(component.hasExternalChanges()).toBe(false);

      const [line] = component.items();
      component.onItemsChange([{ ...line, quantity: line.quantity + 0.5 }]);

      expect(component.hasExternalChanges()).toBe(true);
      expect(component.form.dirty).toBe(true);
    });

    it('should clear external changes when the items match the loaded baseline again', () => {
      (TestBed as TestBedStatic).resetTestingModule();
      configureTestBed('inv-001');
      createComponent();
      fixture.detectChanges();

      const baseline = component.items();
      const [line] = baseline;

      component.onItemsChange([{ ...line, quantity: line.quantity + 1 }]);
      component.onItemsChange(baseline);

      expect(component.hasExternalChanges()).toBe(false);
    });
  });
});
