import { TranslatePipe } from '@core/i18n/translate.pipe';
import { PermissionDirective } from '@features/platform/auth/authorization/directives/permission.directive';
import {
  Component,
  input,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  effect,
} from '@angular/core';
import { ReactiveFormsModule, FormGroup, FormArray, FormBuilder, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CheckboxModule } from 'primeng/checkbox';
import { ListSectionComponent } from '@core/forms/components';
import { SupplierValidators } from '@features/partners/suppliers/validators/supplier.validators';

@Component({
  selector: 'app-supplier-addresses-section',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    PermissionDirective,
    CommonModule,
    ReactiveFormsModule,
    ListSectionComponent,
    ButtonModule,
    InputTextModule,
    CheckboxModule,
  ],
  templateUrl: './supplier-addresses-section.component.html',
})
export class SupplierAddressesSectionComponent {
  form = input.required<FormGroup>();

  private fb = inject(FormBuilder);
  private cdr = inject(ChangeDetectorRef);

  constructor() {
    effect(() => {
      const form = this.form();
      const addressesArray = form.get('addresses') as FormArray;
      addressesArray.valueChanges.subscribe(() => this.cdr.markForCheck());
    });
  }

  get addressesArray(): FormArray {
    return this.form().get('addresses') as FormArray;
  }

  addressGroup(index: number): FormGroup {
    return this.addressesArray.at(index) as FormGroup;
  }

  addAddress(): void {
    this.form().markAsDirty();
    this.addressesArray.push(
      this.fb.group({
        address: ['', [Validators.required, SupplierValidators.address()]],
        billing: [this.addressesArray.length === 0],
        active: [true],
      }),
    );
  }

  removeAddress(index: number): void {
    this.form().markAsDirty();
    this.addressesArray.removeAt(index);
  }

  onBillingChange(index: number): void {
    const isBilling = this.addressGroup(index).get('billing')?.value;
    if (isBilling) {
      this.addressesArray.controls.forEach((ctrl, i) => {
        if (i !== index) {
          ctrl.get('billing')?.setValue(false, { emitEvent: false });
        }
      });
    }
  }
}
