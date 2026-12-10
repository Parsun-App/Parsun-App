import { provideRouter } from '@angular/router';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { NO_ERRORS_SCHEMA, Component } from '@angular/core';
import { InvoicePdfModalComponent } from '@features/sales/invoices/invoices/reporting/components/invoice-pdf-modal/invoice-pdf-modal.component';

@Component({
  template: `<app-invoice-pdf-modal
    [visible]="visible"
    (visibleChange)="onVisibleChange($event)"
    (onGeneratePdf)="onGeneratePdf($event)"
  ></app-invoice-pdf-modal>`,
  imports: [InvoicePdfModalComponent],
})
class HostComponent {
  visible = false;
  onVisibleChange = vi.fn();
  onGeneratePdf = vi.fn();
}

function setup(overrides: { visible?: boolean } = {}) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [HostComponent],
    schemas: [NO_ERRORS_SCHEMA],
    providers: [
      provideRouter([]),
      { provide: AuthorizationService, useValue: { can: () => true } },
    ],
  });
  TestBed.compileComponents();

  const fixture = TestBed.createComponent(HostComponent);
  const hostComponent = fixture.componentInstance;

  hostComponent.visible = overrides.visible ?? false;
  fixture.detectChanges();

  const component = fixture.debugElement.children[0].componentInstance as InvoicePdfModalComponent;

  return { fixture, hostComponent, component };
}

describe('InvoicePdfModalComponent', () => {
  let hostComponent: HostComponent;
  let component: InvoicePdfModalComponent;

  beforeEach(() => {
    const result = setup();
    hostComponent = result.hostComponent;
    component = result.component;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have default visible input as false', () => {
    expect(component.visible()).toBe(false);
  });

  it('should have default dateFrom signal as null', () => {
    expect(component.dateFrom()).toBeNull();
  });

  it('should have default dateTo signal as null', () => {
    expect(component.dateTo()).toBeNull();
  });

  it('should have default statuses as empty', () => {
    expect(component.statuses()).toEqual([]);
  });

  it('should have default productIds as empty', () => {
    expect(component.productIds()).toEqual([]);
  });

  it('should have default categoryIds as empty', () => {
    expect(component.categoryIds()).toEqual([]);
  });

  it('should have default mode signal as SIMPLE', () => {
    expect(component.mode()).toBe('SIMPLE');
  });

  it('should have statusOptions with all statuses', () => {
    const values = component.statusOptions.map((o) => o.value);
    expect(values).toContain(null);
    expect(values).toContain('DRAFT');
    expect(values).toContain('PENDING_PAYMENT');
    expect(values).toContain('PARTIALLY_PAID');
    expect(values).toContain('PAID');
    expect(values).toContain('CANCELLED');
  });

  it('should have modeOptions with 2 options', () => {
    expect(component.modeOptions).toHaveLength(2);
    expect(component.modeOptions[0].value).toBe('SIMPLE');
    expect(component.modeOptions[1].value).toBe('DETAILED');
  });
});

describe('InvoicePdfModalComponent - with data', () => {
  let hostComponent: HostComponent;
  let component: InvoicePdfModalComponent;

  beforeEach(() => {
    const result = setup({ visible: true });
    hostComponent = result.hostComponent;
    component = result.component;
  });

  it('should have visible input as true', () => {
    expect(component.visible()).toBe(true);
  });

  it('should emit visibleChange with false on onHide', () => {
    component.onHide();
    expect(hostComponent.onVisibleChange).toHaveBeenCalledWith(false);
  });

  it('should emit onGeneratePdf with formatted dates on generatePdf', () => {
    component.dateFrom.set(new Date('2025-01-15'));
    component.dateTo.set(new Date('2025-12-31'));
    component.statuses.set(['PAID']);
    component.productIds.set(['prod-1']);
    component.categoryIds.set(['cat-1']);
    component.mode.set('DETAILED');

    component.generatePdf();

    expect(hostComponent.onGeneratePdf).toHaveBeenCalledWith({
      dateFrom: '2025-01-15',
      dateTo: '2025-12-31',
      statuses: ['PAID'],
      productIds: ['prod-1'],
      categoryIds: ['cat-1'],
      mode: 'DETAILED',
    });
  });

  it('should emit undefined for null dates on generatePdf', () => {
    component.generatePdf();
    expect(hostComponent.onGeneratePdf).toHaveBeenCalledWith({
      dateFrom: undefined,
      dateTo: undefined,
      status: undefined,
      productIds: undefined,
      categoryIds: undefined,
      mode: 'SIMPLE',
    });
  });

  it('should format date correctly with single-digit month and day', () => {
    component.dateFrom.set(new Date('2025-02-03'));
    component.generatePdf();
    expect(hostComponent.onGeneratePdf).toHaveBeenCalledWith(
      expect.objectContaining({ dateFrom: '2025-02-03' }),
    );
  });
});
