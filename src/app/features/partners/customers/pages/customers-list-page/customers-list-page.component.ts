import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { provideTranslatedConfirmation } from '@core/i18n/translated-feedback.service';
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
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CardModule } from 'primeng/card';
import { TooltipModule } from 'primeng/tooltip';
import { PaginatorModule } from 'primeng/paginator';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { PopoverModule } from 'primeng/popover';
import { MultiSelectComponent } from '@shared/components/ui/selection/multi-select/multi-select.component';
import { SelectComponent } from '@shared/components/ui/selection/select/select.component';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService, SortEvent } from 'primeng/api';
import { AuthService } from '@features/platform/auth/services/application/auth-application.service';
import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';

import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '@shared/components/ui/empty-state/empty-state.component';
import {
  ListFilterComponent,
  ListAction,
  ListActionButtonsComponent,
  ListContainerComponent,
  viewAction,
  editAction,
  deleteAction,
  listAction,
  auditHistoryAction,
} from '@shared/components/list';
import { StatusBadgeComponent } from '@shared/components/ui/status-badge/status-badge.component';
import { TextBadgeComponent } from '@shared/components/ui/text-badge/text-badge.component';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';
import { CustomerApplicationService } from '@features/partners/customers/services/application/customer-application.service';
import { CustomerFilters } from '@features/partners/customers/services/api/customer-api.service';
import { CustomerList } from '@features/partners/customers/models/interfaces/customer-list.interface';
import {
  getCustomerTypeLabel,
  CUSTOMER_TYPES,
} from '@features/partners/customers/models/enums/customer-type.enum';
import {
  VENEZUELA_STATE_NAMES,
  getMunicipalitiesForState,
} from '@features/partners/customers/data/venezuela-geo.data';
import { CUSTOMER_ERROR_MESSAGES } from '@features/partners/customers/messages/error-messages';
import { CUSTOMER_SUCCESS_MESSAGES } from '@features/partners/customers/messages/success-messages';
import { ChangePortalPasswordDialogComponent } from '@features/partners/customers/components/change-portal-password-dialog/change-portal-password-dialog.component';
import { DeleteDialogService } from '@shared/services/delete-dialog.service';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { SubmitButtonComponent } from '@shared/components/ui/submit-button/submit-button.component';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { FilterFieldComponent } from '@shared/components/ui/filter-field/filter-field.component';
import { PaginatorComponent } from '@shared/components/ui/paginator/paginator.component';
@Component({
  selector: 'app-customers-list-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PaginatorComponent,
    FilterFieldComponent,
    PageHeaderComponent,
    SubmitButtonComponent,
    PanelCardComponent,
    ListFilterComponent,
    TranslateOptionsPipe,
    TranslatePipe,
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    CardModule,
    TooltipModule,
    PaginatorModule,
    IconFieldModule,
    InputIconModule,
    ConfirmDialogModule,
    PopoverModule,
    MultiSelectComponent,
    SelectComponent,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    SearchFieldComponent,
    ListContainerComponent,
    ListActionButtonsComponent,
    StatusBadgeComponent,
    TextBadgeComponent,
    ChangePortalPasswordDialogComponent,
  ],
  templateUrl: './customers-list-page.component.html',
  providers: [provideTranslatedConfirmation()],
})
export class CustomersListPageComponent implements OnInit {
  private readonly deletion = inject(DeleteDialogService);
  private service = inject(CustomerApplicationService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  customers = this.service.customers;
  loading = this.service.loading;
  totalElements = this.service.totalElements;

  searchTerm = signal('');
  first = signal(0);
  rows = signal(10);
  orderBy = signal('legalName');
  orderDir = signal<'asc' | 'desc'>('asc');

  filterTypes = signal<string[]>([]);
  filterActive = signal<string>('true');
  filterPortalAccess = signal<string>('');
  filterStates = signal<string[]>([]);
  filterMunicipalities = signal<string[]>([]);

  activeFilterCount = computed(() => {
    let count = 0;
    if (this.filterTypes().length > 0) count++;
    if (this.filterActive() !== 'true') count++;
    if (this.filterPortalAccess()) count++;
    if (this.filterStates().length > 0) count++;
    if (this.filterMunicipalities().length > 0) count++;
    return count;
  });

  municipalityOptions = computed(() => {
    const states = this.filterStates();
    const municipalities = new Set(states.flatMap((state) => getMunicipalitiesForState(state)));
    return [...municipalities].map((municipality) => ({
      label: municipality,
      value: municipality,
    }));
  });

  customerTypeOptions = CUSTOMER_TYPES.map((type) => ({
    label: type.label,
    value: type.value,
  }));

  activeOptions = [
    { label: 'Activos', value: 'true' },
    { label: 'Inactivos', value: 'false' },
  ];

  portalAccessOptions = [
    { label: 'navigation.options.all', value: '' },
    { label: 'navigation.options.portalEnabled', value: 'true' },
    { label: 'navigation.options.portalDisabled', value: 'false' },
  ];

  stateOptions = VENEZUELA_STATE_NAMES.map((state) => ({ label: state, value: state }));

  showInitialLoading = computed(() => this.loading() && (this.customers()?.length ?? 0) === 0);
  isEmptyDatabase = computed(
    () =>
      !this.loading() &&
      this.totalElements() === 0 &&
      this.activeFilterCount() === 0 &&
      !this.searchTerm(),
  );
  hasFilteredResults = computed(
    () =>
      !this.loading() &&
      this.totalElements() === 0 &&
      (this.activeFilterCount() > 0 || !!this.searchTerm()),
  );

  passwordCustomer = signal<CustomerList | null>(null);
  showPasswordDialog = signal(false);

  private readonly listNavigation = connectListNavigation({
    records: () => this.customers(),
    loading: () => this.loading(),
    total: () => this.totalElements(),
    first: () => this.first(),
    rows: () => this.rows(),
    search: (term) => {
      this.filterActive.set('');
      this.filterPortalAccess.set('');
      this.filterTypes.set([]);
      this.filterStates.set([]);
      this.filterMunicipalities.set([]);
      this.onSearch(term);
    },
    paginate: (event) => this.onPageChange(event),
    label: (record) => record.legalName,
    description: (record) => `${record.alias} · ${record.rif}`,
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

  onPageChange(event: { first: number; rows: number }): void {
    this.first.set(event.first ?? 0);
    this.rows.set(event.rows ?? 10);
    this.loadWithFilters();
  }

  onSort(event: SortEvent): void {
    const newField = event.field ?? 'legalName';
    const newDir = event.order === 1 ? 'asc' : 'desc';
    if (newField === this.orderBy() && newDir === this.orderDir()) return;
    this.orderBy.set(newField);
    this.orderDir.set(newDir);
    this.first.set(0);
    this.loadWithFilters();
  }

  applyFilters(): void {
    this.first.set(0);
    this.loadWithFilters();
  }

  onTypeFilterChange(value: string[] | null): void {
    const normalized = value ?? [];
    if (normalized.join(',') === this.filterTypes().join(',')) return;
    this.filterTypes.set(normalized);
  }

  onPortalAccessFilterChange(value: string | null): void {
    this.filterPortalAccess.set(value ?? '');
  }

  onActiveFilterChange(value: string | null): void {
    const normalized = value ?? '';
    if (normalized === this.filterActive()) return;
    this.filterActive.set(normalized);
  }

  onStateFilterChange(value: string[] | null): void {
    const normalized = value ?? [];
    if (normalized.join(',') === this.filterStates().join(',')) return;
    this.filterStates.set(normalized);
    this.filterMunicipalities.set([]);
  }

  onMunicipalityFilterChange(value: string[] | null): void {
    const normalized = value ?? [];
    if (normalized.join(',') === this.filterMunicipalities().join(',')) return;
    this.filterMunicipalities.set(normalized);
  }

  clearFilters(): void {
    this.filterTypes.set([]);
    this.filterActive.set('true');
    this.filterPortalAccess.set('');
    this.filterStates.set([]);
    this.filterMunicipalities.set([]);
    this.first.set(0);
    this.loadWithFilters();
  }

  private loadWithFilters(): void {
    const filters: CustomerFilters = {
      page: Math.floor(this.first() / this.rows()),
      size: this.rows(),
      orderBy: this.orderBy(),
      orderDir: this.orderDir(),
    };
    if (this.searchTerm()) filters.search = this.searchTerm();
    if (this.filterTypes().length > 0) filters.types = this.filterTypes();
    if (this.filterActive()) filters.active = this.filterActive() === 'true';
    if (this.filterPortalAccess()) filters.portalAccess = this.filterPortalAccess() === 'true';
    if (this.filterStates().length > 0) filters.states = this.filterStates();
    if (this.filterMunicipalities().length > 0)
      filters.municipalities = this.filterMunicipalities();
    this.service.loadAll(filters).subscribe();
  }

  onCreate(): void {
    this.router.navigate(['/partners/customers', 'new']);
  }

  onView(customer: CustomerList): void {
    this.router.navigate(['/partners/customers', customer.id]);
  }

  onEdit(customer: CustomerList): void {
    this.router.navigate(['/partners/customers', customer.id, 'edit']);
  }

  onViewBalance(customer: CustomerList): void {
    if (!this.authService.hasModulePermission(BusinessModule.CONTACTS_CUSTOMERS)) return;
    this.router.navigate(['/partners/customers', customer.id, 'balance']);
  }

  actionsFor(customer: CustomerList): ListAction[] {
    const actions: ListAction[] = [
      viewAction(() => this.onView(customer)),
      editAction(() => this.onEdit(customer)),
    ];

    actions.push(
      listAction('Cambiar contraseña', 'UPDATE', 'key', () => this.openPasswordDialog(customer), {
        module: BusinessModule.CONTACTS_CUSTOMERS,
        disabled: !customer.portalAccess,
      }),
    );

    if (this.authService.hasModulePermission(BusinessModule.CONTACTS_CUSTOMERS)) {
      actions.push(
        listAction('Ver saldo', 'READ', 'wallet', () => this.onViewBalance(customer), {
          module: BusinessModule.CONTACTS_CUSTOMERS,
        }),
      );
    }

    if (customer.deletable) {
      actions.push(deleteAction(() => this.onDelete(customer)));
    }
    actions.push(
      auditHistoryAction({
        entityType: 'CUSTOMER',
        entityId: customer.id,
        label: customer.legalName,
      }),
    );

    return actions;
  }

  openPasswordDialog(customer: CustomerList): void {
    this.passwordCustomer.set(customer);
    this.showPasswordDialog.set(true);
  }

  onDelete(customer: CustomerList): void {
    this.deletion.open('customers', customer.id, customer.legalName, () => this.loadWithFilters());
  }

  getTypeLabel(type: string): string {
    return getCustomerTypeLabel(type as Parameters<typeof getCustomerTypeLabel>[0]);
  }
}
