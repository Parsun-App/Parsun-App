import { Routes } from '@angular/router';
import { authGuard } from '@features/platform/auth/guards/auth.guard';
import { modulePermissionGuard } from '@features/platform/auth/guards/module-permission.guard';
import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';

export const PURCHASE_RETURN_ROUTES: Routes = [
  {
    path: '',
    canActivate: [authGuard, modulePermissionGuard],
    data: { module: BusinessModule.PURCHASES_RETURNS },
    canActivateChild: [modulePermissionGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('@features/procurement/purchase-returns/pages/purchase-return-list-page/purchase-return-list-page.component').then(
            (m) => m.PurchaseReturnListPageComponent,
          ),
        title: 'Devoluciones de Compra',
      },
      {
        path: 'new',
        data: { requiredPermissions: ['PURCHASES_RETURNS:CREATE'] },
        loadComponent: () =>
          import('@features/procurement/purchase-returns/pages/purchase-return-form-page/purchase-return-form-page.component').then(
            (m) => m.PurchaseReturnFormPageComponent,
          ),
        title: 'Nueva Devolución de Compra',
      },
      {
        path: ':id',
        data: { requiredPermissions: ['PURCHASES_RETURNS:READ'] },
        loadComponent: () =>
          import('@features/procurement/purchase-returns/pages/purchase-return-detail-page/purchase-return-detail-page.component').then(
            (m) => m.PurchaseReturnDetailPageComponent,
          ),
        title: 'Detalle de Devolución de Compra',
      },
    ],
  },
];
