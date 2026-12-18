import { TranslatePipe } from '@core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, input, inject } from '@angular/core';
import {
  ReactiveFormsModule,
  FormGroup,
  FormArray,
  FormControl,
  FormBuilder,
  Validators,
} from '@angular/forms';
import { ListSectionComponent, ListItemComponent } from '@core/forms/components';
import { CustomerValidators } from '@features/partners/customers/validators/customer.validators';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-customer-contact-section',
  standalone: true,
  imports: [TranslatePipe, ReactiveFormsModule, ListSectionComponent, ListItemComponent],
  templateUrl: './customer-contact-section.component.html',
})
export class CustomerContactSectionComponent {
  form = input.required<FormGroup>();

  private fb = inject(FormBuilder);

  get emailsArray(): FormArray {
    return this.form().get('emails') as FormArray;
  }

  get phonesArray(): FormArray {
    return this.form().get('phones') as FormArray;
  }

  emailControl(index: number): FormControl {
    return this.emailsArray.at(index) as FormControl;
  }

  phoneControl(index: number): FormControl {
    return this.phonesArray.at(index) as FormControl;
  }

  addEmail(): void {
    this.form().markAsDirty();
    this.emailsArray.push(this.fb.control('', [Validators.required, CustomerValidators.email()]));
  }

  removeEmail(index: number): void {
    this.form().markAsDirty();
    this.emailsArray.removeAt(index);
  }

  addPhone(): void {
    this.form().markAsDirty();
    this.phonesArray.push(
      this.fb.control('', [Validators.required, CustomerValidators.phoneNumber()]),
    );
  }

  removePhone(index: number): void {
    this.form().markAsDirty();
    this.phonesArray.removeAt(index);
  }
}
