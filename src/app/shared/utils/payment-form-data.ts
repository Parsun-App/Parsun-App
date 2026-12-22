import type { PaymentSplitRequest } from '@features/finance/treasury/receivables/models/interfaces/payment-request.interface';

export interface PaymentRequestWithProof {
  justificante?: File | null;
  paymentSplits?: PaymentSplitRequest[];
}

function appendFormValue(formData: FormData, key: string, value: unknown): void {
  if (value === null || value === undefined || value === '') return;
  if (value instanceof File) {
    formData.append(key, value);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => appendFormValue(formData, `${key}[${index}]`, item));
    return;
  }
  if (typeof value === 'object') {
    for (const [nestedKey, nestedValue] of Object.entries(value as Record<string, unknown>)) {
      appendFormValue(formData, `${key}[${nestedKey}]`, nestedValue);
    }
    return;
  }
  formData.append(key, String(value));
}

export function paymentFormData(request: object): FormData {
  const formData = new FormData();
  for (const [key, value] of Object.entries(request as Record<string, unknown>)) {
    appendFormValue(formData, key, value);
  }
  return formData;
}

export function paymentPayload<T extends PaymentRequestWithProof>(
  request: T,
): Omit<T, 'justificante'> | FormData {
  const splitFiles: File[] = [];
  const paymentSplits = request.paymentSplits?.map((split) => {
    const { file, ...rest } = split;
    let voucherIndex = rest.voucherIndex;
    if (file) {
      voucherIndex = splitFiles.length;
      splitFiles.push(file);
    }
    return { ...rest, ...(voucherIndex !== undefined ? { voucherIndex } : {}) };
  });
  const hasSplitFiles = splitFiles.length > 0;
  if (request.justificante || hasSplitFiles) {
    const { justificante, paymentSplits: _splits, ...rest } = request;
    void _splits;
    const formData = paymentFormData({
      ...rest,
      ...(paymentSplits ? { paymentSplits } : {}),
    });
    if (justificante) formData.append('justificante', justificante);
    for (const file of splitFiles) formData.append('justificantes[]', file);
    return formData;
  }
  const { justificante, paymentSplits: _splits, ...payload } = request;
  void justificante;
  void _splits;
  return { ...payload, ...(paymentSplits ? { paymentSplits } : {}) } as Omit<T, 'justificante'>;
}
