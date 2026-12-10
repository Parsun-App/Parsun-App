import { LanguageService } from '@core/i18n/language.service';
import { provideTranslatedConfirmation } from '@core/i18n/translated-feedback.service';
import { LocalizedCurrencyPipe, LocalizedDatePipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { connectListNavigation } from '@shared/components/list/list-navigation.service';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { PaginatorModule } from 'primeng/paginator';
import { MultiSelectComponent } from '@shared/components/ui/selection/multi-select/multi-select.component';
import { MessageService } from 'primeng/api';

import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '@shared/components/ui/empty-state/empty-state.component';
import { TextBadgeComponent } from '@shared/components/ui/text-badge/text-badge.component';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';
import {
  ListFilterComponent,
  ListAction,
  ListActionButtonsComponent,
  ListContainerComponent,
  viewAction,
  deleteAction,
  auditHistoryAction,
} from '@shared/components/list';
import { PurchaseReturnApplicationService } from '@features/procurement/purchase-returns/services/application/purchase-return-application.service';
import { PurchaseReturnFilters } from '@features/procurement/purchase-returns/services/api/purchase-return-api.service';
import {
  PURCHASE_RETURN_TYPE_LABELS,
  PurchaseReturnList,
  PurchaseReturnType,
} from '@features/procurement/purchase-returns/models';
import { DeleteDialogService } from '@shared/services/delete-dialog.service';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { SubmitButtonComponent } from '@shared/components/ui/submit-button/submit-button.component';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { FilterFieldComponent } from '@shared/components/ui/filter-field/filter-field.component';
import { PaginatorComponent } from '@shared/components/ui/paginator/paginator.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';

@Component({
  selector: 'app-purchase-return-list-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DateInputComponent,
    PaginatorComponent,
    FilterFieldComponent,
    PageHeaderComponent,
    SubmitButtonComponent,
    PanelCardComponent,
    ListFilterComponent,
    TranslateOptionsPipe,
    TranslatePipe,
    LocalizedCurrencyPipe,
    LocalizedDatePipe,
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    PaginatorModule,
    MultiSelectComponent,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    SearchFieldComponent,
    TextBadgeComponent,
    ListContainerComponent,
    ListActionButtonsComponent,
  ],
  templateUrl: './purchase-return-list-page.component.html',
  providers: [provideTranslatedConfirmation()],
})
export class PurchaseReturnListPageComponent implements OnInit {
  private readonly deletion = inject(DeleteDialogService);
  private readonly service = inject(PurchaseReturnApplicationService);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);

  readonly locale = inject(LanguageService).locale;
  readonly returns = this.service.returns;
  readonly loading = this.service.loading;
  readonly totalElements = this.service.totalElements;

  readonly searchTerm = signal('');
  readonly first = signal(0);
  readonly rows = signal(10);
  readonly dateFrom = signal<Date | null>(null);
  readonly dateTo = signal<Date | null>(null);
  readonly returnTypes = signal<string[]>([]);

  readonly returnTypeOptions = Object.values(PurchaseReturnType).map((type) => ({
    label: PURCHASE_RETURN_TYPE_LABELS[type],
    value: type,
  }));

  readonly activeFilterCount = computed(() => {
    let count = 0;
    if (this.dateFrom()) count++;
    if (this.dateTo()) count++;
    if (this.returnTypes().length > 0) count++;
    return count;
  });

  readonly showInitialLoading = computed(() => this.loading() && this.returns().length === 0);
  readonly isEmptyDatabase = computed(
    () =>
      !this.loading() &&
      this.totalElements() === 0 &&
      !this.dateFrom() &&
      !this.dateTo() &&
      this.returnTypes().length === 0 &&
      !this.searchTerm(),
  );
  readonly hasFilteredResults = computed(
    () =>
      !this.loading() &&
      this.totalElements() === 0 &&
      (!!this.dateFrom() ||
        !!this.dateTo() ||
        this.returnTypes().length > 0 ||
        !!this.searchTerm()),
  );

  private readonly listNavigation = connectListNavigation({
    records: () => this.returns(),
    loading: () => this.loading(),
    total: () => this.totalElements(),
    first: () => this.first(),
    rows: () => this.rows(),
    search: (term) => this.onSearch(term),
    paginate: (event) => this.onPageChange(event),
    label: (record) => record.returnNumber,
    description: (record) => record.supplierName,
    refresh: () => this.loadWithFilters(),
    actions: (record) => this.actionsFor(record),
  });

  ngOnInit(): void {
    this.loadWithFilters();
  }

  onSearch(value: string): void {
    this.searchTerm.set(value);
    this.first.set(0);
    this.loadWithFilters();
  }

  onDateFromChange(value: Date | null): void {
    this.dateFrom.set(value);
    this.first.set(0);
  }

  onDateToChange(value: Date | null): void {
    this.dateTo.set(value);
    this.first.set(0);
  }

  onReturnTypesChange(value: string[] | null): void {
    this.returnTypes.set(value ?? []);
    this.first.set(0);
  }

  onPageChange(event: { first: number; rows: number }): void {
    this.first.set(event.first ?? 0);
    this.rows.set(event.rows ?? 10);
    this.loadWithFilters();
  }

  clearFilters(): void {
    this.dateFrom.set(null);
    this.dateTo.set(null);
    this.returnTypes.set([]);
    this.first.set(0);
    this.loadWithFilters();
  }

  onCreate(): void {
    this.router.navigate(['/procurement/purchase-returns/new']);
  }

  onView(purchaseReturn: PurchaseReturnList): void {
    this.router.navigate(['/procurement/purchase-returns', purchaseReturn.id]);
  }

  actionsFor(purchaseReturn: PurchaseReturnList): ListAction[] {
    return [
      viewAction(() => this.onView(purchaseReturn)),
      deleteAction(() => this.onDelete(purchaseReturn)),
      auditHistoryAction({
        entityType: 'PURCHASE',
        entityId: purchaseReturn.id,
        label: purchaseReturn.returnNumber,
      }),
    ];
  }

  onDelete(purchaseReturn: PurchaseReturnList): void {
    this.deletion.open('purchase-returns', purchaseReturn.id, purchaseReturn.returnNumber, () =>
      this.loadWithFilters(),
    );
  }

  getReturnTypeLabel(type: PurchaseReturnType): string {
    return PURCHASE_RETURN_TYPE_LABELS[type] ?? type;
  }

  applyFilters(): void {
    this.first.set(0);
    this.loadWithFilters();
  }

  protected loadWithFilters(): void {
    const filters: PurchaseReturnFilters = {};
    if (this.searchTerm()) filters.search = this.searchTerm();
    const dateFrom = this.dateParam(this.dateFrom());
    const dateTo = this.dateParam(this.dateTo());
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo) filters.dateTo = dateTo;
    if (this.returnTypes().length > 0) filters.returnType = this.returnTypes()[0];
    filters.orderBy = 'createdAt';
    filters.orderDir = 'desc';
    filters.page = Math.floor(this.first() / this.rows());
    filters.size = this.rows();
    this.service.loadAll(filters).subscribe({
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudieron cargar las devoluciones de compra.',
          life: 5000,
        });
      },
    });
  }

  private dateParam(value: Date | null): string | undefined {
    if (!value) return undefined;
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
