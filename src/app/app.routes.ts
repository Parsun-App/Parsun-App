import { inject } from '@angular/core';
import { Router, Routes, UrlSegment } from '@angular/router';
import { authGuard } from '@features/platform/auth/guards/auth.guard';
import { homeRedirectGuard } from '@features/platform/auth/guards/home-redirect.guard';
import { modulePermissionGuard } from '@features/platform/auth/guards/module-permission.guard';
import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import { CompanyPermission } from '@features/platform/company/permissions';

function legacyRoute(source: string, destination: string): Routes[number] {
  return {
    matcher: (segments) => (segments[0]?.path === source ? { consumed: segments } : null),
    redirectTo: ({ url, queryParams, fragment }) => {
      const tree = inject(Router).createUrlTree(['/' + destination], {
        queryParams,
        fragment: fragment ?? undefined,
      });
      const segments = tree.root.children['primary'].segments;
      const last = segments.length - 1;
      segments[last] = new UrlSegment(segments[last].path, url[0]?.parameters ?? {});
      segments.push(
        ...url.slice(1).map((segment) => new UrlSegment(segment.path, segment.parameters)),
      );
      return tree;
    },
  };
}

function legacyNestedRoute(first: string, second: string, destination: string): Routes[number] {
  return {
    matcher: (segments) =>
      segments[0]?.path === first && segments[1]?.path === second ? { consumed: segments } : null,
    redirectTo: ({ url, queryParams, fragment }) => {
      const tree = inject(Router).createUrlTree(['/' + destination], {
        queryParams,
        fragment: fragment ?? undefined,
      });
      const segments = tree.root.children['primary'].segments;
      const last = segments.length - 1;
      segments[last] = new UrlSegment(segments[last].path, url[0]?.parameters ?? {});
      segments.push(
        ...url.slice(2).map((segment) => new UrlSegment(segment.path, segment.parameters)),
      );
      return tree;
    },
  };
}

function areaEntry(area: string): Routes[number] {
  return {
    path: '',
    pathMatch: 'full',
    data: { navigationArea: area },
    canActivate: [homeRedirectGuard],
    loadComponent: () =>
      import('@features/platform/auth/pages/login/login-page.component').then(
        (m) => m.LoginPageComponent,
      ),
  };
}

export const routes: Routes = [
  legacyRoute('quotes', 'sales/quotes'),
  legacyRoute('orders', 'sales/orders'),
  legacyRoute('purchases', 'procurement/purchases'),
  legacyRoute('products', 'catalog/products'),
  legacyRoute('categories', 'catalog/categories'),
  legacyRoute('price-types', 'catalog/price-types'),
  legacyRoute('warehouses', 'inventory/warehouses'),
  legacyRoute('invoices', 'sales/invoices'),
  legacyRoute('returns', 'sales/returns'),
  legacyRoute('credit-notes', 'sales/credit-notes'),
  legacyRoute('debit-notes', 'sales/debit-notes'),
  legacyRoute('receivables', 'finance/treasury/receivables'),
  legacyRoute('payables', 'finance/treasury/payables'),
  legacyRoute('payment-methods', 'finance/treasury/payment-methods'),
  legacyRoute('customers', 'partners/customers'),
  legacyRoute('suppliers', 'partners/suppliers'),
  legacyRoute('dashboard', 'analytics/dashboard'),
  legacyRoute('users', 'platform/users'),
  legacyRoute('auth', 'platform/auth'),
  legacyNestedRoute('finance', 'billing', 'sales'),
  {
    path: '',
    pathMatch: 'full',
    canActivate: [homeRedirectGuard],
    loadComponent: () =>
      import('@features/platform/auth/pages/login/login-page.component').then(
        (m) => m.LoginPageComponent,
      ),
  },
  {
    path: 'platform/auth',
    loadChildren: () => import('@features/platform/auth/routing').then((m) => m.AUTH_ROUTES),
  },
  {
    path: '',
    loadComponent: () =>
      import('@core/layouts/main-layout.component').then((m) => m.MainLayoutComponent),
    children: [
      {
        path: 'platform',
        children: [
          areaEntry('platform'),
          {
            path: 'company/edit',
            canActivate: [authGuard, modulePermissionGuard],
            data: { permission: CompanyPermission.EDIT },
            loadComponent: () =>
              import('@features/platform/company/company-page.component').then(
                (m) => m.CompanyPageComponent,
              ),
          },
          {
            path: 'company',
            canActivate: [authGuard, modulePermissionGuard],
            data: { permission: CompanyPermission.VIEW },
            loadComponent: () =>
              import('@features/platform/company/company-details.component').then(
                (m) => m.CompanyDetailsComponent,
              ),
          },
          {
            path: 'auth',
            loadChildren: () =>
              import('@features/platform/auth/routing').then((m) => m.AUTHENTICATED_AUTH_ROUTES),
          },
          {
            path: 'roles',
            loadChildren: () =>
              import('@features/platform/auth/role/routing/roles.routes').then(
                (m) => m.ROLES_ROUTES,
              ),
          },
          {
            path: 'departments',
            loadChildren: () =>
              import('@features/platform/auth/department/routing/departments.routes').then(
                (m) => m.DEPARTMENTS_ROUTES,
              ),
          },
          {
            path: 'users',
            loadChildren: () =>
              import('@features/platform/auth/user/routing').then((m) => m.USER_ROUTES),
          },
        ],
      },
      {
        path: 'analytics',
        children: [
          areaEntry('analytics'),
          {
            path: 'dashboard',
            canActivate: [authGuard, modulePermissionGuard],
            data: { module: BusinessModule.DASHBOARD },
            loadComponent: () =>
              import('@features/analytics/dashboard/pages/dashboard-page/dashboard-page.component').then(
                (m) => m.DashboardPageComponent,
              ),
          },
        ],
      },
      {
        path: 'partners',
        children: [
          areaEntry('partners'),
          {
            path: 'customers',
            loadChildren: () =>
              import('@features/partners/customers/routing').then((m) => m.CUSTOMER_ROUTES),
          },
          {
            path: 'suppliers',
            loadChildren: () =>
              import('@features/partners/suppliers/routing').then((m) => m.SUPPLIER_ROUTES),
          },
        ],
      },
      {
        path: 'procurement',
        children: [
          areaEntry('procurement'),
          {
            path: 'purchases',
            loadChildren: () =>
              import('@features/procurement/purchases/routing').then((m) => m.PURCHASE_ROUTES),
          },
          {
            path: 'purchase-returns',
            loadChildren: () =>
              import('@features/procurement/purchase-returns/routing').then(
                (m) => m.PURCHASE_RETURN_ROUTES,
              ),
          },
        ],
      },
      {
        path: 'catalog',
        children: [
          areaEntry('catalog'),
          {
            path: 'categories',
            loadChildren: () =>
              import('@features/catalog/categories/routing').then((m) => m.CATEGORY_ROUTES),
          },
          {
            path: 'price-types',
            loadChildren: () =>
              import('@features/catalog/price-types/routing').then((m) => m.PRICE_TYPE_ROUTES),
          },
          {
            path: 'products',
            loadChildren: () =>
              import('@features/catalog/products/routing').then((m) => m.PRODUCT_ROUTES),
          },
        ],
      },
      {
        path: 'inventory',
        children: [
          areaEntry('inventory'),
          {
            path: 'warehouses',
            loadChildren: () =>
              import('@features/inventory/warehouses/routing').then((m) => m.WAREHOUSE_ROUTES),
          },
        ],
      },
      {
        path: 'sales',
        children: [
          areaEntry('sales'),
          {
            path: 'orders',
            loadChildren: () =>
              import('@features/sales/orders/routing').then((m) => m.ORDER_ROUTES),
          },
          {
            path: 'quotes',
            loadChildren: () =>
              import('@features/sales/quotes/routing').then((m) => m.QUOTE_ROUTES),
          },
          {
            path: 'invoices',
            loadChildren: () =>
              import('@features/sales/invoices/invoices/routing').then((m) => m.INVOICE_ROUTES),
          },
          {
            path: 'returns',
            loadChildren: () =>
              import('@features/sales/invoices/returns/routing').then((m) => m.RETURN_ROUTES),
          },
          {
            path: 'credit-notes',
            loadChildren: () =>
              import('@features/sales/invoices/credit-notes/routing').then(
                (m) => m.CREDIT_NOTE_ROUTES,
              ),
          },
          {
            path: 'debit-notes',
            loadChildren: () =>
              import('@features/sales/invoices/debit-notes/routing').then(
                (m) => m.DEBIT_NOTE_ROUTES,
              ),
          },
        ],
      },
      {
        path: 'finance',
        children: [
          areaEntry('finance'),
          {
            path: 'treasury',
            children: [
              areaEntry('finance/treasury'),
              {
                path: 'payment-methods',
                loadChildren: () =>
                  import('@features/finance/treasury/payment-methods/routing').then(
                    (m) => m.PAYMENT_METHOD_ROUTES,
                  ),
              },
              {
                path: 'receivables',
                loadChildren: () =>
                  import('@features/finance/treasury/receivables/routing').then(
                    (m) => m.RECEIVABLES_ROUTES,
                  ),
              },
              {
                path: 'payables',
                loadChildren: () =>
                  import('@features/finance/treasury/payables/routing').then(
                    (m) => m.PAYABLES_ROUTES,
                  ),
              },
            ],
          },
        ],
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
