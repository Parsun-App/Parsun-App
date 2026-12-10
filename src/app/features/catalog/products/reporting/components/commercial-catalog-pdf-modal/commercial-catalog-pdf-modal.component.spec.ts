import { provideRouter } from '@angular/router';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NO_ERRORS_SCHEMA, Component } from '@angular/core';
import { CommercialCatalogPdfModalComponent } from '@features/catalog/products/reporting/components/commercial-catalog-pdf-modal/commercial-catalog-pdf-modal.component';
import { CategoryApplicationService } from '@features/catalog/categories/services/application/category-application.service';
import { PriceTypeApplicationService } from '@features/catalog/price-types/services/application/price-type-application.service';
import { WarehouseApplicationService } from '@features/inventory/warehouses/services/application/warehouse-application.service';

@Component({
  template: `<app-commercial-catalog-pdf-modal
    [visible]="visible"
    (visibleChange)="onVisibleChange($event)"
    (onGeneratePdf)="onGeneratePdf($event)"
  ></app-commercial-catalog-pdf-modal>`,
  imports: [CommercialCatalogPdfModalComponent],
})
class HostComponent {
  visible = false;
  onVisibleChange = vi.fn();
  onGeneratePdf = vi.fn();
}

function createMockCategoryService() {
  return {
    categories: vi.fn(() => []),
    loadAll: vi.fn(() => ({ subscribe: vi.fn() })),
  };
}

function createMockPriceTypeService() {
  return {
    priceTypes: vi.fn(() => []),
    loadAll: vi.fn(() => ({ subscribe: vi.fn() })),
  };
}

function createMockWarehouseService() {
  return {
    simpleWarehouses: vi.fn(() => []),
    loadSimpleWarehouses: vi.fn(() => ({ subscribe: vi.fn() })),
  };
}

describe('CommercialCatalogPdfModalComponent', () => {
  let hostComponent: HostComponent;
  let fixture: ComponentFixture<HostComponent>;
  let component: CommercialCatalogPdfModalComponent;
  let mockCategoryService: ReturnType<typeof createMockCategoryService>;
  let mockPriceTypeService: ReturnType<typeof createMockPriceTypeService>;
  let mockWarehouseService: ReturnType<typeof createMockWarehouseService>;

  beforeEach(() => {
    mockCategoryService = createMockCategoryService();
    mockPriceTypeService = createMockPriceTypeService();
    mockWarehouseService = createMockWarehouseService();

    TestBed.configureTestingModule({
      imports: [HostComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        provideRouter([]),
        { provide: AuthorizationService, useValue: { can: () => true } },
        { provide: CategoryApplicationService, useValue: mockCategoryService },
        { provide: PriceTypeApplicationService, useValue: mockPriceTypeService },
        { provide: WarehouseApplicationService, useValue: mockWarehouseService },
      ],
    });

    TestBed.compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    hostComponent = fixture.componentInstance;
    fixture.detectChanges();
    component = fixture.debugElement.children[0].componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have default visible input as false', () => {
    expect(component.visible()).toBe(false);
  });

  it('should have default search signal as empty string', () => {
    expect(component.search()).toBe('');
  });

  it('should have default categoryIds signal as empty', () => {
    expect(component.categoryIds()).toEqual([]);
  });

  it('should have default priceTypeId signal as null', () => {
    expect(component.priceTypeId()).toBeNull();
  });

  it('should call loadAll for categories and priceTypes on loadFilters', () => {
    component.loadFilters();
    expect(mockCategoryService.loadAll).toHaveBeenCalledWith({ size: 1000 });
    expect(mockPriceTypeService.loadAll).toHaveBeenCalled();
  });

  it('should emit onGeneratePdf with filters on generatePdf', () => {
    component.search.set('test');
    component.categoryIds.set(['cat-1']);
    component.priceTypeId.set('pt-1');
    component.active.set(false);

    component.generatePdf();

    expect(hostComponent.onGeneratePdf).toHaveBeenCalledWith({
      search: 'test',
      categoryIds: ['cat-1'],
      warehouseIds: undefined,
      showStock: true,
      priceTypeId: 'pt-1',
      active: false,
    });
  });

  it('should emit undefined for empty values on generatePdf', () => {
    component.generatePdf();
    expect(hostComponent.onGeneratePdf).toHaveBeenCalledWith({
      search: undefined,
      categoryIds: undefined,
      warehouseIds: undefined,
      showStock: true,
      priceTypeId: undefined,
      active: true,
    });
  });

  it('should compute priceTypeOptions from priceTypeService', () => {
    mockPriceTypeService.priceTypes.mockReturnValue([
      { id: 'pt-1', name: 'Minorista' },
      { id: 'pt-2', name: 'Mayorista' },
    ]);
    mockCategoryService.categories.mockReturnValue([]);
    mockCategoryService.loadAll.mockReturnValue({ subscribe: vi.fn() });
    mockPriceTypeService.loadAll.mockReturnValue({ subscribe: vi.fn() });

    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const c = fixture.debugElement.children[0].componentInstance;

    const options = c.priceTypeOptions();
    expect(options).toHaveLength(3);
    expect(options[0].label).toBe('Sin precio');
    expect(options[1].label).toBe('Minorista');
    expect(options[2].label).toBe('Mayorista');
  });
});
