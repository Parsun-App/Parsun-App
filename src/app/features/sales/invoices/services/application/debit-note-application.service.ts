import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap, finalize } from 'rxjs';
import { PagedResponse } from '@shared/models/interfaces/paged-response.interface';
import {
  DebitNoteApiService,
  DebitNoteFilters,
} from '@features/sales/invoices/services/api/debit-note-api.service';
import { DebitNoteMapper } from '@features/sales/invoices/services/mappers/debit-note.mapper';
import {
  DebitNoteList,
  DebitNoteDetail,
  DebitNoteCreate,
} from '@features/sales/invoices/models/interfaces/debit-note.interface';

@Injectable({ providedIn: 'root' })
export class DebitNoteApplicationService {
  private readonly api = inject(DebitNoteApiService);

  readonly debitNotes = signal<DebitNoteList[]>([]);
  readonly currentDebitNote = signal<DebitNoteDetail | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly totalElements = signal(0);

  loadDebitNotes(
    invoiceId: string,
    filters?: DebitNoteFilters,
  ): Observable<PagedResponse<DebitNoteList>> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getAll(invoiceId, filters).pipe(
      tap({
        next: (response) => {
          this.debitNotes.set(response.content);
          this.totalElements.set(response.totalElements);
        },
        error: (err: Error) => this.error.set(err.message),
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  loadDebitNoteById(invoiceId: string, id: string): Observable<DebitNoteDetail> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.getById(invoiceId, id).pipe(
      tap({
        next: (debitNote) => this.currentDebitNote.set(debitNote),
        error: (err: Error) => this.error.set(err.message),
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  createDebitNote(invoiceId: string, data: DebitNoteCreate): Observable<DebitNoteDetail> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.create(invoiceId, data).pipe(
      tap({
        next: (debitNote) => {
          const listItem = DebitNoteMapper.toList(debitNote);
          this.debitNotes.update((current) => [listItem, ...current]);
        },
        error: (err: Error) => this.error.set(err.message),
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  deleteDebitNote(invoiceId: string, id: string): Observable<void> {
    this.loading.set(true);
    this.error.set(null);

    return this.api.delete(invoiceId, id).pipe(
      tap({
        next: () => {
          this.debitNotes.update((current) => current.filter((c) => c.id !== id));
          if (this.currentDebitNote()?.id === id) {
            this.currentDebitNote.set(null);
          }
        },
        error: (err: Error) => this.error.set(err.message),
      }),
      finalize(() => this.loading.set(false)),
    );
  }
}
