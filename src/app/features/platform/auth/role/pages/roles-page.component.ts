import { ViewportService } from '@core/layouts/services/viewport.service';
import { TranslateOptionsPipe } from '@core/i18n/translate-options.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { NavigationHistoryService } from '@core/navigation/navigation-history.service';
import { connectListNavigation } from '@shared/components/list/list-navigation.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ReactiveFormsModule, FormControl, FormGroup, Validators } from '@angular/forms';
import { PaginatorModule } from 'primeng/paginator';
import { PopoverModule } from 'primeng/popover';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import {
  ListFilterComponent,
  ListActionButtonsComponent,
  ListAction,
  viewAction,
  editAction,
  deleteAction,
  auditHistoryAction,
} from '@shared/components/list';

import { EmptyStateComponent } from '@shared/components/ui/empty-state/empty-state.component';
import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';

import { DetailsCardHeaderComponent } from '@shared/components/details/details-card-header/details-card-header.component';
import { DetailsInfoGridComponent } from '@shared/components/details/details-info-grid/details-info-grid.component';
import { DetailsInfoFieldComponent } from '@shared/components/details/details-info-field/details-info-field.component';
import { DetailActionsMenuComponent } from '@shared/components/details/detail-actions-menu/detail-actions-menu.component';
import {
  FormContainerComponent,
  TabContentComponent,
  TextInputComponent,
} from '@core/forms/components';
import { SearchFieldComponent } from '@shared/components/ui/search-field/search-field.component';
import { StatusBadgeComponent } from '@shared/components/ui/status-badge/status-badge.component';
import { TabsModule } from 'primeng/tabs';
import { TextareaModule } from 'primeng/textarea';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { PermissionEditorComponent } from '@features/platform/auth/role/components/permission-editor/permission-editor.component';
import { TableModule } from 'primeng/table';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { FormHeaderComponent, FormActionsComponent } from '@core/forms/components';
import { ListContainerComponent } from '@shared/components/list';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { skip } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { MessageService, ConfirmationService, SortEvent } from 'primeng/api';
import { AccessManagementService } from '@features/platform/auth/authorization/services/access-management.service';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { AuthService } from '@features/platform/auth/services/application/auth-application.service';
import { Department, Role } from '@features/platform/auth/authorization/models/access.model';
import { AppPermission } from '@features/platform/auth/permissions/app-permission';
import { normalizePermissions } from '@features/platform/auth/authorization/models/legacy-permission';
import { PERMISSION_CATALOG } from '@features/platform/auth/permissions/permission-catalog';
import {
  normalizePermissionSelection,
  togglePermission,
} from '@features/platform/auth/permissions/permission-dependencies';
import { CatalogArea } from '@features/platform/auth/permissions/permission-catalog.types';
import { DeleteDialogService } from '@shared/services/delete-dialog.service';
import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { BackButtonComponent } from '@shared/components/ui/back-button/back-button.component';
import { SubmitButtonComponent } from '@shared/components/ui/submit-button/submit-button.component';
import { PaginatorComponent } from '@shared/components/ui/paginator/paginator.component';
@Component({
  selector: 'app-roles-page',
  standalone: true,
  imports: [
    PaginatorComponent,
    SubmitButtonComponent,
    BackButtonComponent,
    PanelCardComponent,
    ListFilterComponent,
    TranslateOptionsPipe,
    TranslatePipe,
    ReactiveFormsModule,
    PaginatorModule,
    PopoverModule,
    SelectModule,
    TooltipModule,
    ListActionButtonsComponent,
    EmptyStateComponent,
    LoadingSpinnerComponent,
    PageHeaderComponent,
    DetailsCardHeaderComponent,
    DetailsInfoGridComponent,
    DetailsInfoFieldComponent,
    DetailActionsMenuComponent,
    FormContainerComponent,
    TabContentComponent,
    TextInputComponent,
    SearchFieldComponent,
    StatusBadgeComponent,
    TabsModule,
    TextareaModule,
    ToggleSwitchModule,
    PermissionEditorComponent,
    TableModule,
    ConfirmDialogModule,
    FormHeaderComponent,
    FormActionsComponent,
    ListContainerComponent,
    PermissionDirective,
    FormsModule,
    ButtonModule,
  ],
  templateUrl: './roles-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RolesPageComponent {
  protected readonly viewport = inject(ViewportService);
  private readonly deletion = inject(DeleteDialogService);
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly view = signal<'list' | 'detail' | 'form'>('list');
  readonly loading = signal(true);
  readonly first = signal(0);
  readonly rows = signal(10);
  readonly filterActive = signal('');
  readonly draftFilterActive = signal('');
  readonly orderBy = signal<'name' | 'description'>('name');
  readonly orderDir = signal(1);
  onSort(event: SortEvent): void {
    const field = event.field === 'description' ? 'description' : 'name';
    const direction = event.order === -1 ? -1 : 1;
    if (this.orderBy() === field && this.orderDir() === direction) return;
    this.orderBy.set(field);
    this.orderDir.set(direction);
    this.first.set(0);
  }
  readonly activeOptions = [
    { label: 'Todos', value: '' },
    { label: 'Activos', value: 'true' },
    { label: 'Inactivos', value: 'false' },
  ];
  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(500)],
    }),
    active: new FormControl(true, { nonNullable: true }),
  });
  control(name: 'name' | 'description'): FormControl<string> {
    return this.form.controls[name];
  }
  onBack(): void {
    this.navigationHistory.back(['/platform/roles']);
  }
  onCreate(): void {
    this.router.navigate(['/platform/roles', 'new']);
  }
  onView(item: Department): void {
    this.router.navigate(['/platform/roles', item.id]);
  }
  onEdit(item: { id: string }): void {
    this.router.navigate(['/platform/roles', item.id, 'edit']);
  }
  onSearch(term: string): void {
    this.search.set(term);
    this.first.set(0);
  }
  applyActiveFilter(): void {
    this.filterActive.set(this.draftFilterActive());
  }

  onFilter(value: string | null): void {
    this.filterActive.set(value ?? '');
    this.draftFilterActive.set(value ?? '');
    this.first.set(0);
  }
  onPageChange(event: { first?: number; rows?: number }): void {
    this.first.set(event.first ?? 0);
    this.rows.set(event.rows ?? 10);
  }
  readonly pageItems = computed(() =>
    this.filteredItems().slice(this.first(), this.first() + this.rows()),
  );
  isSystemAdministrator(role: { systemKey?: string | null } | null | undefined): boolean {
    return role?.systemKey === 'SYSTEM_ADMIN';
  }
  actionsFor(item: Role): ListAction[] {
    const actions: ListAction[] = [viewAction(() => this.onView(item))];
    if (!this.isSystemAdministrator(item)) {
      actions.push(editAction(() => this.onEdit(item)));
      actions.push(deleteAction(() => this.remove(item)));
    }
    actions.push(auditHistoryAction({ entityType: 'ROLE', entityId: item.id, label: item.name }));
    return actions;
  }
  private selectRoute(): void {
    const mode = this.route.snapshot.data['view'] ?? 'list';
    this.view.set(mode);
    if (mode === 'list') return;
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.create();
      return;
    }
    const item = this.items().find((value) => value.id === id);
    if (!item) {
      this.messages.add({ severity: 'error', summary: 'Error', detail: 'No se encontró el rol.' });
      void this.router.navigate(['/platform/roles']);
      return;
    }
    this.edit(item);
    if (mode === 'form' && this.isSystemAdministrator(item)) this.onView(item);
  }
  private readonly service = inject(AccessManagementService);
  private readonly auth = inject(AuthService);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  readonly authorization = inject(AuthorizationService);
  readonly canToggleActive = this.authorization.canToggleActive;
  readonly module = BusinessModule.ROLES;
  readonly catalogAreas = PERMISSION_CATALOG as readonly CatalogArea[];
  readonly catalogModules = this.catalogAreas.flatMap((area) =>
    area.sections.flatMap((section) => section.modules),
  );
  readonly items = signal<Role[]>([]);
  readonly editing = signal<Partial<Role> | null>(null);
  readonly busy = signal(false);
  readonly search = signal('');
  readonly allPermissionCodes = this.catalogModules.flatMap((module) =>
    module.permissions.map((permission) => permission.code),
  );
  readonly grantedGroups = computed(() => {
    const selected = new Set(this.currentPermissions());
    return this.catalogAreas
      .flatMap((area) => area.sections.flatMap((section) => section.modules))
      .map((module) => ({
        moduleKey: module.moduleKey,
        permissions: module.permissions.filter((permission) => selected.has(permission.code)),
      }))
      .filter((group) => group.permissions.length > 0);
  });
  readonly filteredItems = computed(() => {
    const term = this.search().trim().toLocaleLowerCase();
    return this.items()
      .filter(
        (item) =>
          `${item.name} ${item.description ?? ''}`.toLocaleLowerCase().includes(term) &&
          (!this.filterActive() || String(item.active) === this.filterActive()),
      )
      .sort(
        (left, right) =>
          (left[this.orderBy()] ?? '').localeCompare(right[this.orderBy()] ?? '', 'es') *
          this.orderDir(),
      );
  });
  private readonly navigationAction = signal<'EDIT' | undefined>(undefined);
  private readonly listNavigation = connectListNavigation({
    records: () => this.pageItems(),
    loading: () => this.loading(),
    total: () => this.filteredItems().length,
    first: () => this.first(),
    rows: () => this.rows(),
    onActionChange: (label) => {
      this.navigationAction.set(label === 'Editar' ? 'EDIT' : undefined);
      if (label === null) this.load();
    },
    search: (term) => {
      this.filterActive.set('');
      this.draftFilterActive.set('');
      this.onSearch(term);
      this.load();
    },
    paginate: (event) => this.onPageChange(event),
    label: (record) => record.name,
    description: (record) => record.description,
    refresh: () => this.load(),
    actions: (record) => this.actionsFor(record),
  });

  constructor() {
    this.view.set(this.route.snapshot.data['view'] ?? 'list');
    this.load();
    this.route.paramMap.pipe(skip(1), takeUntilDestroyed()).subscribe(() => this.load());
  }
  load(): void {
    this.loading.set(true);
    this.service.roles(this.navigationAction()).subscribe({
      next: (items) => {
        this.items.set(items);
        if (this.first() >= this.filteredItems().length) this.first.set(0);
        this.loading.set(false);
        this.selectRoute();
      },
      error: (error) => {
        this.loading.set(false);
        this.fail(error);
        if (this.view() !== 'list') void this.router.navigate(['/platform/roles']);
      },
    });
  }
  create(): void {
    this.form.reset({ name: '', description: '', active: true });
    this.editing.set({ name: '', description: '', active: true, permissions: [] });
  }
  edit(item: Role): void {
    this.form.reset({ name: item.name, description: item.description ?? '', active: item.active });
    this.editing.set({
      ...item,
      permissions: this.normalizedPermissions(normalizePermissions(item.permissions)),
    });
  }
  selected(code: AppPermission): boolean {
    return this.currentPermissions().includes(code);
  }
  toggle(code: AppPermission): void {
    const value = this.editing();
    if (
      !value ||
      this.isSystemAdministrator(value) ||
      this.busy() ||
      !this.authorization.can(code) ||
      !this.authorization.can(this.module, value.id ? 'UPDATE' : 'CREATE')
    )
      return;
    const current = this.currentPermissions();
    const permissions = togglePermission(
      this.catalogModules,
      current,
      code,
      !current.includes(code),
      (permission) => this.authorization.can(permission),
    );
    this.editing.set({ ...value, permissions });
  }
  updatePermissions(permissions: AppPermission[]): void {
    const value = this.editing();
    if (
      !value ||
      this.isSystemAdministrator(value) ||
      this.busy() ||
      !this.authorization.can(this.module, value.id ? 'UPDATE' : 'CREATE')
    )
      return;
    this.editing.set({
      ...value,
      permissions: this.normalizedPermissions(permissions),
    });
  }
  private currentPermissions(): AppPermission[] {
    const value = this.editing();
    if (!value) return [];
    if (this.isSystemAdministrator(value)) return this.allPermissionCodes;
    return normalizePermissions(value.permissions);
  }
  private normalizedPermissions(permissions: AppPermission[]): AppPermission[] {
    const known = new Set(this.allPermissionCodes);
    return normalizePermissionSelection(
      this.catalogModules,
      permissions.filter((code) => known.has(code)),
      (code) => this.authorization.can(code),
    );
  }
  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.editing.update((value) => (value ? { ...value, ...this.form.getRawValue() } : value));
    this.save();
  }
  save(): void {
    const value = this.editing();
    if (
      !value?.name?.trim() ||
      this.isSystemAdministrator(value) ||
      this.busy() ||
      !this.authorization.can(this.module, value.id ? 'UPDATE' : 'CREATE')
    )
      return;
    const permissions = this.normalizedPermissions(value.permissions ?? []);
    this.busy.set(true);
    this.service.saveRole({ ...value, name: value.name.trim(), permissions }).subscribe({
      next: (saved) => {
        this.busy.set(false);
        this.editing.set(null);
        this.messages.add({
          severity: 'success',
          summary: 'Guardado',
          detail: 'Registro guardado correctamente.',
        });
        this.auth.refreshAccess().subscribe({ error: () => undefined });
        void this.router.navigate(['/platform/roles', saved.id]);
      },
      error: (error) => {
        this.busy.set(false);
        this.fail(error);
      },
    });
  }
  remove(item: Partial<Role>): void {
    if (!item.id) return;
    this.deletion.open('roles', item.id, item.name ?? '', () => this.load());
  }
  private fail(error: { status?: number; error?: { message?: string } }): void {
    this.messages.add({
      severity: 'error',
      summary: 'Error',
      detail:
        error.error?.message ??
        (error.status === 409
          ? 'El registro está en uso o fue modificado. Recarga antes de continuar.'
          : 'No se pudo completar la operación.'),
    });
  }
}
