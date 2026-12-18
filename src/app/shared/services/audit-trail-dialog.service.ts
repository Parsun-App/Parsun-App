import { Injectable, inject, signal } from '@angular/core';
import { AuthorizationService } from '@features/platform/auth/authorization/services/authorization.service';
import { AuditTrailRequest } from '@features/platform/audit/models';
import { AuditPermission } from '@features/platform/audit/permissions';

export type { AuditTrailRequest } from '@features/platform/audit/models';

@Injectable({ providedIn: 'root' })
export class AuditTrailDialogService {
  private readonly authorization = inject(AuthorizationService);
  readonly request = signal<AuditTrailRequest | null>(null);

  open(request: AuditTrailRequest): void {
    if (!this.authorization.can(AuditPermission.VIEW_LIST)) return;
    this.request.set(request);
  }

  close(): void {
    this.request.set(null);
  }
}
