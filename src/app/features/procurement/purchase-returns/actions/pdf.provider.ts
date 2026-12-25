import { Provider } from '@angular/core';
import { PDF_HANDLERS, PdfHandlerRegistration } from '@shared/services/pdf-handlers.token';

export function providePdfHandler(): Provider {
  return {
    provide: PDF_HANDLERS,
    multi: true,
    useFactory: (): PdfHandlerRegistration => ({
      resource: 'purchase-returns',
      build: (id: string, label: string) => ({
        url: `/api/reports/purchase-returns/${id}/pdf`,
        title: `Devolución de Compra ${label}`,
        fileName: `devolucion-compra-${label}.pdf`,
      }),
    }),
  };
}
