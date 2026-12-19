import { provideRouter } from '@angular/router';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NO_ERRORS_SCHEMA, Component } from '@angular/core';
import { MovementsPdfModalComponent } from '@features/inventory/warehouses/reporting/components/movements-pdf-modal/movements-pdf-modal.component';

@Component({
  template: `<app-movements-pdf-modal
    [visible]="visible"
    (visibleChange)="onVisibleChange($event)"
    (onGeneratePdf)="onGeneratePdf($event)"
  ></app-movements-pdf-modal>`,
  imports: [MovementsPdfModalComponent],
})
class HostComponent {
  visible = false;
  onVisibleChange = vi.fn();
  onGeneratePdf = vi.fn();
}

describe('MovementsPdfModalComponent', () => {
  let hostComponent: HostComponent;
  let fixture: ComponentFixture<HostComponent>;
  let component: MovementsPdfModalComponent;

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

  it('should have default movementTypes signal as empty', () => {
    expect(component.movementTypes()).toEqual([]);
  });

  it('should have default from signal as null', () => {
    expect(component.from()).toBeNull();
  });

  it('should have default to signal as null', () => {
    expect(component.to()).toBeNull();
  });

  it('should have movementTypeOptions with all types', () => {
    const values = component.movementTypeOptions.map((o) => o.value);
    expect(values).not.toContain(null);
    expect(values).toContain('ENTRY');
    expect(values).toContain('EXIT');
    expect(values).toContain('ADJUSTMENT');
    expect(values).toContain('TRANSFER_IN');
    expect(values).toContain('TRANSFER_OUT');
    expect(values).toContain('COMPONENT_EXIT');
    expect(values).toContain('RETURN_ENTRY');
    expect(values).toContain('CANCEL_ENTRY');
    expect(values).toContain('SALE_EXIT');
    expect(values).toContain('PURCHASE_RETURN_EXIT');
    expect(values).toHaveLength(10);
  });
});

describe('MovementsPdfModalComponent - visible', () => {
  let hostComponent: HostComponent;
  let fixture: ComponentFixture<HostComponent>;
  let component: MovementsPdfModalComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [],
    });

    TestBed.compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    hostComponent = fixture.componentInstance;
    hostComponent.visible = true;
    fixture.detectChanges();
    component = fixture.debugElement.children[0].componentInstance;
  });

  it('should have visible input as true', () => {
    expect(component.visible()).toBe(true);
  });

  it('should emit onGeneratePdf with filter values on generatePdf', () => {
    component.warehouseIds.set(['wh-1']);
    component.movementTypes.set(['ENTRY', 'EXIT']);
    component.from.set(new Date(2025, 0, 1));
    component.to.set(new Date(2025, 11, 31));

    component.generatePdf();

    expect(hostComponent.onGeneratePdf).toHaveBeenCalledWith({
      warehouseIds: ['wh-1'],
      categoryIds: undefined,
      movementTypes: ['ENTRY', 'EXIT'],
      from: '2025-01-01',
      to: '2025-12-31',
    });
  });

  it('should emit undefined for null/empty signals on generatePdf', () => {
    component.generatePdf();
    expect(hostComponent.onGeneratePdf).toHaveBeenCalledWith({
      warehouseIds: undefined,
      categoryIds: undefined,
      movementTypes: undefined,
      from: undefined,
      to: undefined,
    });
  });
});
