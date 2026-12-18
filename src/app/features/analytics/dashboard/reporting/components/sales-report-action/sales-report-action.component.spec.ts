import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SalesReportActionComponent } from '@features/analytics/dashboard/reporting/components/sales-report-action/sales-report-action.component';
import { SalesReportApiService } from '@features/analytics/dashboard/reporting/services/api/sales-report-api.service';
import { PdfBlobViewerService } from '@shared/services/pdf-blob-viewer.service';
import { ReportActionService } from '@shared/services/report-action.service';
import { SalesReportFilters } from '@features/analytics/dashboard/reporting/models/interfaces/sales-report-filters.interface';

describe('SalesReportActionComponent', () => {
  const filters: SalesReportFilters = { mode: 'SIMPLE', groupBy: 'CUSTOMER' };
  const api = { downloadPdf: vi.fn(), downloadExcel: vi.fn() };
  const reports = { close: vi.fn() };
  const messages = { add: vi.fn() };
  const viewer = {
    showLoading: vi.fn(),
    open: vi.fn(),
    close: vi.fn(),
    loading: signal(false),
  };
  let component: SalesReportActionComponent;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [SalesReportActionComponent],
      providers: [
        { provide: SalesReportApiService, useValue: api },
        { provide: ReportActionService, useValue: reports },
        { provide: MessageService, useValue: messages },
        { provide: PdfBlobViewerService, useValue: viewer },
      ],
    });
    TestBed.overrideComponent(SalesReportActionComponent, {
      set: { template: '' },
    });
    component = TestBed.createComponent(SalesReportActionComponent).componentInstance;
  });

  it('opens the PDF viewer on success', () => {
    const blob = new Blob(['pdf'], { type: 'application/pdf' });
    api.downloadPdf.mockReturnValue(of(blob));

    component.generatePdf(filters);

    expect(viewer.showLoading).toHaveBeenCalledWith('Reporte de ventas por cliente');
    expect(viewer.open).toHaveBeenCalledWith(blob, 'Reporte de ventas por cliente');
  });

  it('shows a permission message and closes the viewer on 403', () => {
    api.downloadPdf.mockReturnValue(throwError(() => ({ status: 403 })));

    component.generatePdf(filters);

    expect(viewer.close).toHaveBeenCalled();
    expect(messages.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        detail: 'No tienes permiso para generar el reporte de ventas por cliente.',
      }),
    );
  });

  it('shows a generic message when the Excel export fails', () => {
    api.downloadExcel.mockReturnValue(throwError(() => ({ status: 500 })));

    component.generateExcel(filters);

    expect(messages.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        detail: 'No se pudo generar el reporte de ventas por cliente. Intente nuevamente.',
      }),
    );
  });
});
