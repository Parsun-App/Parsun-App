export interface PaymentRequestWithProof {
  justificante?: File | null;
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
  if (request.justificante) return paymentFormData(request);
  const { justificante, ...payload } = request;
  void justificante;
  return payload;
}
