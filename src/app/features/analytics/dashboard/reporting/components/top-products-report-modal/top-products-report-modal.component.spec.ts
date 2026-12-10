import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { of } from 'rxjs';
import { LanguageService } from '@core/i18n/language.service';
import { CategoryApplicationService } from '@features/catalog/categories/services/application/category-application.service';
import { TopProductsReportModalComponent } from '@features/analytics/dashboard/reporting/components/top-products-report-modal/top-products-report-modal.component';

describe('TopProductsReportModalComponent', () => {
  it('defaults the limit field to 10', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: LanguageService, useValue: { locale: () => 'es' } },
        {
          provide: CategoryApplicationService,
          useValue: { categories: () => [], loadAll: () => of(null) },
        },
      ],
    });

    const component = TestBed.runInInjectionContext(() => new TopProductsReportModalComponent());

    expect(component.limit()).toBe(10);
  });
});
