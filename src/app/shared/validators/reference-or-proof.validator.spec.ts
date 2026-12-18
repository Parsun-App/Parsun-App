import { FormBuilder } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import {
  hasReferenceOrProof,
  referenceOrProofValidator,
} from '@shared/validators/reference-or-proof.validator';

describe('referenceOrProofValidator', () => {
  const fb = new FormBuilder();

  it('accepts a reference without a proof file', () => {
    const form = fb.group(
      { referenceNumber: ['REF-1'], justificante: [null as File | null] },
      { validators: referenceOrProofValidator },
    );
    expect(form.valid).toBe(true);
  });

  it('accepts a proof file without a reference', () => {
    const file = new File(['proof'], 'proof.pdf', { type: 'application/pdf' });
    const form = fb.group(
      { referenceNumber: ['  '], justificante: [file] },
      { validators: referenceOrProofValidator },
    );
    expect(form.valid).toBe(true);
  });

  it('rejects when neither a reference nor a proof file is provided', () => {
    const form = fb.group(
      { referenceNumber: ['   '], justificante: [null as File | null] },
      { validators: referenceOrProofValidator },
    );
    expect(form.hasError('referenceOrProofRequired')).toBe(true);
    expect(form.valid).toBe(false);
  });

  it('detects whether reference or proof exists', () => {
    expect(hasReferenceOrProof('', null)).toBe(false);
    expect(hasReferenceOrProof('REF', null)).toBe(true);
    expect(hasReferenceOrProof(null, new File(['x'], 'x.png', { type: 'image/png' }))).toBe(true);
  });
});
