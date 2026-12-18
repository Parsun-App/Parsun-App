export interface PaymentRequestWithProof {
  justificante?: File | null;
}

export function paymentFormData(request: object): FormData {
  const formData = new FormData();
  for (const [key, value] of Object.entries(request as Record<string, unknown>)) {
    if (value === null || value === undefined || value === '') continue;
    if (value instanceof File) {
      formData.append(key, value);
      continue;
    }
    formData.append(key, String(value));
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
