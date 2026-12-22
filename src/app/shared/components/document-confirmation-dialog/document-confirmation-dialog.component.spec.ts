import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { signal } from '@angular/core';
import { Router } from '@angular/router';
import { EMPTY } from 'rxjs';
import { ColorMode, UserPreferencesService } from '@core/preferences/user-preferences.service';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import { DocumentConfirmationDialogComponent } from '@shared/components/document-confirmation-dialog/document-confirmation-dialog.component';
import { DocumentConfirmationModel } from '@shared/models/document-confirmation';

describe('DocumentConfirmationDialogComponent', () => {
  const colorMode = signal<ColorMode>('minimal');
  beforeEach(() => {
    colorMode.set('minimal');
    TestBed.configureTestingModule({
      providers: [
        {
          provide: UserPreferencesService,
          useValue: {
            colorMode,
            ready: () => true,
            shortcutsEnabled: () => true,
            showShortcutHints: () => false,
          },
        },
      ],
    });
  });
  const model: DocumentConfirmationModel = {
    title: 'Confirm document',
    icon: 'pi-check',
    acceptLabel: 'Accept',
    cancelLabel: 'Cancel',
    summaryFields: [{ label: 'Number', value: 'DOC-1' }],
    inventory: {
      blocking: false,
      rows: [
        {
          productName: 'Product',
          warehouseName: 'Main',
          quantity: 2,
          available: 5,
          availableAfter: 3,
          sufficient: true,
        },
      ],
    },
  };

  afterEach(() =>
    document.querySelectorAll('.p-dialog-mask').forEach((element) => element.remove()),
  );

  it('renders cancel before accept and the responsive inventory review', () => {
    TestBed.configureTestingModule({
      imports: [DocumentConfirmationDialogComponent],
      providers: [provideNoopAnimations()],
    });
    const fixture = TestBed.createComponent(DocumentConfirmationDialogComponent);
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('model', model);
    fixture.detectChanges();

    const buttons = Array.from(
      document.querySelectorAll<HTMLButtonElement>('.p-dialog-footer button'),
    );
    expect(buttons.map((button) => button.textContent?.trim())).toEqual(['Cancel', 'Accept']);
    expect(document.body.textContent).toContain('DOC-1');
    expect(document.body.textContent).toContain('Product');
    expect(document.body.textContent).toContain('3');
  });

  it('renders one warning in the minimum stock cell and one in the available afterwards cell', () => {
    TestBed.configureTestingModule({
      imports: [DocumentConfirmationDialogComponent],
      providers: [provideNoopAnimations()],
    });
    const fixture = TestBed.createComponent(DocumentConfirmationDialogComponent);
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('model', {
      ...model,
      inventory: {
        blocking: true,
        rows: [
          {
            productName: 'Mineral water',
            warehouseName: 'Main warehouse',
            quantity: 5,
            available: 0,
            availableAfter: -5,
            minimumStock: 0,
            sufficient: false,
          },
        ],
      },
    });
    fixture.detectChanges();

    const cells = document.querySelectorAll<HTMLTableCellElement>('.p-dialog tbody tr td');
    expect(cells[4].querySelectorAll('i.pi-exclamation-triangle')).toHaveLength(1);
    expect(cells[5].querySelectorAll('i.pi-exclamation-triangle')).toHaveLength(1);
  });

  it('groups warehouse allocations under a single product row', () => {
    TestBed.configureTestingModule({
      imports: [DocumentConfirmationDialogComponent],
      providers: [provideNoopAnimations()],
    });
    const fixture = TestBed.createComponent(DocumentConfirmationDialogComponent);
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('model', {
      ...model,
      inventory: {
        blocking: false,
        rows: [
          {
            productName: 'Mineral water',
            productCode: 'P-1',
            warehouseName: 'Main warehouse',
            quantity: 2,
            available: 10,
            availableAfter: 8,
            sufficient: true,
          },
          {
            productName: 'Mineral water',
            productCode: 'P-1',
            warehouseName: 'North warehouse',
            quantity: 3,
            available: 6,
            availableAfter: 3,
            sufficient: true,
          },
        ],
      },
    });
    fixture.detectChanges();

    const rows = document.querySelectorAll<HTMLTableRowElement>('.p-dialog tbody tr');
    expect(rows).toHaveLength(2);
    const productCell = rows[0].querySelector<HTMLTableCellElement>('td[rowspan="2"]');
    expect(productCell?.textContent).toContain('Mineral water');
    expect(productCell?.textContent).toContain('P-1');
    expect(rows[0].textContent).toContain('Main warehouse');
    expect(rows[1].textContent).toContain('North warehouse');
    expect(rows[1].querySelectorAll('td')).toHaveLength(5);
  });

  it('highlights every warehouse row of a product group on hover', () => {
    TestBed.configureTestingModule({
      imports: [DocumentConfirmationDialogComponent],
      providers: [provideNoopAnimations()],
    });
    const fixture = TestBed.createComponent(DocumentConfirmationDialogComponent);
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('model', {
      ...model,
      inventory: {
        blocking: false,
        rows: [
          {
            productName: 'Mineral water',
            productCode: 'P-1',
            warehouseName: 'Main warehouse',
            quantity: 2,
            available: 10,
            availableAfter: 8,
            sufficient: true,
          },
          {
            productName: 'Mineral water',
            productCode: 'P-1',
            warehouseName: 'North warehouse',
            quantity: 3,
            available: 6,
            availableAfter: 3,
            sufficient: true,
          },
        ],
      },
    });
    fixture.detectChanges();

    const rows = document.querySelectorAll<HTMLTableRowElement>('.p-dialog tbody tr');
    rows[0].dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(rows[0].classList.contains('doc-group-hovered')).toBe(true);
    expect(rows[1].classList.contains('doc-group-hovered')).toBe(true);

    rows[0].dispatchEvent(new MouseEvent('mouseleave'));
    fixture.detectChanges();
    expect(rows[0].classList.contains('doc-group-hovered')).toBe(false);
    expect(rows[1].classList.contains('doc-group-hovered')).toBe(false);
  });

  it('keeps the available afterwards cell free of warnings when stock stays above the minimum', () => {
    TestBed.configureTestingModule({
      imports: [DocumentConfirmationDialogComponent],
      providers: [provideNoopAnimations()],
    });
    const fixture = TestBed.createComponent(DocumentConfirmationDialogComponent);
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('model', {
      ...model,
      inventory: {
        blocking: false,
        rows: [
          {
            productName: 'Mineral water',
            warehouseName: 'Main warehouse',
            quantity: 2,
            available: 10,
            availableAfter: 8,
            minimumStock: 3,
            sufficient: true,
          },
        ],
      },
    });
    fixture.detectChanges();

    const cells = document.querySelectorAll<HTMLTableCellElement>('.p-dialog tbody tr td');
    expect(cells[4].querySelectorAll('i.pi-exclamation-triangle')).toHaveLength(0);
    expect(cells[5].querySelectorAll('i.pi-exclamation-triangle')).toHaveLength(0);
  });

  it('disables acceptance while submitting', () => {
    TestBed.configureTestingModule({
      imports: [DocumentConfirmationDialogComponent],
      providers: [provideNoopAnimations()],
    });
    const fixture = TestBed.createComponent(DocumentConfirmationDialogComponent);
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('model', model);
    fixture.componentRef.setInput('submitting', true);
    fixture.detectChanges();

    const buttons = document.querySelectorAll<HTMLButtonElement>('.p-dialog-footer button');
    expect(buttons[1].disabled).toBe(true);
  });

  it('keeps notices neutral by default and enables blue only in informative mode', () => {
    TestBed.configureTestingModule({ imports: [DocumentConfirmationDialogComponent] });
    const fixture = TestBed.createComponent(DocumentConfirmationDialogComponent);
    fixture.componentRef.setInput('model', {
      ...model,
      notice: { severity: 'warning', title: 'Review this document' },
    });
    const classes = fixture.componentInstance.noticeClasses().split(' ');
    expect(classes).toContain('bg-surface-50');
    expect(classes).not.toContain('bg-blue-50');
    expect(classes).not.toContain('bg-amber-50');
    expect(classes).toContain('in-[.parsun-informative]:bg-blue-50');
  });

  it('keeps the accept action visible when the page module differs from the action module', () => {
    TestBed.configureTestingModule({
      imports: [DocumentConfirmationDialogComponent],
      providers: [
        provideNoopAnimations(),
        { provide: Router, useValue: { url: '/analytics/dashboard', events: EMPTY } },
        {
          provide: AuthorizationService,
          useValue: {
            can: (module: string, action: string) =>
              action === 'CONFIRM' && module === 'SALES_ORDERS',
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(DocumentConfirmationDialogComponent);
    fixture.componentRef.setInput('visible', true);
    fixture.componentRef.setInput('model', {
      ...model,
      permissionAction: 'CONFIRM',
      permissionModule: BusinessModule.SALES_ORDERS,
    });
    fixture.detectChanges();

    const hosts = Array.from(document.querySelectorAll<HTMLElement>('.p-dialog-footer p-button'));
    expect(hosts).toHaveLength(2);
    expect(hosts[1].style.display).not.toBe('none');
  });

  it('uses a monochrome accept button in minimal mode and restores semantic color in informative mode', () => {
    TestBed.configureTestingModule({ imports: [DocumentConfirmationDialogComponent] });
    const fixture = TestBed.createComponent(DocumentConfirmationDialogComponent);
    fixture.componentRef.setInput('model', { ...model, acceptSeverity: 'success' });
    expect(fixture.componentInstance.acceptSeverity()).toBe('contrast');
    colorMode.set('informative');
    expect(fixture.componentInstance.acceptSeverity()).toBe('success');
  });
});
