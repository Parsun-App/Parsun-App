import { provideRouter } from '@angular/router';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NO_ERRORS_SCHEMA, Component } from '@angular/core';
import { StockPdfModalComponent } from '@features/inventory/warehouses/reporting/components/stock-pdf-modal/stock-pdf-modal.component';

@Component({
  template: `<app-stock-pdf-modal
    [visible]="visible"
    (visibleChange)="onVisibleChange($event)"
    (onGeneratePdf)="onGeneratePdf($event)"
  ></app-stock-pdf-modal>`,
  imports: [StockPdfModalComponent],
})
class HostComponent {
  visible = false;
  onVisibleChange = vi.fn();
  onGeneratePdf = vi.fn();
}

describe('StockPdfModalComponent', () => {
  let hostComponent: HostComponent;
  let fixture: ComponentFixture<HostComponent>;
  let component: StockPdfModalComponent;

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

  it('should have default warehouseIds signal as empty', () => {
    expect(component.warehouseIds()).toEqual([]);
  });

  it('should have default categoryIds signal as empty', () => {
    expect(component.categoryIds()).toEqual([]);
  });

  it('should have default withStock signal as null', () => {
    expect(component.withStock()).toBeNull();
  });

  it('should have default lowStock signal as null', () => {
    expect(component.lowStock()).toBeNull();
  });

  it('should default grouping by warehouse', () => {
    expect(component.groupBy()).toBe('warehouse');
    expect(component.groupByOptions.map((option) => option.value)).toEqual([
      'warehouse',
      'product',
    ]);
  });

  it('should have withStockOptions with 3 options', () => {
    expect(component.withStockOptions).toHaveLength(3);
    expect(component.withStockOptions[0].label).toBe('Todos');
    expect(component.withStockOptions[1].label).toBe('Con Stock');
    expect(component.withStockOptions[2].label).toBe('Sin Stock');
  });

  it('should have lowStockOptions with 2 options', () => {
    expect(component.lowStockOptions).toHaveLength(2);
    expect(component.lowStockOptions[0].label).toBe('Todos');
    expect(component.lowStockOptions[1].label).toBe('Stock Bajo');
  });

  it('should emit onGeneratePdf with filter values on generatePdf', () => {
    component.warehouseIds.set(['wh-1']);
    component.categoryIds.set(['cat-1']);
    component.withStock.set(true);
    component.lowStock.set(false);

    component.generatePdf();

    expect(hostComponent.onGeneratePdf).toHaveBeenCalledWith({
      warehouseIds: ['wh-1'],
      categoryIds: ['cat-1'],
      withStock: true,
      lowStock: false,
      groupBy: 'warehouse',
    });
  });

  it('should emit undefined for null signals on generatePdf', () => {
    component.generatePdf();
    expect(hostComponent.onGeneratePdf).toHaveBeenCalledWith({
      warehouseIds: undefined,
      categoryIds: undefined,
      withStock: undefined,
      lowStock: undefined,
      groupBy: 'warehouse',
    });
  });

  it('should emit the selected grouping by product', () => {
    component.groupBy.set('product');
    component.generatePdf();
    expect(hostComponent.onGeneratePdf).toHaveBeenCalledWith(
      expect.objectContaining({ groupBy: 'product' }),
    );
  });
});
