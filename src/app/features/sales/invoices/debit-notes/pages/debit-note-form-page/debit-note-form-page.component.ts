import { TranslationService } from '@core/i18n/translation.service';
import { requiredFieldsMessage } from '@core/forms/utils/required-fields';
import { LanguageService } from '@core/i18n/language.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { NavigationHistoryService } from '@core/navigation/navigation-history.service';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { InputNumberModule } from 'primeng/inputnumber';
import { MessageService } from 'primeng/api';
import { FormContainerComponent } from '@core/forms/components/cards/form-container/form-container.component';
import { FormHeaderComponent } from '@core/forms/components/headers/form-header/form-header.component';

import { FormActionsComponent } from '@core/forms/components/headers/form-actions/form-actions.component';
import { DebitNoteApplicationService } from '@features/sales/invoices/debit-notes/services/application/debit-note-application.service';
import { CustomerList } from '@features/partners/customers/models/interfaces/customer-list.interface';
import { InvoiceList } from '@features/sales/invoices/invoices/models/interfaces/invoice-list.interface';
import { RecordSelectionService } from '@core/layouts/services/record-selection.service';

import { PanelCardComponent } from '@shared/components/ui/panel-card/panel-card.component';
import { PickerTriggerComponent } from '@shared/components/ui/picker-trigger/picker-trigger.component';
@Component({
  selector: 'app-debit-note-form-page',
  standalone: true,
  imports: [
    PickerTriggerComponent,
    PanelCardComponent,
    TranslatePipe,
    ReactiveFormsModule,
    FormsModule,
    ButtonModule,
    TextareaModule,
    InputNumberModule,
    CommonModule,
    FormContainerComponent,
    FormHeaderComponent,
    FormActionsComponent,
  ],
  templateUrl: './debit-note-form-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DebitNoteFormPageComponent implements OnInit {
  private readonly translations = inject(TranslationService);
  readonly locale = inject(LanguageService).locale;

  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(DebitNoteApplicationService);
  private readonly messageService = inject(MessageService);
  private readonly selection = inject(RecordSelectionService);

  readonly isSubmitting = signal<boolean>(false);
  readonly selectedCustomer = signal<CustomerList | null>(null);
  readonly selectedCustomerLabel = signal<{ alias: string; legalName: string } | null>(null);
  readonly selectedInvoice = signal<InvoiceList | null>(null);

  readonly selectedCustomerId = computed(() => this.selectedCustomer()?.id ?? null);

  readonly submitTooltip = signal('');

  private readonly FIELD_LABELS: Record<string, string> = {
    customerId: 'shared.fields.customer',
    invoiceId: 'shared.fields.invoice',
    amount: 'shared.fields.amount',
    reason: 'shared.fields.reason',
  };

  readonly form = this.fb.group({
    customerId: ['', [Validators.required]],
    invoiceId: ['', [Validators.required]],
    amount: [0, [Validators.required, Validators.min(0.01)]],
    reason: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.form.statusChanges.subscribe(() => this.updateSubmitTooltip());
    this.updateSubmitTooltip();
  }

  private updateSubmitTooltip(): void {
    const invalid = Object.entries(this.FIELD_LABELS)
      .filter(([key]) => this.form.get(key)?.invalid)
      .map(([, label]) => label);
    this.submitTooltip.set(requiredFieldsMessage(this.translations, invalid));
  }

  openPicker(): void {
    this.selection.open('/partners/customers', {
      title: 'shared.customer',
      onConfirm: (items) => {
        const customer = items[0]?.data as CustomerList | undefined;
        if (customer) this.onCustomerSelected(customer);
      },
    });
  }

  openInvoicePicker(): void {
    this.selection.open('/sales/invoices', {
      title: 'shared.invoice',
      onConfirm: (items) => {
        const invoice = items[0]?.data as InvoiceList | undefined;
        if (invoice) this.onInvoiceSelected(invoice);
      },
    });
  }

  onCustomerSelected(customer: CustomerList): void {
    this.selectedCustomer.set(customer);
    this.selectedCustomerLabel.set({ alias: customer.alias, legalName: customer.legalName });
    this.form.patchValue({ customerId: customer.id });
  }

  onInvoiceSelected(invoice: InvoiceList): void {
    this.selectedInvoice.set(invoice);
    this.form.patchValue({ invoiceId: invoice.id });
    if (!this.selectedCustomer()) {
      this.selectedCustomer.set({
        id: invoice.customerId,
        alias: invoice.customerName,
        legalName: '',
      } as CustomerList);
      this.selectedCustomerLabel.set({ alias: invoice.customerName, legalName: '' });
      this.form.patchValue({ customerId: invoice.customerId });
    }
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: 'Formulario incompleto',
        detail: 'Revise los campos requeridos antes de continuar.',
        life: 5000,
      });
      return;
    }

    this.isSubmitting.set(true);

    const formValue = this.form.value;

    this.service
      .createDebitNote({
        customerId: formValue.customerId ?? '',
        invoiceId: formValue.invoiceId ?? '',
        amount: formValue.amount ?? 0,
        reason: formValue.reason ?? '',
      })
      .subscribe({
        next: (created) => {
          this.isSubmitting.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Éxito',
            detail: 'Nota de débito creada exitosamente',
            life: 3000,
          });
          this.router.navigate(['/sales/debit-notes', created.id]);
        },
        error: (err: { error?: { message?: string } }) => {
          this.isSubmitting.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Error al crear la nota de débito',
            life: 5000,
          });
        },
      });
  }

  cancel(): void {
    this.navigationHistory.back(['/sales/debit-notes']);
  }
}
