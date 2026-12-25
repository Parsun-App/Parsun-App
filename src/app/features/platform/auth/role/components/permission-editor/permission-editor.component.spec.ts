import { LanguageService } from '@core/i18n/language.service';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissionEditorComponent } from '@features/platform/auth/role/components/permission-editor/permission-editor.component';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { AppPermission } from '@features/platform/auth/permissions/app-permission';

describe('Permission editor', () => {
  let fixture: ComponentFixture<PermissionEditorComponent>;
  let component: PermissionEditorComponent;
  const authorization = { can: vi.fn() };
  let emitted: AppPermission[][];

  beforeEach(() => {
    authorization.can.mockReturnValue(true);
    TestBed.configureTestingModule({
      imports: [PermissionEditorComponent],
      providers: [{ provide: AuthorizationService, useValue: authorization }],
    });
    fixture = TestBed.createComponent(PermissionEditorComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('permissions', []);
    emitted = [];
    component.permissionsChange.subscribe((value) => {
      emitted.push(value);
      fixture.componentRef.setInput('permissions', value);
    });
  });

  function expandAll(): void {
    component.expanded.set(
      Object.fromEntries(component.modules.map((module) => [module.moduleKey, true])),
    );
  }

  it('renders the literal menu use cases with their translations', () => {
    expandAll();
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Ventas');
    expect(text).toContain('Pedidos');
    expect(text).toContain('Ver pedidos');
    expect(text).toContain('Ver detalle de pedido');
    expect(text).toContain('Convertir a factura');
    expect(text).toContain('Cancelar pedido');
  });

  it('translates labels without changing permission codes', () => {
    expandAll();
    fixture.detectChanges();
    TestBed.inject(LanguageService).setLanguage('en');
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Sales');
    expect(text).toContain('Orders');
    expect(text).toContain('View orders');
    expect(component.allPermissions()).toContain('SALES_ORDERS_VIEW_LIST');
    TestBed.inject(LanguageService).setLanguage('es');
  });

  it('groups billing documents into Sales and keeps Treasury under Finance', () => {
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Ventas');
    expect(text).toContain('Tesorería');
    expect(component.allPermissions()).toContain('SALES_INVOICES_INVOICES_VIEW_LIST');
    expect(component.allPermissions()).toContain('FINANCE_TREASURY_RECEIVABLES_VIEW_LIST');
  });

  it('keeps only the valid dashboard permission and matches the backend payment actions', () => {
    fixture.detectChanges();
    const analytics = component
      .filteredCatalog()
      .find((area) => area.areaKey === 'navigation.labels.analytics');
    const dashboard = analytics?.sections
      .flatMap((section) => section.modules)
      .find((module) => module.moduleKey === 'navigation.labels.dashboard');

    expect(dashboard?.permissions.map((permission) => permission.code)).toEqual(['DASHBOARD_VIEW']);

    const receivables = component.modules.find(
      (module) => module.moduleKey === 'navigation.labels.accountsReceivable',
    );
    expect(receivables?.permissions.map((permission) => permission.code)).toEqual(
      expect.arrayContaining([
        'FINANCE_TREASURY_RECEIVABLES_PAY_DIRECT',
        'FINANCE_TREASURY_RECEIVABLES_PAY_WITH_VALIDATION',
      ]),
    );
  });

  it('lists credit notes, debit notes and returns as independent sales modules', () => {
    const invoices = component.modules.find(
      (module) => module.moduleKey === 'platform.auth.domains.sales_invoices_invoices',
    );
    expect(invoices?.permissions.map((permission) => permission.code)).toEqual(
      expect.arrayContaining([
        'SALES_INVOICES_INVOICES_REPORT_SALES',
        'SALES_INVOICES_INVOICES_REPORT_TOP_PRODUCTS',
      ]),
    );
    expect(invoices?.permissions.map((permission) => permission.code)).not.toContain(
      'SALES_INVOICES_RETURNS_VIEW_LIST',
    );
    const salesModules = component.areas
      .find((area) => area.areaKey === 'navigation.labels.sales')
      ?.sections.flatMap((section) => section.modules.map((module) => module.moduleKey));
    expect(salesModules).toEqual([
      'navigation.labels.quotes',
      'navigation.labels.orders',
      'platform.auth.domains.sales_invoices_invoices',
      'platform.auth.domains.sales_invoices_debit_notes',
      'platform.auth.domains.sales_invoices_credit_notes',
      'platform.auth.domains.sales_invoices_returns',
    ]);
  });

  it('exposes purchase return permissions under purchases', () => {
    const purchasesArea = component.areas.find(
      (area) => area.areaKey === 'navigation.labels.purchases',
    );
    const returns = purchasesArea?.sections
      .flatMap((section) => section.modules)
      .find((module) => module.moduleKey === 'platform.auth.domains.purchases_returns');

    expect(returns?.permissions.map((permission) => permission.code)).toEqual([
      'PURCHASES_RETURNS_VIEW_LIST',
      'PURCHASES_RETURNS_CREATE',
      'PURCHASES_RETURNS_VIEW_DETAIL',
      'PURCHASES_RETURNS_DELETE',
      'PURCHASES_RETURNS_REPORT_PDF',
      'PURCHASES_RETURNS_DOWNLOAD_PDF',
    ]);
  });

  it('exposes view detail and separate report permissions for notes and returns', () => {
    const codes = component.allPermissions() as readonly string[];
    expect(codes).toContain('SALES_INVOICES_CREDIT_NOTES_VIEW_DETAIL');
    expect(codes).toContain('SALES_INVOICES_DEBIT_NOTES_VIEW_DETAIL');
    expect(codes).toContain('SALES_INVOICES_RETURNS_VIEW_DETAIL');
    expect(codes).toContain('PURCHASES_RETURNS_VIEW_DETAIL');
    expect(codes).toContain('SALES_INVOICES_RETURNS_DOWNLOAD_PDF');
    expect(codes).toContain('SALES_INVOICES_RETURNS_REPORT_PDF');
    expect(codes).toContain('PURCHASES_RETURNS_DOWNLOAD_PDF');
    expect(codes).toContain('PURCHASES_RETURNS_REPORT_PDF');
  });

  it('moves the commercial catalog report permission from products to warehouses', () => {
    const products = component.modules.find(
      (module) => module.moduleKey === 'navigation.labels.products',
    );
    const warehouses = component.modules.find(
      (module) => module.moduleKey === 'navigation.labels.warehouses',
    );
    expect(products?.permissions.map((permission) => permission.code)).not.toContain(
      'CATALOG_PRODUCTS_COMMERCIAL_CATALOG_PDF',
    );
    expect(warehouses?.permissions.map((permission) => permission.code)).toEqual([
      'INVENTORY_WAREHOUSES_VIEW_LIST',
      'INVENTORY_WAREHOUSES_VIEW_DETAIL',
      'INVENTORY_WAREHOUSES_CREATE',
      'INVENTORY_WAREHOUSES_EDIT',
      'INVENTORY_WAREHOUSES_VIEW_STOCK',
      'INVENTORY_WAREHOUSES_MOVEMENT_HISTORY',
      'INVENTORY_WAREHOUSES_RECORD_ENTRY',
      'INVENTORY_WAREHOUSES_RECORD_EXIT',
      'INVENTORY_WAREHOUSES_RECORD_ADJUSTMENT',
      'INVENTORY_WAREHOUSES_RECORD_TRANSFER',
      'INVENTORY_WAREHOUSES_DELETE',
      'INVENTORY_WAREHOUSES_REPORT_STOCK',
      'INVENTORY_WAREHOUSES_REPORT_MOVEMENTS',
      'CATALOG_PRODUCTS_COMMERCIAL_CATALOG_PDF',
    ]);
  });

  it('keeps catalog product and warehouse permissions in their own areas', () => {
    fixture.detectChanges();
    const catalog = component.areas.find((area) => area.areaKey === 'navigation.labels.catalog');
    const catalogModules = catalog?.sections.flatMap((section) =>
      section.modules.map((module) => module.moduleKey),
    );
    expect(catalogModules).toEqual(
      expect.arrayContaining([
        'navigation.labels.products',
        'navigation.labels.categories',
        'navigation.labels.priceTypes',
      ]),
    );
    const inventory = component.areas.find(
      (area) => area.areaKey === 'navigation.labels.inventory',
    );
    const inventoryModules = inventory?.sections.flatMap((section) =>
      section.modules.map((module) => module.moduleKey),
    );
    expect(inventoryModules).toEqual(['navigation.labels.warehouses']);
  });

  it('includes Company under Platform', () => {
    expandAll();
    fixture.detectChanges();
    expect(component.allPermissions()).toContain('COMPANY_VIEW');
    expect(component.allPermissions()).toContain('COMPANY_EDIT');
    expect(fixture.nativeElement.textContent).toContain('Empresa');
    expect(fixture.nativeElement.textContent).toContain('Editar compañía');
  });

  it('filters by area and module', () => {
    component.parentFilter.set(['navigation.labels.sales']);
    expect(
      component
        .filteredCatalog()
        .flatMap((area) => area.sections.flatMap((section) => section.modules))
        .map((module) => module.moduleKey),
    ).toContain('platform.auth.domains.sales_invoices_invoices');
    component.childFilter.set(['navigation.labels.orders']);
    expect(
      component
        .filteredCatalog()
        .flatMap((area) => area.sections.flatMap((section) => section.modules))
        .map((module) => module.moduleKey),
    ).toEqual(['navigation.labels.orders']);
  });

  it('adds the module root when selecting an action', () => {
    component.toggle('SALES_ORDERS_CONFIRM');
    expect(emitted.at(-1)).toEqual(['SALES_ORDERS_VIEW_LIST', 'SALES_ORDERS_CONFIRM']);
    component.toggle('SALES_ORDERS_CONFIRM');
    expect(emitted.at(-1)).toEqual(['SALES_ORDERS_VIEW_LIST']);
  });

  it('clears the module when the root permission is removed', () => {
    fixture.componentRef.setInput('permissions', [
      'SALES_ORDERS_VIEW_LIST',
      'SALES_ORDERS_VIEW_DETAIL',
      'SALES_ORDERS_EDIT',
    ]);
    component.toggle('SALES_ORDERS_VIEW_LIST');
    expect(emitted.at(-1)).toEqual([]);
  });

  it('keeps detail optional when another module permission exists', () => {
    fixture.componentRef.setInput('permissions', [
      'SALES_ORDERS_VIEW_LIST',
      'SALES_ORDERS_VIEW_DETAIL',
      'SALES_ORDERS_EDIT',
    ]);
    component.toggle('SALES_ORDERS_VIEW_DETAIL');
    expect(emitted.at(-1)).toEqual(['SALES_ORDERS_VIEW_LIST', 'SALES_ORDERS_EDIT']);
  });

  it('applies module presets', () => {
    component.setPreset(
      {
        moduleKey: 'navigation.labels.orders',
        permissions: [
          { code: 'SALES_ORDERS_VIEW_LIST', labelKey: 'sales.orders.permissions.viewList' },
          { code: 'SALES_ORDERS_EDIT', labelKey: 'sales.orders.permissions.edit' },
          { code: 'SALES_ORDERS_CREATE', labelKey: 'sales.orders.permissions.create' },
        ],
      },
      'read',
    );
    expect(emitted.at(-1)).toEqual(['SALES_ORDERS_VIEW_LIST']);
    component.setPreset(
      {
        moduleKey: 'navigation.labels.orders',
        permissions: [
          { code: 'SALES_ORDERS_VIEW_LIST', labelKey: 'sales.orders.permissions.viewList' },
          { code: 'SALES_ORDERS_EDIT', labelKey: 'sales.orders.permissions.edit' },
          { code: 'SALES_ORDERS_CREATE', labelKey: 'sales.orders.permissions.create' },
        ],
      },
      'all',
    );
    expect(emitted.at(-1)).toEqual([
      'SALES_ORDERS_VIEW_LIST',
      'SALES_ORDERS_EDIT',
      'SALES_ORDERS_CREATE',
    ]);
  });

  it('applies global presets to every catalog permission', () => {
    component.applyAll('all');
    expect(emitted.at(-1)).toHaveLength(component.totalPermissions());
    component.applyAll('read');
    expect(emitted.at(-1)).toContain('SALES_ORDERS_VIEW_LIST');
    expect(emitted.at(-1)).not.toContain('SALES_ORDERS_EDIT');
    component.applyAll('none');
    expect(emitted.at(-1)).toEqual([]);
  });

  it('does not mutate when protected or disabled', () => {
    fixture.componentRef.setInput('protected', true);
    component.toggle('SALES_ORDERS_EDIT');
    component.applyAll('all');
    expect(emitted).toHaveLength(0);
    fixture.componentRef.setInput('protected', false);
    fixture.componentRef.setInput('disabled', true);
    component.toggle('SALES_ORDERS_EDIT');
    component.applyAll('all');
    expect(emitted).toHaveLength(0);
  });

  it('respects the actor delegation ceiling', () => {
    authorization.can.mockImplementation(
      (code: AppPermission) => code === 'SALES_ORDERS_VIEW_LIST',
    );
    component.toggle('SALES_ORDERS_EDIT');
    expect(emitted).toHaveLength(0);
    component.toggle('SALES_ORDERS_VIEW_LIST');
    expect(emitted.at(-1)).toEqual(['SALES_ORDERS_VIEW_LIST']);
  });

  it('does not grant child permissions when the actor cannot grant the root', () => {
    authorization.can.mockImplementation((code: AppPermission) => code === 'SALES_ORDERS_EDIT');
    component.toggle('SALES_ORDERS_EDIT');
    expect(emitted).toHaveLength(0);
    component.setPreset(
      {
        moduleKey: 'navigation.labels.orders',
        permissions: [
          { code: 'SALES_ORDERS_VIEW_LIST', labelKey: 'viewList' },
          { code: 'SALES_ORDERS_EDIT', labelKey: 'edit' },
        ],
      },
      'all',
    );
    expect(emitted).toHaveLength(0);
  });
});
