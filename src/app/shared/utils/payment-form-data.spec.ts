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
