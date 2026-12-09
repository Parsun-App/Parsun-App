import { TranslatePipe } from '@core/i18n/translate.pipe';
import { NavigationHistoryService } from '@core/navigation/navigation-history.service';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { HttpErrorResponse } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { PdfViewerModalComponent } from '@shared/components/pdf-viewer-modal';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TabsModule } from 'primeng/tabs';
import { switchMap, of, finalize, Subscription, map } from 'rxjs';
import {
  FormContainerComponent,
  FormHeaderComponent,
  FormActionsComponent,
  TextInputComponent,
  TabContentComponent,
  FileInputComponent,
  CountryInputComponent,
} from '@core/forms/components';
import { CompanyService } from '@features/platform/company/company.service';
import { CompanyUnitsSectionComponent } from '@features/platform/company/units/components/company-units-section/company-units-section.component';
import { CompanyUnitsService } from '@core/units/company-units.service';
import { CompanySettingsService } from '@core/company/company-settings.service';
import { UpdateCompanyUnits } from '@core/units/models/unit.models';
import { AuditTrailActionComponent } from '@features/platform/audit/components/audit-trail-action/audit-trail-action.component';
import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
@Component({
  selector: 'app-company-page',
  standalone: true,
  imports: [
    PanelCardComponent,
    TranslatePipe,
    ReactiveFormsModule,
    ButtonModule,
    TabsModule,
    ToggleSwitchModule,
    FormContainerComponent,
    FormHeaderComponent,
    FormActionsComponent,
    TextInputComponent,
    TabContentComponent,
    FileInputComponent,
    CountryInputComponent,
    PdfViewerModalComponent,
    AuditTrailActionComponent,
    CompanyUnitsSectionComponent,
  ],
  templateUrl: './company-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyPageComponent {
  private readonly navigationHistory = inject(NavigationHistoryService);
  readonly service = inject(CompanyService);
  private readonly unitsService = inject(CompanyUnitsService);
  private readonly companySettings = inject(CompanySettingsService);
  readonly unitsDirty = signal(false);
  private readonly unitsSelection = signal<UpdateCompanyUnits | null>(null);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sanitizer = inject(DomSanitizer);
  private previewRequest?: Subscription;
  private previewBlobUrl: string | null = null;
  readonly previewVisible = signal(false);
  readonly previewLoading = signal(false);
  readonly previewUrl = signal<SafeResourceUrl | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal(false);
  readonly removeLogo = signal(false);
  readonly logoOptimizing = signal(false);
  readonly pdfLogoOptimizing = signal(false);
  readonly removePdfLogo = signal(false);
  readonly pdfPhoto = new FormControl<File | null>(null);
  readonly photo = new FormControl<File | null>(null);
  private readonly photoFile = toSignal(this.photo.valueChanges, {
    initialValue: this.photo.value,
  });
  private readonly pdfPhotoFile = toSignal(this.pdfPhoto.valueChanges, {
    initialValue: this.pdfPhoto.value,
  });
  readonly hasExternalChanges = computed(
    () =>
      !!this.photoFile() ||
      !!this.pdfPhotoFile() ||
      this.removeLogo() ||
      this.removePdfLogo() ||
      this.unitsDirty(),
  );
  readonly fields = [
    { key: 'legalName', label: 'Razón social' },
    { key: 'tradeName', label: 'Nombre comercial' },
    { key: 'taxId', label: 'NIF / CIF' },
    { key: 'email', label: 'Correo electrónico' },
    { key: 'phone', label: 'Teléfono' },
    { key: 'website', label: 'Sitio web' },
  ];
  readonly addressFields = [
    { key: 'street', label: 'Calle y número' },
    { key: 'city', label: 'Ciudad' },
    { key: 'region', label: 'Provincia o región' },
    { key: 'country', label: 'País' },
    { key: 'postalCode', label: 'Código postal' },
  ];
  readonly form = new FormGroup({
    legalName: new FormControl('', [
      Validators.required,
      Validators.pattern(/\S/),
      Validators.maxLength(200),
    ]),
    tradeName: new FormControl('', Validators.maxLength(200)),
    taxId: new FormControl('', Validators.maxLength(50)),
    email: new FormControl('', [Validators.email, Validators.maxLength(254)]),
    phone: new FormControl('', Validators.maxLength(30)),
    website: new FormControl('', Validators.maxLength(255)),
    street: new FormControl('', Validators.maxLength(200)),
    city: new FormControl('', Validators.maxLength(100)),
    region: new FormControl('', Validators.maxLength(100)),
    country: new FormControl('', Validators.maxLength(100)),
    postalCode: new FormControl('', Validators.maxLength(20)),
    unitsEnabled: new FormControl(true, { nonNullable: true }),
    sellByLotEnabled: new FormControl(true, { nonNullable: true }),
  });
  readonly unitsEnabled = toSignal(this.form.controls.unitsEnabled.valueChanges, {
    initialValue: true,
  });
  readonly sellByLotEnabled = toSignal(this.form.controls.sellByLotEnabled.valueChanges, {
    initialValue: true,
  });
  constructor() {
    this.load();
    this.loadSettings();
    this.destroyRef.onDestroy(() => this.closePreview());
  }
  control(key: string): FormControl {
    return this.form.get(key) as FormControl;
  }
  load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.service
      .load()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (company) => {
          this.form.patchValue({ ...company, ...company.address });
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.error.set(true);
        },
      });
  }
  loadSettings(): void {
    this.companySettings
      .load()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (settings) => {
          this.form.patchValue({
            unitsEnabled: settings.unitsEnabled,
            sellByLotEnabled: settings.sellByLotEnabled,
          });
        },
        error: () => undefined,
      });
  }

  onUnitsSelectionChange(selection: UpdateCompanyUnits): void {
    this.unitsSelection.set(selection);
  }

  save(): void {
    if (this.saving() || this.logoOptimizing() || this.pdfLogoOptimizing() || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const clean = (value: string | null) => value?.trim() || null;
    this.saving.set(true);
    this.service
      .update({
        legalName: v.legalName!.trim(),
        tradeName: clean(v.tradeName),
        taxId: clean(v.taxId),
        email: clean(v.email),
        phone: clean(v.phone),
        website: clean(v.website),
        address: {
          street: clean(v.street),
          city: clean(v.city),
          region: clean(v.region),
          country: clean(v.country),
          postalCode: clean(v.postalCode),
        },
      })
      .pipe(
        switchMap((company) =>
          this.photo.value
            ? this.service.upload(this.photo.value)
            : this.removeLogo()
              ? this.service.removeLogo()
              : of(company),
        ),
        switchMap((company) =>
          this.pdfPhoto.value
            ? this.service.uploadPdfLogo(this.pdfPhoto.value)
            : this.removePdfLogo()
              ? this.service.removePdfLogo()
              : of(company),
        ),
        switchMap((company) => {
          const units = this.unitsSelection();
          if (!units || !this.unitsDirty()) return of(company);
          return this.unitsService.update(units).pipe(map(() => company));
        }),
        switchMap((company) => {
          const raw = this.form.getRawValue();
          return this.companySettings
            .update({
              unitsEnabled: raw.unitsEnabled,
              sellByLotEnabled: raw.sellByLotEnabled,
            })
            .pipe(map(() => company));
        }),
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.photo.reset();
          this.pdfPhoto.reset();
          this.removePdfLogo.set(false);
          this.removeLogo.set(false);
          this.unitsDirty.set(false);
          this.unitsSelection.set(null);
          void this.router.navigate(['/platform/company']);
          this.messages.add({
            severity: 'success',
            summary: 'Empresa actualizada',
            detail: 'La información y los logotipos se han guardado.',
          });
        },
        error: () =>
          this.messages.add({
            severity: 'error',
            summary: 'No se pudo completar el guardado',
            detail:
              'Revisa los datos. Si la información ya se guardó, puedes reintentar la imagen.',
          }),
      });
  }
  previewPdf(): void {
    if (this.previewLoading() || this.saving() || this.logoOptimizing() || this.pdfLogoOptimizing())
      return;
    this.closePreview();
    this.previewVisible.set(true);
    this.previewLoading.set(true);
    this.previewRequest = this.service
      .previewPdfLogo({
        file: this.pdfPhoto.value,
        companyLogo: this.photo.value,
        removePdfLogo: this.removePdfLogo(),
        removeLogo: this.removeLogo(),
      })
      .pipe(
        finalize(() => this.previewLoading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (blob) => {
          this.previewBlobUrl = URL.createObjectURL(blob);
          this.previewUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.previewBlobUrl));
        },
        error: (error: HttpErrorResponse) => {
          this.closePreview();
          this.messages.add({
            severity: 'error',
            summary: 'No se pudo generar la vista previa',
            detail:
              error.status === 400
                ? 'Usa una imagen PNG o JPG válida. Los cambios no se han guardado.'
                : 'Revisa las imágenes y vuelve a intentarlo. Los cambios no se han guardado.',
          });
        },
      });
  }
  closePreview(): void {
    this.previewRequest?.unsubscribe();
    this.previewRequest = undefined;
    this.previewVisible.set(false);
    this.previewLoading.set(false);
    this.previewUrl.set(null);
    if (this.previewBlobUrl) URL.revokeObjectURL(this.previewBlobUrl);
    this.previewBlobUrl = null;
  }
  cancel(): void {
    this.navigationHistory.back(['/platform/company']);
  }
}
