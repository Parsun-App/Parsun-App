import { ViewportService } from '@core/layouts/services/viewport.service';
import { LanguageService } from '@core/i18n/language.service';
import { provideTranslatedConfirmation } from '@core/i18n/translated-feedback.service';
import { LocalizedCurrencyPipe } from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { connectListNavigation } from '@shared/components/list/list-navigation.service';
import {
  Component,
  inject,
  OnInit,
  signal,
  computed,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { PaginatorModule } from 'primeng/paginator';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { PopoverModule } from 'primeng/popover';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmationService, MessageService } from 'primeng/api';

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
  cancelAction,
  auditHistoryAction,
} from '@shared/components/list';
import { ReturnApplicationService } from '@features/sales/invoices/returns/services/application/return-application.service';
import { ReturnFilters } from '@features/sales/invoices/returns/services/api/return-api.service';
import { ReturnList } from '@features/sales/invoices/returns/models/interfaces/return.interface';
import { CancelDocumentDialogComponent } from '@shared/components/ui/cancel-document-dialog/cancel-document-dialog.component';
import { ReturnPermission } from '@features/sales/invoices/permissions';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { SubmitButtonComponent } from '@shared/components/ui/submit-button/submit-button.component';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { FilterFieldComponent } from '@shared/components/ui/filter-field/filter-field.component';
import { PaginatorComponent } from '@shared/components/ui/paginator/paginator.component';
import { DateInputComponent } from '@shared/components/ui/selection/date-input/date-input.component';
@Component({
  selector: 'app-return-list-page',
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
    TranslatePipe,
    LocalizedCurrencyPipe,
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    PaginatorModule,
    IconFieldModule,
    InputIconModule,
    ConfirmDialogModule,
    PopoverModule,
    TooltipModule,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    SearchFieldComponent,
    TextBadgeComponent,
    ListContainerComponent,
    ListActionButtonsComponent,
    CancelDocumentDialogComponent,
  ],
  templateUrl: './return-list-page.component.html',
  providers: [provideTranslatedConfirmation()],
})
export class ReturnListPageComponent implements OnInit {
  protected readonly viewport = inject(ViewportService);
  readonly locale = inject(LanguageService).locale;
  readonly ReturnPermission = ReturnPermission;

  private service = inject(ReturnApplicationService);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  returns = this.service.returns;
  loading = this.service.loading;
  totalElements = this.service.totalElements;

  searchTerm = signal('');
  first = signal(0);
  rows = signal(10);
  dateFrom = signal<Date | null>(null);
  dateTo = signal<Date | null>(null);
  readonly cancelTarget = signal<ReturnList | null>(null);
  readonly cancelVisible = signal(false);

  activeFilterCount = computed(() => {
    let count = 0;
    if (this.dateFrom()) count++;
    if (this.dateTo()) count++;
    return count;
  });

  showInitialLoading = computed(() => this.loading() && this.returns().length === 0);
  isEmptyDatabase = computed(
    () =>
      !this.loading() &&
      this.totalElements() === 0 &&
      !this.dateFrom() &&
      !this.dateTo() &&
      !this.searchTerm(),
  );
  hasFilteredResults = computed(
    () =>
      !this.loading() &&
      this.totalElements() === 0 &&
      (this.dateFrom() || this.dateTo() || !!this.searchTerm()),
  );

  private readonly navigationRecords = computed(() => {
    const term = this.searchTerm().trim().toLocaleLowerCase();
    return this.returns().filter((record) =>
      `${record.returnNumber} ${record.customerName ?? ''}`.toLocaleLowerCase().includes(term),
    );
  });

  private readonly listNavigation = connectListNavigation({
    records: () => this.navigationRecords(),
    loading: () => this.loading(),
    total: () => this.totalElements(),
    first: () => this.first(),
    rows: () => this.rows(),
    search: (term) => this.onSearch(term),
    paginate: (event) => this.onPageChange(event),
    label: (record) => record.returnNumber,
    description: (record) => record.customerName,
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

  onPageChange(event: { first: number; rows: number }): void {
    this.first.set(event.first ?? 0);
    this.rows.set(event.rows ?? 10);
    this.loadWithFilters();
  }

  clearFilters(): void {
    this.dateFrom.set(null);
    this.dateTo.set(null);
    this.first.set(0);
    this.loadWithFilters();
  }

  onCreate(): void {
    this.router.navigate(['/sales/returns/new']);
  }

  onDetail(ret: ReturnList): void {
    this.router.navigate(['/sales/returns', ret.id]);
  }

  actionsFor(ret: ReturnList): ListAction[] {
    const actions: ListAction[] = [viewAction(() => this.onDetail(ret))];
    if (ret.status !== 'CANCELLED') {
      actions.push(cancelAction('Cancelar devolución', () => this.openCancel(ret)));
    }
    actions.push(
      auditHistoryAction({
        entityType: 'RETURN',
        entityId: ret.id,
        label: ret.returnNumber,
      }),
    );
    return actions;
  }

  openCancel(ret: ReturnList): void {
    this.cancelTarget.set(ret);
    this.cancelVisible.set(true);
  }

  closeCancel(): void {
    this.cancelVisible.set(false);
    this.cancelTarget.set(null);
  }

  onCancelConfirmed(event: { reason: string; confirmationPassword: string }): void {
    const target = this.cancelTarget();
    if (!target) return;
    this.service.cancelReturn(target.id, event).subscribe({
      next: () => {
        this.closeCancel();
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: 'Devolución cancelada exitosamente',
          life: 3000,
        });
        this.loadWithFilters();
      },
      error: (err: { error?: { message?: string } }) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'No se pudo cancelar la devolución.',
          life: 5000,
        });
      },
    });
  }

  cancelMessage(ret: ReturnList): string {
    return `¿Estás seguro de que deseas cancelar la devolución "${ret.returnNumber}"? Se revertirán el stock y los totales de la factura.`;
  }

  getReturnTypeLabel(type: string): string {
    return type === 'AUTOMATIC' ? 'Automática' : 'Manual';
  }

  applyFilters(): void {
    this.first.set(0);
    this.loadWithFilters();
  }

  protected loadWithFilters(): void {
    const filters: ReturnFilters = {};
    if (this.searchTerm()) filters.search = this.searchTerm();
    const dateFrom = this.dateParam(this.dateFrom());
    const dateTo = this.dateParam(this.dateTo());
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo) filters.dateTo = dateTo;
    filters.orderBy = 'createdAt';
    filters.orderDir = 'desc';
    filters.page = Math.floor(this.first() / this.rows());
    filters.size = this.rows();
    this.service.loadReturns(filters).subscribe();
  }

  private dateParam(value: Date | null): string | undefined {
    if (!value) return undefined;
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
