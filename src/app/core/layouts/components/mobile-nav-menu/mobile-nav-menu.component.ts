import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MenuItemCommandEvent, MenuItem as PrimeMenuItem } from 'primeng/api';

@Component({
  selector: 'app-mobile-nav-menu',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './mobile-nav-menu.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MobileNavMenuComponent {
  readonly items = input.required<readonly PrimeMenuItem[]>();

  private readonly router = inject(Router);
  private readonly expanded = signal<ReadonlySet<string>>(new Set());

  protected isExpanded(path: string): boolean {
    return this.expanded().has(path);
  }

  protected toggle(path: string, item: PrimeMenuItem): void {
    if (item.items?.length) {
      const next = new Set(this.expanded());
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      this.expanded.set(next);
      return;
    }
    this.activate(item);
  }

  private activate(item: PrimeMenuItem): void {
    if (item.command) {
      item.command({} as MenuItemCommandEvent);
      return;
    }
    if (item.routerLink) {
      void this.router.navigate([item.routerLink]);
    }
  }
}
