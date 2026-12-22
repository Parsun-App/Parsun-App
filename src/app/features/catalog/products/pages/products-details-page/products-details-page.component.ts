import {
  LocalizedDatePipe,
  LocalizedCurrencyPipe,
  LocalizedNumberPipe,
} from '@core/i18n/localized-format.pipe';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { StockQuantityPipe } from '@core/i18n/stock-quantity.pipe';
import { NavigationHistoryService } from '@core/navigation/navigation-history.service';
import { DeleteDialogService } from '@shared/services/delete-dialog.service';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { BusinessModule } from '@features/platform/auth/user/models/enums/business-module.enum';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import {
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
  computed,
  ChangeDetectionStrategy,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { distinctUntilChanged, map } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';
import { DetailActionsMenuComponent } from '@shared/components/details/detail-actions-menu/detail-actions-menu.component';

import { DetailsCardHeaderComponent } from '@shared/components/details/details-card-header/details-card-header.component';
import { DetailsInfoFieldComponent } from '@shared/components/details/details-info-field/details-info-field.component';
import { DetailsInfoGridComponent } from '@shared/components/details/details-info-grid/details-info-grid.component';
import { LoadingSpinnerComponent } from '@shared/components/ui/loading-spinner/loading-spinner.component';
import { PageHeaderComponent } from '@shared/components/ui/page-header/page-header.component';
import { StatusBadgeComponent } from '@shared/components/ui/status-badge/status-badge.component';
import { TextBadgeComponent } from '@shared/components/ui/text-badge/text-badge.component';
import { ProductApplicationService } from '@features/catalog/products/services/application/product-application.service';
import { ProductPhotoService } from '@features/catalog/products/services/api/product-photo.service';
import { ProductDetails } from '@features/catalog/products/models/interfaces/product-details.interface';
import { lotTypeLabel } from '@core/units/lot.models';
import { CompanySettingsService } from '@core/company/company-settings.service';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { BackButtonComponent } from '@shared/components/ui/back-button/back-button.component';
import { DataTableComponent } from '@shared/components/ui/data-table/data-table.component';

@Component({
  selector: 'app-products-details-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DataTableComponent,
    BackButtonComponent,
    PanelCardComponent,
    TranslatePipe,
    StockQuantityPipe,
    LocalizedDatePipe,
    LocalizedCurrencyPipe,
    LocalizedNumberPipe,
    PermissionDirective,
    CommonModule,
    ButtonModule,
    DetailActionsMenuComponent,
    DetailsCardHeaderComponent,
    DetailsInfoFieldComponent,
    DetailsInfoGridComponent,
    LoadingSpinnerComponent,
    PageHeaderComponent,
    StatusBadgeComponent,
    TextBadgeComponent,
  ],
  templateUrl: './products-details-page.component.html',
})
export class ProductsDetailsPageComponent implements OnInit {
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly authorization = inject(AuthorizationService);
  readonly canViewStock = computed(() =>
    this.authorization.can(BusinessModule.INVENTORY_WAREHOUSES, 'READ'),
  );
  private service = inject(ProductApplicationService);
  private photoService = inject(ProductPhotoService);
  private companySettings = inject(CompanySettingsService);
  readonly lotEnabled = computed(() => this.companySettings.sellByLotEnabled());
  private route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private messageService = inject(MessageService);
  private readonly deletion = inject(DeleteDialogService);

  product = signal<ProductDetails | null>(null);
  totalStock = computed(() => this.product()?.stockTotal ?? 0);

  loading = signal(false);
  photoUrl = this.photoService.photoUrl;

  ngOnInit(): void {
    this.companySettings.load().subscribe({ error: () => undefined });
    this.route.paramMap
      .pipe(
        map((params) => params.get('id')),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((id) => {
        if (id) this.loadProduct(id);
      });
  }

  unitLabel(): string {
    return this.product()?.baseUnit ?? 'UNIT';
  }

  readonly lotType = computed(() => {
    const type = this.product()?.lotType;
    return type ? lotTypeLabel(type) : '—';
  });

  readonly unitsPerLot = computed(() => {
    const units = this.product()?.unitsPerLot;
    return units ? `${units} ${this.unitLabel()}` : '—';
  });

  private loadProduct(id: string): void {
    this.loading.set(true);
    this.service.loadById(id).subscribe({
      next: (product) => {
        this.product.set(product);
        this.photoService.loadPhoto(product.photo);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cargar el producto.',
          life: 5000,
        });
        this.router.navigate(['/catalog/products']);
      },
    });
  }

  onEdit(): void {
    const id = this.product()?.id;
    if (id) this.router.navigate(['/catalog/products', id, 'edit']);
  }

  onToggleActive(): void {
    const p = this.product();
    if (!p) return;
    this.service.toggleActive(p.id, !p.active).subscribe({
      next: (updated) => {
        this.product.set(updated);
        this.messageService.add({
          severity: 'success',
          summary: 'Éxito',
          detail: `Producto ${updated.active ? 'activado' : 'desactivado'} exitosamente`,
          life: 3000,
        });
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cambiar el estado.',
          life: 5000,
        });
      },
    });
  }

  onDelete(): void {
    const item = this.product();
    if (!item) return;
    this.deletion.open('products', item.id, item.name, () =>
      this.router.navigate(['/catalog/products']),
    );
  }

  onBack(): void {
    this.navigationHistory.back(['/catalog/products']);
  }
}
