import { TranslatePipe } from '@core/i18n/translate.pipe';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-text-input',
  standalone: true,
  imports: [TranslatePipe, ReactiveFormsModule, InputTextModule, PasswordModule],
  templateUrl: './text-input.component.html',
})
export class TextInputComponent {
  control = input.required<FormControl>();
  label = input.required<string>();
  placeholder = input<string>('');
  errorMessage = input<string>('');
  variant = input<'text' | 'password'>('text');
  readonly = input<boolean>(false);
  required = input<boolean>(false);
  containerClass = input<string>('');

  readonly isRequired = computed(
    () => this.required() || this.control().hasValidator(Validators.required),
  );
}
