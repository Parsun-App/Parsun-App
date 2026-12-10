import { Provider } from '@angular/core';
import { DELETE_HANDLERS, DeleteHandlerRegistration } from '@shared/services/delete-handlers.token';
import { PurchaseReturnApplicationService } from '@features/procurement/purchase-returns/services/application/purchase-return-application.service';

export function provideDeleteHandler(): Provider {
  return {
    provide: DELETE_HANDLERS,
    multi: true,
    useFactory: (service: PurchaseReturnApplicationService): DeleteHandlerRegistration => ({
      resource: 'purchase-returns',
      execute: (id: string) => service.delete(id),
    }),
    deps: [PurchaseReturnApplicationService],
  };
}
