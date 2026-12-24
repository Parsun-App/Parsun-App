import { StatusVariant } from '@shared/models/status-variant';
import { QuoteStatus } from '@features/sales/quotes/models/enums/quote-status.enum';

export function quoteStatusVariant(status: QuoteStatus | string): StatusVariant {
  const variants: Record<string, StatusVariant> = {
    [QuoteStatus.DRAFT]: 'secondary',
    [QuoteStatus.CUSTOMER_DRAFT]: 'warning',
    [QuoteStatus.CANCELLED]: 'danger',
    [QuoteStatus.CONVERTED_TO_ORDER]: 'success',
    [QuoteStatus.CONVERTED_TO_INVOICE]: 'success',
    CONVERTED: 'success',
    EXPIRED: 'warning',
  };
  return variants[status] ?? 'label';
}
