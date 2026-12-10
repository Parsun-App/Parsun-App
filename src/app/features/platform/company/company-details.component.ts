import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { forkJoin } from 'rxjs';
import {
  DetailActionsMenuComponent,
  DetailsCardHeaderComponent,
  DetailsInfoFieldComponent,
  DetailsInfoGridComponent,
} from '@shared/components/details';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { AuthService } from '@features/platform/auth/services/application/auth-application.service';
import { CompanyPermission } from '@features/platform/company/permissions';
import { Company, CompanyService } from '@features/platform/company/company.service';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { CompanySettingsService } from '@core/company/company-settings.service';
import {
  UNIT_KINDS,
  UNIT_KIND_LABEL_KEYS,
  UnitKind,
  UnitOption,
} from '@core/units/models/unit.models';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';

interface UnitKindView {
  kind: UnitKind;
  units: UnitOption[];
}

@Component({
  selector: 'app-company-details',
  standalone: true,
  imports: [
    PanelCardComponent,
    TranslatePipe,
    ButtonModule,
    PageHeaderComponent,
    DetailActionsMenuComponent,
    DetailsCardHeaderComponent,
    DetailsInfoFieldComponent,
    DetailsInfoGridComponent,
  ],
  templateUrl: './company-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyDetailsComponent {
  readonly service = inject(CompanyService);
  readonly unitsService = inject(CompanyUnitsService);
  private readonly companySettings = inject(CompanySettingsService);
  readonly unitsEnabled = computed(() => this.companySettings.unitsEnabled());
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly company = signal<Company | null>(null);
  readonly loading = signal(true);
  readonly error = signal(false);
  readonly canEdit = computed(() => this.auth.hasPermissionCode(CompanyPermission.EDIT));
  readonly kindLabels = UNIT_KIND_LABEL_KEYS;
  readonly presetLabel = computed(() => {
    const units = this.unitsService.units();
    const preset = this.unitsService.presets().find((item) => item.code === units?.preset);
    return this.display(preset?.label ?? units?.preset);
  });
  readonly enabledUnitGroups = computed<UnitKindView[]>(() =>
    UNIT_KINDS.map((kind) => ({
      kind,
      units: this.unitsService.enabledUnitOptions().filter((unit) => unit.kind === kind),
    })).filter((group) => group.units.length > 0),
  );

  constructor() {
    this.load();
    this.loadUnits();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.service
      .load()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (company) => {
          this.company.set(company);
          this.loading.set(false);
        },
        error: () => {
          this.error.set(true);
          this.loading.set(false);
        },
      });
  }

  loadUnits(): void {
    forkJoin([this.unitsService.ensureLoaded(), this.unitsService.loadPresets()])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => undefined });
    this.companySettings
      .load()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => undefined });
  }

  retryUnits(): void {
    forkJoin([this.unitsService.load(true), this.unitsService.loadPresets(true)])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => undefined });
  }

  display(value: string | null | undefined): string {
    return value?.trim() || 'No indicado';
  }

  edit(): void {
    if (this.canEdit()) void this.router.navigate(['/platform/company/edit']);
  }
}
