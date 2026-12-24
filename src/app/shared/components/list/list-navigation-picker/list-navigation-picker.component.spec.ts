import { TestBed } from '@angular/core/testing';
import { ChangeDetectorRef, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import { ListNavigationPickerComponent } from '@shared/components/list/list-navigation-picker/list-navigation-picker.component';
import {
  ListNavigationService,
  ListNavigationSession,
  NavigationRecord,
} from '@shared/components/list/list-navigation.service';

describe('ListNavigationPickerComponent acceptance', () => {
  const record: NavigationRecord = {
    label: 'Order 1',
    description: 'Customer',
    action: () => undefined,
  };
  const records = signal([record]);
  const loading = signal(false);
  const search = vi.fn();
  const paginate = vi.fn();
  const select = vi.fn().mockResolvedValue(undefined);
  const session = signal<ListNavigationSession | null>(null);
  let component: ListNavigationPickerComponent;

  beforeEach(() => {
    TestBed.resetTestingModule();
    vi.clearAllMocks();
    records.set([record]);
    loading.set(false);
    session.set({
      owner: {},
      title: 'Editar',
      module: BusinessModule.SALES_QUOTES,
      route: new ActivatedRoute(),
      records,
      loading,
      total: () => 20,
      first: () => 0,
      rows: () => 10,
      search,
      paginate,
    });
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ListNavigationService,
          useValue: { session, available: () => !loading(), select, dismiss: vi.fn() },
        },
        {
          provide: ChangeDetectorRef,
          useValue: { detectChanges: vi.fn() },
        },
      ],
    });
    component = TestBed.runInInjectionContext(() => new ListNavigationPickerComponent());
  });

  it('renders badge columns with the badges provided by the lookup item', () => {
    const withBadges: NavigationRecord = {
      ...record,
      cells: { status: 'navigation.options.pendingPayment' },
      badges: { status: { variant: 'info' } },
    };

    expect(component.badgeVariant(withBadges, 'status')).toBe('info');
    expect(component.badgeVariant(record, 'status')).toBe('label');
    expect(component.isBadgeColumn(withBadges, { key: 'status', label: 'Status' })).toBe(true);
    expect(component.isBadgeColumn(record, { key: 'status', label: 'Status', badge: true })).toBe(
      true,
    );
    expect(component.isBadgeColumn(record, { key: 'number', label: 'Number' })).toBe(false);
  });

  it('selects a result without executing the action until Accept', async () => {
    component.selectRecord(record);
    expect(component.isSelected(record)).toBe(true);
    expect(select).not.toHaveBeenCalled();
    await component.acceptSelection();
    expect(select).toHaveBeenCalledOnce();
    expect(select).toHaveBeenCalledWith(record);
  });

  it('searches and changes page without executing and clears selection', () => {
    component.selectRecord(record);
    component.onSearch('Other');
    expect(component.selectedRecord()).toBeNull();
    expect(search).toHaveBeenCalledWith('Other');
    component.selectRecord(record);
    component.changePage({ first: 10, rows: 10 });
    expect(component.selectedRecord()).toBeNull();
    expect(paginate).toHaveBeenCalledWith({ first: 10, rows: 10 });
    expect(select).not.toHaveBeenCalled();
  });

  it('clears selection when a filter changes', () => {
    const change = vi.fn();
    component.selectRecord(record);
    component.changeFilter(change, 'CONFIRMED');
    expect(component.selectedRecord()).toBeNull();
    expect(change).toHaveBeenCalledWith('CONFIRMED');
    expect(select).not.toHaveBeenCalled();
  });

  it('rejects a selection from an obsolete result set or session', async () => {
    component.selectRecord(record);
    records.set([]);
    await component.acceptSelection();
    expect(component.selectedRecord()).toBeNull();
    records.set([record]);
    component.selectRecord(record);
    session.set({ ...session()!, owner: {} });
    await component.acceptSelection();
    expect(select).not.toHaveBeenCalled();
  });

  it('expands and collapses detail lines without changing the selection', () => {
    const expandable: NavigationRecord = {
      ...record,
      id: 'order-1',
      details: [
        { product: 'PRD-1 — Café', quantity: 2, unitPrice: 6, subtotal: 12 },
        { product: 'PRD-2 — Té', quantity: 1, unitPrice: 3, subtotal: 3 },
      ],
    };
    records.set([expandable]);

    component.toggleDetails(expandable);
    expect(component.isExpanded(expandable)).toBe(true);
    expect(component.isSelected(expandable)).toBe(false);

    component.toggleDetails(expandable);
    expect(component.isExpanded(expandable)).toBe(false);
  });

  it('delegates lot mode changes to the line stock control', () => {
    const itemLotChange = vi.fn();
    const lotRecord: NavigationRecord = {
      ...record,
      id: 'product-1',
      data: { sellByLot: true, unitsPerLot: 10 },
      stock: { mode: 'inline', value: 1, max: 30, change: vi.fn() },
      lot: { sellByLot: false, label: 'Caja', change: itemLotChange },
    };
    const lotChange = vi.fn((sellByLot: boolean) => {
      lotRecord.stock!.max = sellByLot ? 3 : 30;
    });
    lotRecord.stock!.lot = { sellByLot: false, label: 'Caja', change: lotChange };
    records.set([lotRecord]);

    component.onLotChange(lotRecord, true);

    expect(itemLotChange).toHaveBeenCalledWith(true);
    expect(lotChange).toHaveBeenCalledWith(true);
    expect(lotRecord.stock?.max).toBe(3);
    expect(lotRecord.stock?.value).toBe(1);
    expect(component.lotModeFor(lotRecord)).toBe(true);
  });

  it('does not select a record when its requested action is unavailable', () => {
    vi.spyOn(TestBed.inject(ListNavigationService), 'available').mockReturnValue(false);

    component.selectRecord(record);

    expect(component.selectedRecord()).toBeNull();
  });
});
