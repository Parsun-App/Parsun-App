import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { ActionDialogService } from '@shared/services/action-dialog.service';
import { PurchaseApiService } from '@features/procurement/purchases/services/api/purchase-api.service';
import { PurchaseDetails } from '@features/procurement/purchases/models/interfaces/purchase-details.interface';
import { PurchaseReturnFormDialogComponent } from '@features/procurement/purchases/components/purchase-return-form-dialog/purchase-return-form-dialog.component';

@Component({
  selector: 'app-purchase-return-dialog-wrapper',
  standalone: true,
  imports: [PurchaseReturnFormDialogComponent],
  templateUrl: './purchase-return-dialog-wrapper.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PurchaseReturnDialogWrapperComponent implements OnInit {
  readonly recordId = input.required<string>();
  private readonly purchaseApi = inject(PurchaseApiService);
  private readonly dialogs = inject(ActionDialogService);
  private readonly messages = inject(MessageService);

  readonly purchase = signal<PurchaseDetails | null>(null);
  readonly visible = signal(true);

  ngOnInit(): void {
    this.purchaseApi.getById(this.recordId()).subscribe({
      next: (details) => this.purchase.set(details),
      error: () => {
        this.messages.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo cargar la compra para registrar la devolución.',
          life: 5000,
        });
        this.close();
      },
    });
  }

  onConfirmed(): void {
    this.close();
  }

  close(): void {
    this.visible.set(false);
    this.dialogs.close();
  }
}
