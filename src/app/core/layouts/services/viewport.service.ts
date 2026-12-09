import { Injectable, computed, signal } from '@angular/core';

const MOBILE_QUERY = '(max-width: 767px)';

@Injectable({ providedIn: 'root' })
export class ViewportService {
  private readonly mobile = signal(this.matches());
  readonly isMobile = this.mobile.asReadonly();
  readonly isDesktop = computed(() => !this.mobile());

  constructor() {
    if (typeof window === 'undefined') return;
    const query = window.matchMedia(MOBILE_QUERY);
    query.addEventListener('change', (event) => this.mobile.set(event.matches));
  }

  private matches(): boolean {
    return typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches;
  }
}
