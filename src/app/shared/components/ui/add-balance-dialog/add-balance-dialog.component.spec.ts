import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AddBalanceDialogComponent,
  AddBalanceSubmission,
} from '@shared/components/ui/add-balance-dialog/add-balance-dialog.component';

describe('AddBalanceDialogComponent', () => {
  let fixture: ComponentFixture<AddBalanceDialogComponent>;
  let component: AddBalanceDialogComponent;
  let messages: MessageService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddBalanceDialogComponent],
      providers: [MessageService],
    }).compileComponents();
    fixture = TestBed.createComponent(AddBalanceDialogComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('titleKey', 'partners.customers.addBalance');
    fixture.componentRef.setInput('submitLabelKey', 'partners.customers.addBalance');
    messages = TestBed.inject(MessageService);
  });

  it('requires amount and notes before submitting', () => {
    const received: AddBalanceSubmission[] = [];
    component.submitted.subscribe((event) => received.push(event));
    const addSpy = vi.spyOn(messages, 'add');

    component.form.setValue({ amount: null, notes: '   ', reference: '' });
    component.submit();

    expect(received).toHaveLength(0);
    expect(component.form.invalid).toBe(true);
    expect(addSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'warn',
        detail: 'shared.completeAmountAndNote',
      }),
    );
  });

  it('emits trimmed notes and amount when the form is valid', () => {
    const received: AddBalanceSubmission[] = [];
    component.submitted.subscribe((event) => received.push(event));

    component.form.setValue({ amount: 25.5, notes: '  Saldo inicial  ', reference: '' });
    component.submit();

    expect(received).toEqual([{ amount: 25.5, notes: 'Saldo inicial' }]);
  });

  it('emits an optional trimmed reference only when provided', () => {
    const received: AddBalanceSubmission[] = [];
    component.submitted.subscribe((event) => received.push(event));

    component.form.setValue({ amount: 10, notes: 'Saldo', reference: '  REF-123  ' });
    component.submit();

    expect(received).toEqual([{ amount: 10, notes: 'Saldo', reference: 'REF-123' }]);
  });

  it('rejects a reference longer than 100 characters', () => {
    component.form.setValue({ amount: 10, notes: 'Saldo', reference: 'r'.repeat(101) });
    expect(component.form.get('reference')?.hasError('maxlength')).toBe(true);
  });

  it('rejects notes longer than 100 characters', () => {
    component.form.setValue({ amount: 10, notes: 'x'.repeat(101), reference: '' });
    expect(component.form.get('notes')?.hasError('maxlength')).toBe(true);
  });
});
