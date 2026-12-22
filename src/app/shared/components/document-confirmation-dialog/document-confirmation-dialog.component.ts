import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { LocalizedNumberPipe } from '@core/i18n/localized-format.pipe';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import {
  DocumentConfirmationInventoryRow,
  DocumentConfirmationModel,
} from '@shared/models/document-confirmation';
import { UserPreferencesService } from '@core/preferences/user-preferences.service';

import { CancelButtonComponent } from '@shared/components/ui/cancel-button/cancel-button.component';
import { ModalComponent } from '@shared/components/ui/modal/modal.component';
import { DataTableComponent } from '@shared/components/ui/data-table/data-table.component';

@Component({
  selector: 'app-document-confirmation-dialog',
  standalone: true,
  imports: [
    DataTableComponent,
    CancelButtonComponent,
    ModalComponent,
    ButtonModule,
    TranslatePipe,
    LocalizedNumberPipe,
    PermissionDirective,
  ],
  templateUrl: './document-confirmation-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentConfirmationDialogComponent {
  private readonly preferences = inject(UserPreferencesService);
  readonly visible = input(false);
  readonly model = input.required<DocumentConfirmationModel>();
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly submitting = input(false);
  readonly canAccept = input(true);
  readonly acceptSeverity = computed(() =>
    this.preferences.colorMode() === 'minimal'
      ? 'contrast'
      : (this.model().acceptSeverity ?? 'contrast'),
  );
  readonly hoveredProduct = signal<string | null>(null);
  readonly inventoryGroups = computed(() => {
    const rows = this.model().inventory?.rows ?? [];
    const groups = new Map<
      string,
      { productName: string; productCode?: string; rows: DocumentConfirmationInventoryRow[] }
    >();
    for (const row of rows) {
      const key = this.groupKey(row);
      const group = groups.get(key) ?? {
        productName: row.productName,
        productCode: row.productCode,
        rows: [],
      };
      group.rows.push(row);
      groups.set(key, group);
    }
    return [...groups.values()];
  });

  groupKey(row: { productCode?: string; productName: string }): string {
    return `${row.productCode ?? ''}\u0000${row.productName}`;
  }
  readonly accepted = output<void>();
  readonly cancelled = output<void>();

  noticeClasses(): string {
    const neutral =
      'border-surface-200 bg-surface-50 text-surface-800 dark:border-surface-700 dark:bg-surface-800 dark:text-surface-100';
    const severity = this.model().notice?.severity ?? 'info';
    const classes = {
      info: 'in-[.parsun-informative]:border-blue-200 in-[.parsun-informative]:bg-blue-50 in-[.parsun-informative]:text-blue-800 dark:in-[.parsun-informative]:border-blue-800 dark:in-[.parsun-informative]:bg-blue-950 dark:in-[.parsun-informative]:text-blue-200',
      warning:
        'in-[.parsun-informative]:border-blue-200 in-[.parsun-informative]:bg-blue-50 in-[.parsun-informative]:text-blue-800 dark:in-[.parsun-informative]:border-blue-800 dark:in-[.parsun-informative]:bg-blue-950 dark:in-[.parsun-informative]:text-blue-200',
      danger: '',
      success:
        'in-[.parsun-informative]:border-green-200 in-[.parsun-informative]:bg-green-50 in-[.parsun-informative]:text-green-800 dark:in-[.parsun-informative]:border-green-800 dark:in-[.parsun-informative]:bg-green-950 dark:in-[.parsun-informative]:text-green-200',
    };
    return `${neutral} ${classes[severity]}`;
  }

  noticeIcon(): string {
    const icons = {
      info: 'pi-info-circle',
      warning: 'pi-exclamation-triangle',
      danger: 'pi-exclamation-triangle',
      success: 'pi-check-circle',
    };
    return icons[this.model().notice?.severity ?? 'info'];
  }
}
