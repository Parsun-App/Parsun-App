import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BulkPaymentTypeDialogComponent } from '@features/sales/invoices/invoices/components/bulk-payment-type-dialog/bulk-payment-type-dialog.component';
import { PaymentType } from '@features/sales/invoices/invoices/models/enums/payment-type.enum';

describe('BulkPaymentTypeDialogComponent', () => {
  let fixture: ComponentFixture<BulkPaymentTypeDialogComponent>;
  let component: BulkPaymentTypeDialogComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [BulkPaymentTypeDialogComponent],
      schemas: [NO_ERRORS_SCHEMA],
    });

    fixture = TestBed.createComponent(BulkPaymentTypeDialogComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should start without a selected payment type', () => {
    expect(component.selected()).toBeNull();
    expect(component.showResetWarning()).toBe(false);
  });

  it('should expose the reset warning when the form has data', () => {
    fixture.componentRef.setInput('showResetWarning', true);
    fixture.detectChanges();

    expect(component.showResetWarning()).toBe(true);
  });

  it('should emit the selected payment type and close', () => {
    const confirmed = vi.fn();
    component.confirmed.subscribe(confirmed);
    component.visible.set(true);
    component.select(PaymentType.CREDIT);

    component.confirm();

    expect(confirmed).toHaveBeenCalledWith(PaymentType.CREDIT);
    expect(component.visible()).toBe(false);
    expect(component.selected()).toBeNull();
  });

  it('should not emit without a selection', () => {
    const confirmed = vi.fn();
    component.confirmed.subscribe(confirmed);

    component.confirm();

    expect(confirmed).not.toHaveBeenCalled();
  });

  it('should clear the selection when cancelled', () => {
    component.select(PaymentType.CASH);

    component.cancel();

    expect(component.visible()).toBe(false);
    expect(component.selected()).toBeNull();
  });
});
