import { ComponentFixture, TestBed, TestBedStatic } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { signal, NO_ERRORS_SCHEMA } from '@angular/core';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ProductsFormPageComponent } from '@features/catalog/products/pages/products-form-page/products-form-page.component';
import { ProductApplicationService } from '@features/catalog/products/services/application/product-application.service';
import { ProductPhotoService } from '@features/catalog/products/services/api/product-photo.service';
import { PriceTypeApplicationService } from '@features/catalog/price-types/services/application/price-type-application.service';
import { CategoryApplicationService } from '@features/catalog/categories/services/application/category-application.service';
import { ProductDetails } from '@features/catalog/products/models/interfaces/product-details.interface';
import { PendingTabsService } from '@core/pending-tabs';
import { CatalogPdfApiService } from '@features/catalog/products/reporting/services/api/catalog-pdf-api.service';
import { StockPdfApiService } from '@features/inventory/warehouses/reporting/services/api/stock-pdf-api.service';
import { MovementsPdfApiService } from '@features/inventory/warehouses/reporting/services/api/movements-pdf-api.service';
import { OrderPdfApiService } from '@features/sales/orders/reporting/services/api/order-pdf-api.service';
import { InvoicePdfApiService } from '@features/sales/invoices/invoices/reporting/services/api/invoice-pdf-api.service';
import { QuotePdfApiService } from '@features/sales/quotes/reporting/services/api/quote-pdf-api.service';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { companyUnitsMock } from '@core/units/testing/company-units.mock';

describe('ProductsFormPageComponent', () => {
  let component: ProductsFormPageComponent;
  let fixture: ComponentFixture<ProductsFormPageComponent>;
  let mockService: Partial<ProductApplicationService>;
  let mockPhotoService: Partial<ProductPhotoService>;
  let mockPriceTypeService: Partial<PriceTypeApplicationService>;
  let mockPendingTabsService: Partial<PendingTabsService>;
  let router: Router;
  let messageService: MessageService;

  const mockProduct: ProductDetails = {
    id: 'prod-001',
    code: 'P001',
    name: 'Test Product',
    categoryId: 'cat-001',
    categoryName: 'Test Category',
    composite: false,
    photo: null,
    active: true,
    description: 'Test description',
    purchasePrice: 80,
    taxRate: 16,
    components: [],
    productPrices: [{ id: 'pp-001', priceTypeId: 'pt-001', priceTypeName: 'Retail', price: 120 }],
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-01T00:00:00Z',
  };

  const pdfMocks = [
    { provide: CatalogPdfApiService, useValue: { downloadPdf: vi.fn() } },
    { provide: StockPdfApiService, useValue: { getPdf: vi.fn() } },
    { provide: MovementsPdfApiService, useValue: { getPdf: vi.fn() } },
    { provide: OrderPdfApiService, useValue: { downloadOrdersReportPdf: vi.fn() } },
    { provide: InvoicePdfApiService, useValue: { downloadInvoicesReportPdf: vi.fn() } },
    { provide: QuotePdfApiService, useValue: { downloadQuotesReportPdf: vi.fn() } },
  ];

  function createMockActivatedRoute(id: string | null = null) {
    return {
      paramMap: of({ get: () => id }),
      snapshot: { paramMap: { get: () => id }, queryParamMap: { get: () => null } },
    };
  }

  function configureTestBed(
    id: string | null = null,
    loadByIdValue: any = of(mockProduct),
    createValue: any = of(mockProduct),
    updateValue: any = of(mockProduct),
  ) {
    mockService = {
      loadAll: vi.fn().mockReturnValue(of({ content: [], totalElements: 0 })),
      loadById: vi.fn().mockReturnValue(loadByIdValue),
      create: vi.fn().mockReturnValue(createValue),
      update: vi.fn().mockReturnValue(updateValue),
      toggleActive: vi.fn().mockReturnValue(of(mockProduct)),
      delete: vi.fn().mockReturnValue(of(undefined)),
      getStock: vi.fn().mockReturnValue(of([])),
      updateMinimumStocks: vi.fn(),
      products: signal([]),
      simpleProducts: signal([]),
      currentProduct: signal(null),
      loading: signal(false),
      error: signal(null),
      totalElements: signal(0),
    };

    mockPhotoService = {
      loadPhoto: vi.fn(),
      deletePhoto: vi.fn().mockReturnValue(of(undefined)),
      uploadPhoto: vi.fn().mockReturnValue(of(undefined)),
      clearPhoto: vi.fn(),
      photoUrl: signal<string | null>(null),
    };

    mockPriceTypeService = {
      loadAll: vi.fn().mockReturnValue(of(undefined)),
      priceTypes: signal([{ id: 'pt-001', name: 'Retail', active: true }]),
    };

    mockPendingTabsService = {
      get: vi.fn().mockReturnValue(null),
      save: vi.fn(),
      remove: vi.fn(),
      allTabs: signal([]),
      tabCount: signal(0),
      hasTabs: signal(false),
    };

    TestBed.configureTestingModule({
      imports: [ProductsFormPageComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: createMockActivatedRoute(id) },
        { provide: ProductApplicationService, useValue: mockService },
        { provide: ProductPhotoService, useValue: mockPhotoService },
        { provide: PriceTypeApplicationService, useValue: mockPriceTypeService },
        { provide: PendingTabsService, useValue: mockPendingTabsService },
        {
          provide: CategoryApplicationService,
          useValue: { loadAll: vi.fn().mockReturnValue(of(undefined)), categories: signal([]) },
        },
        { provide: CompanyUnitsService, useValue: companyUnitsMock() },
        MessageService,
        ...pdfMocks,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });

    TestBed.compileComponents();
  }

  function createComponent() {
    fixture = TestBed.createComponent(ProductsFormPageComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    messageService = TestBed.inject(MessageService);
    fixture.detectChanges();
  }

  beforeEach(() => {
    (TestBed as TestBedStatic).resetTestingModule();
    configureTestBed();
    createComponent();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should be in create mode when no id', () => {
    expect(component.isCreateMode()).toBe(true);
    expect(component.isEditMode()).toBe(false);
  });

  it('should have correct form config', () => {
    const config = component.getConfig();
    expect(config.entityDisplayName).toBe('Producto');
    expect(config.entityArticle).toBe('del');
    expect(config.module).toBe('products');
    expect(config.routeBase).toBe('/catalog/products');
  });

  it('should create form with correct controls', () => {
    expect(component.form.contains('name')).toBe(true);
    expect(component.form.contains('categoryId')).toBe(true);
    expect(component.form.contains('description')).toBe(true);
    expect(component.form.contains('active')).toBe(true);
    expect(component.form.contains('composite')).toBe(true);
    expect(component.form.contains('purchasePrice')).toBe(true);
    expect(component.form.contains('photo')).toBe(true);
    expect(component.form.contains('components')).toBe(true);
    expect(component.form.contains('productPrices')).toBe(true);
  });

  it('should have name as required with maxLength 150', () => {
    const nameControl = component.form.get('name');
    nameControl?.setValue('');
    expect(nameControl?.hasError('required')).toBe(true);
    nameControl?.setValue('a'.repeat(151));
    expect(nameControl?.hasError('maxlength')).toBe(true);
  });

  it('should have categoryId as required', () => {
    const catControl = component.form.get('categoryId');
    catControl?.setValue(null);
    expect(catControl?.hasError('required')).toBe(true);
  });

  it('should have purchasePrice with min 0', () => {
    const priceControl = component.form.get('purchasePrice');
    priceControl?.setValue(-1);
    expect(priceControl?.hasError('min')).toBe(true);
  });

  it('should set submitTooltip when form is invalid', () => {
    expect(component.submitTooltip()).toContain('Campos requeridos');
  });

  it('should clear submitTooltip when form is valid', () => {
    component.form.get('name')?.setValue('Valid Name');
    component.form.get('categoryId')?.setValue('cat-001');
    component.form.get('baseUnit')?.setValue('UNIT');
    expect(component.submitTooltip()).toBe('');
  });

  it('should show warning and mark form as touched on submit with invalid form', () => {
    const addSpy = vi.spyOn(messageService, 'add');
    const markAllAsTouchedSpy = vi.spyOn(component.form, 'markAllAsTouched');
    component.onSubmit();
    expect(markAllAsTouchedSpy).toHaveBeenCalled();
    expect(addSpy).toHaveBeenCalledWith({
      severity: 'warn',
      summary: 'Advertencia',
      detail: 'Por favor, complete todos los campos requeridos.',
      life: 5000,
    });
  });

  it('should call create on submit with valid form in create mode', () => {
    component.form.get('name')?.setValue('New Product');
    component.form.get('categoryId')?.setValue('cat-001');
    component.form.get('baseUnit')?.setValue('UNIT');
    component.onSubmit();
    expect(mockService.create).toHaveBeenCalled();
  });

  it('should send lot fields instead of presentations on submit', () => {
    component.form.get('name')?.setValue('New Product');
    component.form.get('categoryId')?.setValue('cat-001');
    component.form.get('baseUnit')?.setValue('UNIT');
    component.form.get('lotType')?.setValue('BOX');
    component.form.get('unitsPerLot')?.setValue(12);
    component.onSubmit();
    expect(mockService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        sellByLot: true,
        lotType: 'BOX',
        unitsPerLot: 12,
      }),
    );
    expect(mockService.create).not.toHaveBeenCalledWith(
      expect.objectContaining({ presentations: expect.anything() }),
    );
  });

  it('should navigate to /products detail on create success', () => {
    const navigateSpy = vi.spyOn(router, 'navigate');
    component.form.get('name')?.setValue('New Product');
    component.form.get('categoryId')?.setValue('cat-001');
    component.form.get('baseUnit')?.setValue('UNIT');
    component.onSubmit();
    expect(navigateSpy).toHaveBeenCalledWith(['/catalog/products', 'prod-001']);
  });

  it('should show success message on create success', () => {
    const addSpy = vi.spyOn(messageService, 'add');
    component.form.get('name')?.setValue('New Product');
    component.form.get('categoryId')?.setValue('cat-001');
    component.form.get('baseUnit')?.setValue('UNIT');
    component.onSubmit();
    expect(addSpy).toHaveBeenCalledWith({
      severity: 'success',
      summary: 'Éxito',
      detail: 'Producto creado exitosamente',
      life: 3000,
    });
  });

  it('should show error message on create failure', () => {
    (TestBed as TestBedStatic).resetTestingModule();
    configureTestBed(
      null,
      of(mockProduct),
      throwError(() => new Error('Failed')),
    );
    createComponent();

    const addSpy = vi.spyOn(messageService, 'add');
    component.form.get('name')?.setValue('New Product');
    component.form.get('categoryId')?.setValue('cat-001');
    component.form.get('baseUnit')?.setValue('UNIT');
    component.onSubmit();
    expect(addSpy).toHaveBeenCalledWith({
      severity: 'error',
      summary: 'Error',
      detail: 'Error al crear el producto.',
      life: 5000,
    });
  });

  it('should add component to components array', () => {
    component.form.get('composite')?.setValue(true);
    const initialLength = component.componentsArray.length;
    component.addComponent();
    expect(component.componentsArray.length).toBe(initialLength + 1);
  });

  it('should remove component from components array', () => {
    component.form.get('composite')?.setValue(true);
    component.addComponent();
    const length = component.componentsArray.length;
    component.removeComponent(0);
    expect(component.componentsArray.length).toBe(length - 1);
  });

  it('should clear components array when composite is set to false', () => {
    component.form.get('composite')?.setValue(true);
    component.addComponent();
    expect(component.componentsArray.length).toBeGreaterThan(0);
    component.form.get('composite')?.setValue(false);
    expect(component.componentsArray.length).toBe(0);
  });

  it('should set isComposite signal when composite value changes', () => {
    expect(component.isComposite()).toBe(false);
    component.form.get('composite')?.setValue(true);
    expect(component.isComposite()).toBe(true);
  });

  it('should delete photo and show success message', () => {
    (TestBed as TestBedStatic).resetTestingModule();
    configureTestBed('prod-001');
    createComponent();

    const addSpy = vi.spyOn(messageService, 'add');
    component.onDeletePhoto();
    expect(mockPhotoService.deletePhoto).toHaveBeenCalledWith('prod-001');
    expect(addSpy).toHaveBeenCalledWith({
      severity: 'success',
      summary: 'Éxito',
      detail: 'Foto eliminada exitosamente',
      life: 3000,
    });
  });

  it('should not delete photo if no entity id', () => {
    component.onDeletePhoto();
    expect(mockPhotoService.deletePhoto).not.toHaveBeenCalled();
  });

  it('should return pending tab title from formData name', () => {
    const title = component['getPendingTabTitle']({
      name: 'My Product',
      categoryId: 'cat-001',
      description: '',
      active: true,
      composite: false,
      purchasePrice: null,
      photo: null,
      components: [],
      productPrices: [],
    });
    expect(title).toBe('My Product');
  });

  it('should return default pending tab title when name is empty', () => {
    const title = component['getPendingTabTitle']({
      name: '',
      categoryId: 'cat-001',
      description: '',
      active: true,
      composite: false,
      purchasePrice: null,
      photo: null,
      components: [],
      productPrices: [],
    });
    expect(title).toContain('Nuevo');
  });

  it('should restore form data from pending tab', () => {
    component.restoreFormData({
      name: 'Restored Product',
      categoryId: 'cat-002',
      description: 'Restored desc',
      active: false,
      composite: true,
      purchasePrice: 40,
      photo: null,
      components: [],
      productPrices: [],
    });
    expect(component.form.get('name')?.value).toBe('Restored Product');
    expect(component.form.get('categoryId')?.value).toBe('cat-002');
    expect(component.form.get('active')?.value).toBe(false);
    expect(component.isComposite()).toBe(true);
  });

  it('should restore warehouse stock rows from pending tab', () => {
    const minimumStocks = [
      { warehouseId: 'wh-1', minimumStock: 22, quantity: 8 },
      { warehouseId: 'wh-2', minimumStock: 0, quantity: 0 },
    ];

    component.restoreFormData({
      code: '',
      name: 'Restored Product',
      categoryId: 'cat-002',
      description: '',
      active: true,
      composite: false,
      purchasePrice: null,
      taxRate: null,
      photo: null,
      components: [],
      productPrices: [],
      minimumStocks,
    });

    expect(component.pendingMinimums()).toEqual(minimumStocks);
    expect(component.form.get('minimumStocks')?.value).toEqual(minimumStocks);
  });

  it('should restore price values and profit margin from pending tab', () => {
    component.restoreFormData({
      code: '',
      name: 'Restored Product',
      categoryId: 'cat-002',
      description: '',
      active: true,
      composite: false,
      purchasePrice: null,
      taxRate: null,
      photo: null,
      components: [],
      productPrices: [{ priceTypeId: 'pt-001', price: 120, profitMargin: 25 }],
      minimumStocks: [],
    });

    expect(component.pricesArray.value).toEqual([
      { priceTypeId: 'pt-001', price: 120, profitMargin: 25 },
    ]);
  });

  it('should load entity and populate form in edit mode', () => {
    (TestBed as TestBedStatic).resetTestingModule();
    configureTestBed('prod-001');
    createComponent();

    expect(mockService.loadById).toHaveBeenCalledWith('prod-001');
    expect(component.form.get('name')?.value).toBe('Test Product');
    expect(component.form.get('categoryId')?.value).toBe('cat-001');
    expect(component.isComposite()).toBe(false);
  });

  it('should show error and navigate on load entity failure', async () => {
    (TestBed as TestBedStatic).resetTestingModule();
    configureTestBed(
      'prod-999',
      throwError(() => new Error('Not found')),
    );
    createComponent();

    await fixture.whenStable();

    const addSpy = vi.spyOn(messageService, 'add');
    const navigateSpy = vi.spyOn(router, 'navigate');

    component.onLoadEntity('prod-999');

    expect(addSpy).toHaveBeenCalledWith({
      severity: 'error',
      summary: 'Error',
      detail: 'Error al cargar el producto.',
      life: 5000,
    });
    expect(navigateSpy).toHaveBeenCalledWith(['/catalog/products']);
  });

  it('should call update on submit with valid form in edit mode', () => {
    (TestBed as TestBedStatic).resetTestingModule();
    configureTestBed('prod-001');
    createComponent();

    component.form.get('name')?.setValue('Updated Product');
    component.onSubmit();
    expect(mockService.update).toHaveBeenCalledWith('prod-001', expect.any(Object));
  });

  it('opens the saved detail after updating', () => {
    TestBed.resetTestingModule();
    configureTestBed('prod-001');
    createComponent();
    fixture.detectChanges();
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    component.onSubmit();
    expect(navigate).toHaveBeenCalledWith(['/catalog/products', 'prod-001']);
  });

  it('should show success message on update success', () => {
    (TestBed as TestBedStatic).resetTestingModule();
    configureTestBed('prod-001');
    createComponent();

    const addSpy = vi.spyOn(messageService, 'add');
    component.form.get('name')?.setValue('Updated Product');
    component.onSubmit();
    expect(addSpy).toHaveBeenCalledWith({
      severity: 'success',
      summary: 'Éxito',
      detail: 'Producto actualizado exitosamente',
      life: 3000,
    });
  });

  it('should show error message on update failure', () => {
    (TestBed as TestBedStatic).resetTestingModule();
    configureTestBed(
      'prod-001',
      of(mockProduct),
      of(mockProduct),
      throwError(() => new Error('Failed')),
    );
    createComponent();

    const addSpy = vi.spyOn(messageService, 'add');
    component.form.get('name')?.setValue('Updated Product');
    component.onSubmit();
    expect(addSpy).toHaveBeenCalledWith({
      severity: 'error',
      summary: 'Error',
      detail: 'Error al actualizar el producto.',
      life: 5000,
    });
  });

  it('should access pricesArray getter', () => {
    expect(component.pricesArray).toBeDefined();
  });

  it('should access asFormControl helper', () => {
    const control = component.asFormControl('name');
    expect(control).toBeDefined();
  });
  it('keeps the created product id after uploading its photo', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const photo = new File(['image'], 'product.png', { type: 'image/png' });
    component.form.patchValue({
      name: 'New Product',
      categoryId: 'cat-001',
      baseUnit: 'UNIT',
      photo,
    });
    component.onSubmit();
    expect(mockPhotoService.uploadPhoto).toHaveBeenCalledWith('prod-001', photo);
    expect(navigate).toHaveBeenCalledWith(['/catalog/products', 'prod-001']);
  });
});
