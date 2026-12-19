import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { LanguageService } from '@core/i18n/language.service';
import { CashClosingReportFilters } from '@features/finance/treasury/reporting/models/interfaces';
import { CashClosingReportModalComponent } from '@features/finance/treasury/reporting/components/cash-closing-report-modal/cash-closing-report-modal.component';

describe('CashClosingReportModalComponent', () => {
  function create(): CashClosingReportModalComponent {
    TestBed.configureTestingModule({
      providers: [{ provide: LanguageService, useValue: { locale: () => 'es' } }],
    });
    return TestBed.runInInjectionContext(() => new CashClosingReportModalComponent());
  }

  it('defaults to the current day and detailed report', () => {
    const component = create();
    expect(component.date()).toBeInstanceOf(Date);
    expect(component.reportType()).toBe('detail');
  });

  it('emits the selected day and report type for PDF and Excel', () => {
    const component = create();
    const pdf = vi.fn();
    const excel = vi.fn();
    component.onGeneratePdf.subscribe(pdf);
    component.onGenerateExcel.subscribe(excel);
    component.date.set(new Date(2026, 11, 19));
    component.reportType.set('summary');
    const expected: CashClosingReportFilters = { date: '2026-12-19', reportType: 'summary' };

    component.generatePdf();
    component.generateExcel();

    expect(pdf).toHaveBeenCalledWith(expected);
    expect(excel).toHaveBeenCalledWith(expected);
  });
});
