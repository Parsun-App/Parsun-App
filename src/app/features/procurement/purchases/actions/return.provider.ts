import { Provider } from '@angular/core';
import {
  ACTION_DIALOG_HANDLERS,
  ActionDialogHandlerRegistration,
} from '@shared/services/action-dialog-handlers.token';

export function provideReturnHandler(): Provider {
  const registration: ActionDialogHandlerRegistration = {
    resource: 'purchases',
    label: 'Devolución',
    load: () =>
      import('@features/procurement/purchases/components/purchase-return-dialog-wrapper/purchase-return-dialog-wrapper.component').then(
        (module) => module.PurchaseReturnDialogWrapperComponent,
      ),
  };
  return { provide: ACTION_DIALOG_HANDLERS, multi: true, useValue: registration };
}
