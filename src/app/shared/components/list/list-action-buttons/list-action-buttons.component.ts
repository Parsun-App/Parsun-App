import { TranslatePipe } from '@core/i18n/translate.pipe';
import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { moduleForUrl } from '@features/platform/auth/authorization/models/permission-context';
import { AppPermission } from '@features/platform/auth/permissions/app-permission';
import { AuditTrailDialogService } from '@shared/services/audit-trail-dialog.service';
import { AuditTrailRequest } from '@features/platform/audit/models';
import { ButtonModule } from 'primeng/button';
import { Popover, PopoverModule } from 'primeng/popover';
import { TooltipModule } from 'primeng/tooltip';

const ACTION_PRIORITIES = new Map<string, number>([
  ['Ver detalle', 0],
  ['Editar', 1],
  ['Eliminar', 2],
]);

export interface ListAction {
  label: string;
  module?: BusinessModule;
  requiredPermissionCode?: AppPermission;
  requiredAnyPermissionCodes?: AppPermission[];
  requiredPermissions?: string[];
  requiredAction?: import('@features/platform/auth/authorization/models/access.model').PermissionAction;
  icon: string;
  command: () => void;
  audit?: AuditTrailRequest;
  danger?: boolean;
  disabled?: boolean;
}

@Component({
  selector: 'app-list-action-buttons',
  standalone: true,
  imports: [TranslatePipe, ButtonModule, PopoverModule, TooltipModule],
  templateUrl: './list-action-buttons.component.html',
  host: { class: 'flex w-full justify-center' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListActionButtonsComponent {
  private readonly authorization = inject(AuthorizationService);
  private readonly router = inject(Router);
  private readonly auditDialog = inject(AuditTrailDialogService);
  private readonly injector = inject(Injector);
  private readonly popover = viewChild<Popover>('actionsPopover');
  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  readonly actions = input.required<readonly ListAction[]>();
  readonly ariaLabel = input('Abrir acciones del registro');
  readonly popoverMounted = signal(false);
  readonly orderedActions = computed(() => {
    const currentModule = moduleForUrl(this.currentUrl());
    return this.actions()
      .filter((action) => this.isAllowed(action, currentModule))
      .map((action, index) => ({ action, index }))
      .sort(
        (left, right) =>
          (ACTION_PRIORITIES.get(left.action.label) ?? 3) -
            (ACTION_PRIORITIES.get(right.action.label) ?? 3) || left.index - right.index,
      )
      .map(({ action }) => action);
  });

  togglePopover(event: Event): void {
    const target = event.currentTarget as HTMLElement | null;
    if (!this.popoverMounted()) {
      this.popoverMounted.set(true);
      afterNextRender(() => this.popover()?.toggle(event, target), { injector: this.injector });
      return;
    }
    this.popover()?.toggle(event, target);
  }

  execute(action: ListAction): void {
    if (action.disabled || !this.isAllowed(action, moduleForUrl(this.currentUrl()))) return;
    if (action.audit) {
      this.auditDialog.open(action.audit);
      return;
    }
    action.command();
  }

  private isAllowed(action: ListAction, currentModule = moduleForUrl(this.currentUrl())): boolean {
    const module = action.module ?? currentModule;
    const hasModuleGate = !!action.requiredAction;
    const hasCodeGate = !!action.requiredPermissionCode;
    const hasAnyCodeGate = !!action.requiredAnyPermissionCodes?.length;
    const moduleAllowed = hasModuleGate
      ? !!module && this.authorization.can(module, action.requiredAction!)
      : true;
    const codeAllowed = hasCodeGate ? this.authorization.can(action.requiredPermissionCode!) : true;
    const anyCodeAllowed =
      !hasAnyCodeGate ||
      action.requiredAnyPermissionCodes!.some((code) => this.authorization.can(code));
    const extraGrants = (action.requiredPermissions ?? []).every((grant) => {
      const [owner, required] = grant.split(':');
      return this.authorization.can(
        owner as BusinessModule,
        required as import('@features/platform/auth/authorization/models/access.model').PermissionAction,
      );
    });
    return (
      (hasModuleGate || hasCodeGate || hasAnyCodeGate) &&
      moduleAllowed &&
      codeAllowed &&
      anyCodeAllowed &&
      extraGrants
    );
  }
}
