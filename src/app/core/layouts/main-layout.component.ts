import { TranslationService } from '@core/i18n/translation.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { NavigationLookupService } from '@core/layouts/services/navigation-lookup.service';
import { ListNavigationPickerComponent } from '@shared/components/list/list-navigation-picker/list-navigation-picker.component';
import { ShortcutHelpComponent } from '@core/shortcuts/shortcut-help.component';
import { ModuleNavigatorComponent } from '@core/shortcuts/module-navigator.component';
import { KeyboardShortcutService } from '@core/shortcuts/keyboard-shortcut.service';
import { DestroyRef } from '@angular/core';
import { ModuleGroup, moduleGroupFromUrl } from '@core/preferences/module-appearance';
import { effect, untracked } from '@angular/core';
import { CompanyService } from '@features/platform/company/company.service';
import { CompanyPermission } from '@features/platform/company/permissions';
import { CompanySettingsService } from '@core/company/company-settings.service';
import { UserAvatarComponent } from '@shared/components/ui/user-avatar/user-avatar.component';
import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import {
  Component,
  computed,
  ViewChild,
  OnInit,
  OnDestroy,
  input,
  inject,
  signal,
  HostListener,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule, NgOptimizedImage } from '@angular/common';
import { Router, RouterOutlet, NavigationStart } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MenuItem as PrimeMenuItem } from 'primeng/api';
import { MenubarModule } from 'primeng/menubar';
import { Ripple } from 'primeng/ripple';
import { AvatarModule } from 'primeng/avatar';
import { Popover } from 'primeng/popover';
import { DrawerModule, Drawer } from 'primeng/drawer';
import { MobileNavMenuComponent } from '@core/layouts/components/mobile-nav-menu/mobile-nav-menu.component';
import { MenuItem } from '@core/layouts/models';
import { buildMenuItems } from '@core/layouts/config';
import { AuthService } from '@features/platform/auth/services/application/auth-application.service';
import { ReportActionService } from '@shared/services/report-action.service';
import { ReportActionHostComponent } from '@core/layouts/components/report-action-host/report-action-host.component';
import { PdfBlobViewerHostComponent } from '@core/layouts/components/pdf-blob-viewer-host/pdf-blob-viewer-host.component';
import { UserType } from '@features/platform/auth/models/interfaces/user.interface';
import { PendingTabsDropdownComponent } from '@core/pending-tabs/components';
import { NotificationBellComponent } from '@features/platform/notifications/components/notification-bell/notification-bell.component';
import { NotificationPreferencesService } from '@features/platform/notifications/services/state/notification-preferences.service';
import { Subscription, filter } from 'rxjs';
import { ActionDialogHostComponent } from '@core/layouts/components/action-dialog-host/action-dialog-host.component';
import { GlobalDialogHostComponent } from '@core/layouts/components/global-dialog-host/global-dialog-host.component';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DeleteDialogComponent } from '@shared/components/delete-dialog/delete-dialog.component';
import { CancelDialogComponent } from '@shared/components/cancel-dialog/cancel-dialog.component';
import { AuditTrailDialogHostComponent } from '@core/layouts/components/audit-trail-dialog-host/audit-trail-dialog-host.component';
import { AuditTrailDialogService } from '@shared/services/audit-trail-dialog.service';
import {
  alignPopoverArrowToTrigger,
  alignPopoverToFixedTrigger,
} from '@shared/utils/popover-position.helper';
export type ContentMaxWidth =
  | 'sm'
  | 'md'
  | 'lg'
  | 'xl'
  | '2xl'
  | '4xl'
  | '5xl'
  | '6xl'
  | '7xl'
  | 'full'
  | 'none';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    ListNavigationPickerComponent,
    ShortcutHelpComponent,
    CommonModule,
    ModuleNavigatorComponent,
    UserAvatarComponent,
    NgOptimizedImage,
    ButtonModule,
    MenubarModule,
    Ripple,
    AvatarModule,
    RouterOutlet,
    Popover,
    PendingTabsDropdownComponent,
    NotificationBellComponent,
    DrawerModule,
    MobileNavMenuComponent,
    ActionDialogHostComponent,
    GlobalDialogHostComponent,
    ReportActionHostComponent,
    PdfBlobViewerHostComponent,
    ConfirmDialogModule,
    DeleteDialogComponent,
    CancelDialogComponent,
    AuditTrailDialogHostComponent,
  ],
  templateUrl: './main-layout.component.html',
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  private readonly translations = inject(TranslationService);
  @ViewChild(ModuleNavigatorComponent) moduleNavigator?: ModuleNavigatorComponent;
  readonly navigationMenuItems = computed(() =>
    this.buildMenuItems((this.currentUser()?.role || this.currentUser()?.type) as UserType),
  );
  private readonly keyboardShortcuts = inject(KeyboardShortcutService);
  @ViewChild('userMenu') userMenu!: Popover;
  @ViewChild('mobileDrawer') mobileDrawer!: Drawer;

  mobileMenuVisible = signal(false);
  isMobile = signal(typeof window !== 'undefined' ? window.innerWidth < 1280 : false);

  private authService = inject(AuthService);
  readonly notificationPreferences = inject(NotificationPreferencesService);
  private router = inject(Router);
  private readonly navigationLookup = inject(NavigationLookupService);
  private readonly reportActions = inject(ReportActionService);
  private readonly auditTrailDialog = inject(AuditTrailDialogService);
  readonly activeModule = signal(moduleGroupFromUrl(this.router.url));
  private routerSubscription?: Subscription;

  maxWidth = input<ContentMaxWidth>('7xl');

  currentUser = this.authService.currentUser;

  logoSrc = '/parsun-logo.png';
  readonly companyService = inject(CompanyService);
  private readonly companySettings = inject(CompanySettingsService);
  readonly companyName = computed(
    () =>
      this.companyService.company()?.tradeName ||
      this.companyService.company()?.legalName ||
      'Parsun',
  );
  private readonly brandingUserId = computed(() => this.currentUser()?.id);
  constructor() {
    const unregisterNavigation = this.keyboardShortcuts.registerNavigation(() =>
      this.moduleNavigator?.open(),
    );
    inject(DestroyRef).onDestroy(unregisterNavigation);
    effect((onCleanup) => {
      const userId = this.brandingUserId();
      const canViewCompany = this.authService.hasPermissionCode(CompanyPermission.VIEW);
      if (!userId || !canViewCompany) {
        untracked(() => this.companyService.clear());
        return;
      }
      const subscription = untracked(() =>
        this.companyService.load().subscribe({ error: () => undefined }),
      );
      onCleanup(() => subscription.unsubscribe());
    });
  }
  primeMenuItems = computed<PrimeMenuItem[]>(() => {
    const userType = this.authService.currentUser()?.type as UserType;
    return this.buildMenuItems(userType).map((item) =>
      this.convertMenuItem(item, this.menuGroup(item)),
    );
  });

  mobileMenuItems = computed<PrimeMenuItem[]>(() => {
    const userType = this.authService.currentUser()?.type as UserType;
    return this.buildMenuItems(userType).map((item) =>
      this.convertToMobileMenuItem(item, this.menuGroup(item)),
    );
  });

  maxWidthClass = computed(() => {
    const width = this.maxWidth();
    if (width === 'none' || width === 'full') {
      return '';
    }
    return `max-w-${width}`;
  });

  @HostListener('window:resize')
  onResize(): void {
    this.checkScreenSize();
    this.scheduleMenubarFit();
  }

  private menubarFitFrame: number | null = null;

  scheduleMenubarFit(): void {
    if (typeof requestAnimationFrame === 'undefined') return;
    if (this.menubarFitFrame !== null) cancelAnimationFrame(this.menubarFitFrame);
    this.menubarFitFrame = requestAnimationFrame(() => {
      this.menubarFitFrame = null;
      this.fitMenubarSubmenus();
    });
  }

  private fitMenubarSubmenus(): void {
    const root = document.querySelector('.main-menubar');
    if (!root) return;
    const submenus = Array.from(root.querySelectorAll<HTMLElement>('.p-menubar-submenu'));
    const margin = 8;
    submenus.forEach((submenu) =>
      submenu.classList.remove(
        'menubar-submenu-flip-x',
        'menubar-submenu-flip-y',
        'menubar-submenu-clamp-x',
        'menubar-submenu-scroll',
      ),
    );
    submenus.forEach((submenu) => {
      const rect = submenu.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = document.documentElement.clientHeight;
      if (rect.right > viewportWidth - margin) {
        const parentRect = submenu.parentElement?.getBoundingClientRect();
        const flippedLeft = parentRect ? parentRect.left - rect.width : rect.left;
        submenu.classList.add(
          flippedLeft >= margin ? 'menubar-submenu-flip-x' : 'menubar-submenu-clamp-x',
        );
      }
      const afterX = submenu.getBoundingClientRect();
      if (afterX.bottom > viewportHeight - margin) {
        submenu.classList.add('menubar-submenu-flip-y');
        if (afterX.top < margin) submenu.classList.add('menubar-submenu-scroll');
      }
    });
  }

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.authService.ensureAccess().subscribe({ error: () => undefined });
      this.companySettings.load().subscribe({ error: () => undefined });
    }
    this.checkScreenSize();

    this.routerSubscription = this.router.events
      .pipe(filter((event) => event instanceof NavigationStart))
      .subscribe((event) => {
        this.activeModule.set(moduleGroupFromUrl((event as NavigationStart).url));
        this.closeMobileMenu();
      });
  }

  ngOnDestroy(): void {
    this.routerSubscription?.unsubscribe();
  }

  private buildMenuItems(userType: UserType): MenuItem[] {
    const user = this.authService.currentUser();
    const role = (user?.role || user?.type) as UserType;
    const callbacks = {
      openListAction: (route: string, action: string, queryParams?: Record<string, string>) => {
        this.navigationLookup.open(route, action, queryParams);
      },
      openCompanyAuditHistory: () => {
        const company = this.companyService.company();
        this.auditTrailDialog.open({
          entityType: 'COMPANY',
          ...(company?.id ? { entityId: company.id } : {}),
          label: this.companyName(),
        });
      },
      openCustomerEditPicker: () => this.navigationLookup.open('/partners/customers', 'Editar'),
      openCustomerBalancePicker: () =>
        this.navigationLookup.open('/partners/customers', 'Ver saldo'),
      openSupplierBalancePicker: () =>
        this.navigationLookup.open('/partners/suppliers', 'Ver saldo'),
      openCustomerBalanceMovementsReportModal: () =>
        this.reportActions.open('customerBalanceMovements'),
      openCommercialCatalogModal: () => this.reportActions.open('commercialCatalog'),
      openStockModal: () => this.reportActions.open('stock'),
      openMovementsModal: () => this.reportActions.open('movements'),
      openOrdersPdfModal: () => this.reportActions.open('orders'),
      openInvoicesPdfModal: () => this.reportActions.open('invoices'),
      openQuotesPdfModal: () => this.reportActions.open('quotes'),
      openSalesReportModal: () => this.reportActions.open('sales'),
      openTopProductsReportModal: () => this.reportActions.open('topProducts'),
      openPurchasesPdfModal: () => this.reportActions.open('purchases'),
      openPurchaseInventoryReportModal: () => this.reportActions.open('purchaseInventory'),
      openReturnsPdfModal: () => this.reportActions.open('returns'),
      openPurchaseReturnsPdfModal: () => this.reportActions.open('purchaseReturns'),
      openAccountsReceivablePdfModal: () => this.reportActions.open('accountsReceivable'),
      openAccountsPayablePdfModal: () => this.reportActions.open('accountsPayable'),
      openCashClosingReportModal: () => this.reportActions.open('cashClosing'),
    };
    return this.filterMenuByRole(buildMenuItems(callbacks), role);
  }

  private filterMenuByRole(items: MenuItem[], userType: UserType): MenuItem[] {
    return items
      .filter((item) => {
        if (item.requiredPermission && !this.authService.hasPermissionCode(item.requiredPermission))
          return false;
        if (
          item.requiredAnyPermissionCodes?.length &&
          !item.requiredAnyPermissionCodes.some((code) => this.authService.hasPermissionCode(code))
        )
          return false;
        if (
          item.requiredModule &&
          !this.authService.hasPermission(item.requiredModule, item.requiredAction ?? 'READ')
        )
          return false;
        if (
          (item.requiredPermissions ?? []).some((grant) => {
            const [module, action] = grant.split(':');
            return !this.authService.hasPermission(
              module as BusinessModule,
              action as import('@features/platform/auth/authorization/models/access.model').PermissionAction,
            );
          })
        )
          return false;
        return true;
      })
      .map((item) => {
        if (item.children) {
          return {
            ...item,
            children: this.filterMenuByRole(item.children, userType),
          };
        }
        return item;
      })
      .filter(
        (item) => !item.children || item.children.length > 0 || !!item.routerLink || !!item.command,
      );
  }

  private menuGroup(item: MenuItem): ModuleGroup {
    if (item.routerLink) return moduleGroupFromUrl(item.routerLink);
    const descendant = item.children?.find((child) => child.routerLink || child.children?.length);
    return descendant ? this.menuGroup(descendant) : 'platform';
  }

  private convertMenuItem(
    item: MenuItem,
    group: ModuleGroup = this.menuGroup(item),
  ): PrimeMenuItem {
    const primeItem: PrimeMenuItem = {
      styleClass: `parsun-module-${group}`,
      label: this.translations.t(item.label),
      icon: item.icon,
      routerLink: item.routerLink,
      visible: item.visible ?? true,
      badge: item.badge,
      separator: item.separator,
      command: item.command,
    };

    if (item.children) {
      primeItem.items = item.children.map((child) => this.convertMenuItem(child, group));
    }

    return primeItem;
  }

  toggleUserMenu(event: Event): void {
    if (this.userMenu) {
      this.userMenu.toggle(event);
    }
  }

  onUserMenuShow(): void {
    alignPopoverToFixedTrigger(this.userMenu);
    alignPopoverArrowToTrigger(this.userMenu);
  }

  goToDashboard(): void {
    this.router.navigate(['/analytics/dashboard']);
  }

  goToPreferences(): void {
    this.userMenu?.hide();
    this.closeMobileMenu();
    void this.router.navigate(['/platform/auth/preferences']);
  }

  goToConfiguration(): void {
    this.router.navigate(['/platform/auth/configuration']);
    this.userMenu?.hide();
  }

  logout(): void {
    this.companySettings.clear();
    this.authService.clearAuthState();
    this.router.navigate(['/platform/auth/login']);
    this.userMenu?.hide();
  }

  toggleMobileMenu(): void {
    this.mobileMenuVisible.update((v) => !v);
  }

  closeMobileMenu(): void {
    this.mobileMenuVisible.set(false);
    document.body.classList.remove('p-overflow-hidden');
    const masks = document.querySelectorAll('.p-drawer-mask');
    masks.forEach((mask) => mask.remove());
  }

  private checkScreenSize(): void {
    this.isMobile.set(window.innerWidth < 1280);
  }

  private convertToMobileMenuItem(
    item: MenuItem,
    group: ModuleGroup = this.menuGroup(item),
  ): PrimeMenuItem {
    const primeItem: PrimeMenuItem = {
      styleClass: `parsun-module-${group}`,
      label: this.translations.t(item.label),
      icon: item.icon,
      visible: item.visible ?? true,
      badge: item.badge,
      separator: item.separator,
      expanded: false,
    };

    if (item.routerLink) {
      primeItem.command = () => {
        this.mobileMenuVisible.set(false);
        document.body.classList.remove('p-overflow-hidden');
        const masks = document.querySelectorAll('.p-drawer-mask');
        masks.forEach((mask) => mask.remove());
        this.router.navigate([item.routerLink]);
      };
    } else if (item.command) {
      const originalCommand = item.command;
      primeItem.command = () => {
        this.mobileMenuVisible.set(false);
        document.body.classList.remove('p-overflow-hidden');
        const masks = document.querySelectorAll('.p-drawer-mask');
        masks.forEach((mask) => mask.remove());
        originalCommand();
      };
    }

    if (item.children) {
      primeItem.items = item.children.map((child) => this.convertToMobileMenuItem(child, group));
    }

    return primeItem;
  }
}
