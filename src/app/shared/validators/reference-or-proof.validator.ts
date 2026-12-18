import { AbstractControl, ValidationErrors } from '@angular/forms';

export function hasReferenceOrProof(
  reference: string | null | undefined,
  proof: File | null | undefined,
): boolean {
  return !!reference?.trim() || !!proof;
}

export function referenceOrProofValidator(control: AbstractControl): ValidationErrors | null {
  const reference = control.get('referenceNumber')?.value as string | null | undefined;
  const proof = control.get('justificante')?.value as File | null | undefined;
  return hasReferenceOrProof(reference, proof) ? null : { referenceOrProofRequired: true };
}
