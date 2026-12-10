import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  ViewChild,
  inject,
  OnInit,
  OnDestroy,
  signal,
  computed,
} from '@angular/core';
import { AuthService } from '@features/platform/auth/services/application/auth-application.service';
import { moduleForUrl } from '@features/platform/auth/authorization/models/permission-context';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { Popover } from 'primeng/popover';
import { TooltipModule } from 'primeng/tooltip';
import { PendingTabsService } from '@core/pending-tabs/pending-tabs.service';
import { PendingTab } from '@core/pending-tabs/models';
import { MODULE_LABELS } from '@core/pending-tabs/constants';
import {
  alignPopoverArrowToTrigger,
  alignPopoverToFixedTrigger,
} from '@shared/utils/popover-position.helper';
import { interval, Subscription } from 'rxjs';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-pending-tabs-dropdown',
  standalone: true,
  imports: [TranslatePipe, CommonModule, ButtonModule, Popover, TooltipModule],
  templateUrl: './pending-tabs-dropdown.component.html',
})
export class PendingTabsDropdownComponent implements OnInit, OnDestroy {
  @ViewChild('tabsMenu') tabsMenu!: Popover;

  private pendingTabsService = inject(PendingTabsService);
  private router = inject(Router);
  private auth = inject(AuthService);
  private subscriptions = new Subscription();

  private now = signal(Date.now());

  tabs = computed(() => this.pendingTabsService.allTabs().filter((tab) => this.canOpenTab(tab)));
  pendingTabsCount = computed(() => this.tabs().length);

  private canOpenTab(tab: PendingTab): boolean {
    const module = moduleForUrl(tab.route);
    return !!module && this.auth.hasPermission(module, tab.type === 'create' ? 'CREATE' : 'UPDATE');
  }

  tabsWithTime = computed(() =>
    this.tabs().map((tab) => ({
      ...tab,
      timeLabel: this.computeTimeLabel(tab.timestamp, this.now()),
    })),
  );

  private computeTimeLabel(timestamp: number, now: number): string {
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Hace un momento';
    if (minutes < 60) return `Hace ${minutes} min`;
    if (hours < 24) return `Hace ${hours} h`;
    return `Hace ${days} días`;
  }

  formatTimestamp(timestamp: number): string {
    return this.computeTimeLabel(timestamp, Date.now());
  }

  ngOnInit(): void {
    this.subscriptions.add(interval(30000).subscribe(() => this.now.set(Date.now())));
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  toggleTabsMenu(event: Event): void {
    this.now.set(Date.now());
    this.tabsMenu.toggle(event);
  }

  onMenuShow(): void {
    alignPopoverToFixedTrigger(this.tabsMenu);
    alignPopoverArrowToTrigger(this.tabsMenu);
  }

  goToTab(tab: PendingTab): void {
    if (!this.canOpenTab(tab)) return;
    const currentUrl = this.router.url.split('?')[0];

    if (currentUrl === tab.route.split('?')[0]) {
      this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
        if (this.canOpenTab(tab)) this.router.navigateByUrl(tab.route);
      });
    } else {
      this.router.navigateByUrl(tab.route);
    }

    this.tabsMenu.hide();
  }

  removeTab(tabId: string): void {
    this.pendingTabsService.remove(tabId);
  }

  clearAllTabs(): void {
    this.pendingTabsService.removeAll();
    this.tabsMenu.hide();
  }

  getTypeLabel(type: 'create' | 'edit'): string {
    return type === 'create' ? 'core.pendingtabs.create' : 'core.pendingtabs.edit';
  }

  getTypeClass(type: 'create' | 'edit'): string {
    if (type === 'create') {
      return 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300';
    }
    return 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300';
  }

  getModuleLabel(module: string): string {
    return MODULE_LABELS[module] || module;
  }
}
