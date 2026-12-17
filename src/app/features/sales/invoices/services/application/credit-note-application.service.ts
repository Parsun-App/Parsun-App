import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap, finalize } from 'rxjs';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';
import {
  CreditNoteApiService,
  CreditNoteFilters,
} from '@features/sales/invoices/services/api/credit-note-api.service';
import { CreditNoteMapper } from '@features/sales/invoices/services/mappers/credit-note.mapper';
import {
  CreditNoteList,
  CreditNoteDetail,
  CreditNoteCreate,
} from '@features/sales/invoices/models/interfaces/credit-note.interface';

@Injectable({ providedIn: 'root' })
export class CreditNoteApplicationService {
  private readonly api = inject(CreditNoteApiService);

  readonly creditNotes = signal<CreditNoteList[]>([]);
  readonly currentCreditNote = signal<CreditNoteDetail | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly totalElements = signal(0);

  loadCreditNotes(
    invoiceId: string,
    filters?: CreditNoteFilters,
  ): Observable<PagedResponse<CreditNoteList>> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getAll(invoiceId, filters).pipe(
      tap({
        next: (response) => {
          this.creditNotes.set(response.content);
          this.totalElements.set(response.totalElements);
        },
        error: (err: Error) => this.error.set(err.message),
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  loadCreditNoteById(invoiceId: string, id: string): Observable<CreditNoteDetail> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getById(invoiceId, id).pipe(
      tap({
        next: (creditNote) => this.currentCreditNote.set(creditNote),
        error: (err: Error) => this.error.set(err.message),
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  createCreditNote(invoiceId: string, data: CreditNoteCreate): Observable<CreditNoteDetail> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.create(invoiceId, data).pipe(
      tap({
        next: (creditNote) => {
          const listItem = CreditNoteMapper.toList(creditNote);
          this.creditNotes.update((current) => [listItem, ...current]);
        },
        error: (err: Error) => this.error.set(err.message),
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  deleteCreditNote(invoiceId: string, id: string): Observable<void> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.delete(invoiceId, id).pipe(
      tap({
        next: () => {
          this.creditNotes.update((current) => current.filter((c) => c.id !== id));
          if (this.currentCreditNote()?.id === id) {
            this.currentCreditNote.set(null);
          }
        },
        error: (err: Error) => this.error.set(err.message),
      }),
      finalize(() => this.loading.set(false)),
    );
  }
}
