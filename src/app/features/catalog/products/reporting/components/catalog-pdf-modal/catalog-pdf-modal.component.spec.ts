import { provideRouter } from '@angular/router';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NO_ERRORS_SCHEMA, Component } from '@angular/core';
import { CatalogPdfModalComponent } from '@features/catalog/products/reporting/components/catalog-pdf-modal/catalog-pdf-modal.component';

@Component({
  template: `<app-catalog-pdf-modal
    [visible]="visible"
    (visibleChange)="onVisibleChange($event)"
    (onGeneratePdf)="onGeneratePdf($event)"
  ></app-catalog-pdf-modal>`,
  imports: [CatalogPdfModalComponent],
})
class HostComponent {
  visible = false;
  onVisibleChange = vi.fn();
  onGeneratePdf = vi.fn();
}

describe('CatalogPdfModalComponent', () => {
  let hostComponent: HostComponent;
  let fixture: ComponentFixture<HostComponent>;
  let component: CatalogPdfModalComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        provideRouter([]),
        { provide: AuthorizationService, useValue: { can: () => true } },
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

  it('should have default warehouseIds signal as empty', () => {
    expect(component.warehouseIds()).toEqual([]);
  });

  it('should have default withStock signal as null', () => {
    expect(component.withStock()).toBeNull();
  });

  it('should have stockOptions with 3 options', () => {
    expect(component.stockOptions).toHaveLength(3);
    expect(component.stockOptions[0].label).toBe('Todos');
    expect(component.stockOptions[1].label).toBe('Con Stock');
    expect(component.stockOptions[2].label).toBe('Sin Stock');
  });

  it('should emit onGeneratePdf with filter values on generatePdf', () => {
    component.search.set('test product');
    component.categoryIds.set(['cat-1']);
    component.warehouseIds.set(['wh-1']);
    component.withStock.set(true);

    component.generatePdf();

    expect(hostComponent.onGeneratePdf).toHaveBeenCalledWith({
      search: 'test product',
      categoryIds: ['cat-1'],
      warehouseIds: ['wh-1'],
      withStock: true,
      lowStock: undefined,
      groupBy: 'warehouse',
    });
  });

  it('should emit undefined for empty search on generatePdf', () => {
    component.search.set('');
    component.generatePdf();
    expect(hostComponent.onGeneratePdf).toHaveBeenCalledWith({
      search: undefined,
      categoryIds: undefined,
      warehouseIds: undefined,
      withStock: undefined,
      lowStock: undefined,
      groupBy: 'warehouse',
    });
  });

  it('should have default groupBy as warehouse', () => {
    expect(component.groupBy()).toBe('warehouse');
  });

  it('should emit product grouping when selected', () => {
    component.groupBy.set('product');
    component.generatePdf();
    expect(hostComponent.onGeneratePdf).toHaveBeenCalledWith(
      expect.objectContaining({ groupBy: 'product' }),
    );
  });

  it('should emit undefined for null signals on generatePdf', () => {
    component.generatePdf();
    expect(hostComponent.onGeneratePdf).toHaveBeenCalledWith({
      search: undefined,
      categoryIds: undefined,
      warehouseIds: undefined,
      withStock: undefined,
      lowStock: undefined,
      groupBy: 'warehouse',
    });
  });
});
