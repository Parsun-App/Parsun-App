import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CashClosingReportActionComponent } from '@features/finance/treasury/reporting/components/cash-closing-report-action/cash-closing-report-action.component';
import { CashClosingReportApiService } from '@features/finance/treasury/reporting/services/api/cash-closing-report-api.service';
import { CashClosingReportFilters } from '@features/finance/treasury/reporting/models/interfaces';
import { PdfBlobViewerService } from '@shared/services/pdf-blob-viewer.service';
import { ReportActionService } from '@shared/services/report-action.service';
import { FileDownloadHelper } from '@shared/utils/file-download.helper';

describe('CashClosingReportActionComponent', () => {
  const filters: CashClosingReportFilters = { date: '2026-12-19', reportType: 'detail' };
  const api = { getPdf: vi.fn(), getExcel: vi.fn() };
  const reports = { close: vi.fn() };
  const messages = { add: vi.fn() };
  const viewer = {
    showLoading: vi.fn(),
    open: vi.fn(),
    close: vi.fn(),
    loading: signal(false),
  };
  let component: CashClosingReportActionComponent;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [CashClosingReportActionComponent],
      providers: [
        { provide: CashClosingReportApiService, useValue: api },
        { provide: ReportActionService, useValue: reports },
        { provide: MessageService, useValue: messages },
        { provide: PdfBlobViewerService, useValue: viewer },
      ],
    });
    TestBed.overrideComponent(CashClosingReportActionComponent, {
      set: { template: '' },
    });
    component = TestBed.createComponent(CashClosingReportActionComponent).componentInstance;
  });

  it('opens the PDF viewer with the generated cash closing', () => {
    const blob = new Blob(['pdf'], { type: 'application/pdf' });
    api.getPdf.mockReturnValue(of(blob));

    component.generatePdf(filters);

    expect(viewer.showLoading).toHaveBeenCalledWith('Cierre de caja');
    expect(viewer.open).toHaveBeenCalledWith(blob, 'Cierre de caja');
  });

  it('downloads the Excel file on success', () => {
    const blob = new Blob(['xlsx'], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    api.getExcel.mockReturnValue(of(blob));
    const download = vi
      .spyOn(FileDownloadHelper, 'downloadFromBlob')
      .mockImplementation(() => undefined);

    component.generateExcel({ ...filters, reportType: 'summary' });

    expect(download).toHaveBeenCalledWith(blob, 'cierre-de-caja.xlsx');
  });

  it('explains a forbidden request', () => {
    api.getPdf.mockReturnValue(throwError(() => ({ status: 403 })));

    component.generatePdf(filters);

    expect(viewer.close).toHaveBeenCalled();
    expect(messages.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        detail: 'No tienes permiso para generar el cierre de caja.',
      }),
    );
  });

  it('closes the report action', () => {
    component.close();
    expect(reports.close).toHaveBeenCalled();
  });
});
