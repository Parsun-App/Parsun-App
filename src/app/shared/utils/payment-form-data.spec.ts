import { describe, expect, it } from 'vitest';
import { paymentFormData, paymentPayload } from '@shared/utils/payment-form-data';

describe('paymentFormData', () => {
  it('appends a proof file and payment fields', () => {
    const file = new File(['proof'], 'proof.pdf', { type: 'application/pdf' });
    const body = paymentFormData({
      paymentMethodId: 'method-1',
      amount: 10,
      useBalance: false,
      referenceNumber: 'REF-1',
      justificante: file,
    });

    expect(body.get('paymentMethodId')).toBe('method-1');
    expect(body.get('amount')).toBe('10');
    expect(body.get('useBalance')).toBe('false');
    expect(body.get('justificante')).toBe(file);
  });

  it('serializes nested arrays and objects with bracket notation', () => {
    const file = new File(['proof'], 'proof.pdf', { type: 'application/pdf' });
    const body = paymentFormData({
      customerId: 'customer-1',
      targets: [
        { invoiceId: 'invoice-1', amount: 40 },
        { invoiceId: 'invoice-2', amount: 35 },
      ],
      justificante: file,
    });

    expect(body.get('targets[0][invoiceId]')).toBe('invoice-1');
    expect(body.get('targets[0][amount]')).toBe('40');
    expect(body.get('targets[1][invoiceId]')).toBe('invoice-2');
    expect(body.get('targets[1][amount]')).toBe('35');
    expect(body.get('justificante')).toBe(file);
  });

  it('omits empty optional fields', () => {
    const body = paymentFormData({ paymentMethodId: 'method-1', referenceNumber: '', notes: null });
    expect(body.has('referenceNumber')).toBe(false);
    expect(body.has('notes')).toBe(false);
  });

  it('keeps JSON payload when no proof is attached', () => {
    const payload = paymentPayload({
      paymentMethodId: 'method-1',
      referenceNumber: 'REF-1',
      justificante: null,
    });
    expect(payload).toEqual({ paymentMethodId: 'method-1', referenceNumber: 'REF-1' });
  });

  it('returns FormData when a proof is attached', () => {
    const file = new File(['proof'], 'proof.pdf', { type: 'application/pdf' });
    const payload = paymentPayload({ paymentMethodId: 'method-1', justificante: file });
    expect(payload).toBeInstanceOf(FormData);
    expect((payload as FormData).get('justificante')).toBe(file);
  });
});

describe('paymentPayload split payments', () => {
  it('builds multipart request with per-split voucher files', () => {
    const first = new File(['a'], 'first.pdf', { type: 'application/pdf' });
    const second = new File(['b'], 'second.pdf', { type: 'application/pdf' });
    const payload = paymentPayload({
      amount: 100,
      paymentDate: '2026-12-21',
      paymentSplits: [
        { paymentMethodId: null, amount: 30 },
        { paymentMethodId: 'method-1', amount: 40, file: first },
        { paymentMethodId: 'method-2', amount: 30, referenceNumber: 'REF-2', file: second },
      ],
    });
    expect(payload).toBeInstanceOf(FormData);
    const body = payload as FormData;
    expect(body.get('paymentSplits[0][amount]')).toBe('30');
    expect(body.get('paymentSplits[1][paymentMethodId]')).toBe('method-1');
    expect(body.get('paymentSplits[2][referenceNumber]')).toBe('REF-2');
    const files = body.getAll('justificantes[]');
    expect(files).toHaveLength(2);
  });

  it('returns a plain payload with voucher indexes when there are no files', () => {
    const payload = paymentPayload({
      amount: 100,
      paymentDate: '2026-12-21',
      paymentSplits: [
        { paymentMethodId: null, amount: 30 },
        { paymentMethodId: 'method-1', amount: 70, referenceNumber: 'REF-1' },
      ],
    });
    expect(payload).toMatchObject({
      paymentSplits: [
        { paymentMethodId: null, amount: 30 },
        { paymentMethodId: 'method-1', amount: 70, referenceNumber: 'REF-1' },
      ],
    });
  });
});
