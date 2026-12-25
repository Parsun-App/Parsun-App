import { TranslationService } from '@core/i18n/translation.service';
import { requiredFieldsMessage } from '@core/forms/utils/required-fields';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { Component, inject, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { MessageService } from 'primeng/api';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import {
  FormContainerComponent,
  FormHeaderComponent,
  FormActionsComponent,
} from '@core/forms/components';
import { TextInputComponent } from '@core/forms/components/inputs';
import { WarehouseApplicationService } from '@features/inventory/warehouses/services/application/warehouse-application.service';
import { BaseFormComponent, FormConfig } from '@core/forms/base/base-form.component';

interface WarehouseFormData {
  name: string;
  address: string;
  description: string;
  active: boolean;
}

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
@Component({
  selector: 'app-warehouses-form-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    PanelCardComponent,
    TranslatePipe,
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    TextareaModule,
    ToggleSwitchModule,
    FormContainerComponent,
    FormHeaderComponent,
    FormActionsComponent,
    TextInputComponent,
  ],
  templateUrl: './warehouses-form-page.component.html',
})
export class WarehousesFormPageComponent
  extends BaseFormComponent<WarehouseFormData>
  implements OnInit
{
  private readonly translations = inject(TranslationService);
  private service = inject(WarehouseApplicationService);
  private messageService = inject(MessageService);
  readonly canToggleActive = inject(AuthorizationService).canToggleActive;

  loading = this.service.loading;

  submitTooltip = signal('');

  private readonly FIELD_LABELS: Record<string, string> = {
    name: 'shared.fields.name',
  };

  asFormControl(name: string): FormControl {
    return this.form.get(name) as FormControl;
  }

  getConfig(): FormConfig {
    return {
      entityDisplayName: 'Depósito',
      entityArticle: 'del',
      module: 'warehouses',
      routeBase: '/inventory/warehouses',
    };
  }

  createForm(): FormGroup {
    return this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(150)]],
      address: ['', [Validators.maxLength(300)]],
      description: ['', [Validators.maxLength(500)]],
      active: [true],
    });
  }

  override ngOnInit(): void {
    super.ngOnInit?.();

    this.form.statusChanges.subscribe(() => this.updateSubmitTooltip());
    this.updateSubmitTooltip();
  }

  protected override getPendingTabTitle(formData: WarehouseFormData): string {
    return formData.name?.trim() || super.getPendingTabTitle(formData);
  }

  private updateSubmitTooltip(): void {
    const invalid = Object.entries(this.FIELD_LABELS)
      .filter(([key]) => this.form.get(key)?.invalid)
      .map(([, label]) => label);
    this.submitTooltip.set(requiredFieldsMessage(this.translations, invalid));
  }

  protected override restoreFormData(data: WarehouseFormData): void {
    this.form.patchValue({
      name: data.name,
      address: data.address,
      description: data.description,
      active: data.active,
    });
  }

  protected override onLoadEntity(id: string): void {
    this.service.loadById(id).subscribe({
      next: (warehouse) => {
        this.form.patchValue({
          name: warehouse.name,
          address: warehouse.address ?? '',
          description: warehouse.description ?? '',
          active: warehouse.active,
        });
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Error al cargar el depósito.',
          life: 5000,
        });
        this.router.navigate(['/inventory/warehouses']);
      },
    });
  }

  override onSubmit(): void {
    if (this.form.valid) {
      const value = this.form.getRawValue() as WarehouseFormData;
      const payload = {
        name: value.name,
        address: value.address || undefined,
        description: value.description || undefined,
        active: value.active,
      };

      if (this.isEditMode() && this.entityId()) {
        this.service.update(this.entityId()!, payload).subscribe({
          next: () => {
            this.markAsSubmitted();
            this.messageService.add({
              severity: 'success',
              summary: 'Éxito',
              detail: 'Depósito actualizado exitosamente',
              life: 3000,
            });
            this.router.navigate(['/inventory/warehouses', this.entityId()!]);
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Error al actualizar el depósito.',
              life: 5000,
            });
          },
        });
      } else {
        this.service.create(payload).subscribe({
          next: (created) => {
            this.markAsSubmitted();
            this.messageService.add({
              severity: 'success',
              summary: 'Éxito',
              detail: 'Depósito creado exitosamente',
              life: 3000,
            });
            this.router.navigate(['/inventory/warehouses', created.id]);
          },
          error: (err: { error?: { message?: string } }) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.message || 'inventory.warehouses.unableToCreateTheWarehouse',
              life: 5000,
            });
          },
        });
      }
    } else {
      this.form.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Por favor, complete todos los campos requeridos.',
        life: 5000,
      });
    }
  }
}
