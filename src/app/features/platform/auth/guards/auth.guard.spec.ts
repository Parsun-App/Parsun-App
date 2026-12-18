import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { authGuard } from '@features/platform/auth/guards/auth.guard';
import { AuthService } from '@features/platform/auth/services/application/auth-application.service';
import { firstValueFrom, isObservable, of, throwError } from 'rxjs';
import { vi, describe, it, expect, beforeEach } from 'vitest';

describe('authGuard', () => {
  const authServiceMock = {
    isAuthenticated: vi.fn(),
    ensureAccess: vi.fn(),
    clearAuthState: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    authServiceMock.isAuthenticated.mockReturnValue(true);
    authServiceMock.ensureAccess.mockReturnValue(of({}));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: authServiceMock }],
    });
  });

  async function runGuard() {
    const result = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
    return isObservable(result) ? firstValueFrom(result) : result;
  }

  it('allows activation when the user has authenticated access', async () => {
    expect(await runGuard()).toBe(true);
    expect(authServiceMock.ensureAccess).toHaveBeenCalled();
  });

  it('redirects to login when the user is not authenticated', async () => {
    authServiceMock.isAuthenticated.mockReturnValue(false);
    const result = await runGuard();
    expect(TestBed.inject(Router).serializeUrl(result as never)).toBe('/platform/auth/login');
    expect(authServiceMock.ensureAccess).not.toHaveBeenCalled();
  });

  it('redirects to login and clears state when the session cannot be validated', async () => {
    authServiceMock.ensureAccess.mockReturnValue(throwError(() => new Error('expired')));
    const result = await runGuard();
    expect(TestBed.inject(Router).serializeUrl(result as never)).toBe('/platform/auth/login');
    expect(authServiceMock.clearAuthState).toHaveBeenCalled();
  });

  it('redirects to login when no access is returned', async () => {
    authServiceMock.ensureAccess.mockReturnValue(of(null));
    const result = await runGuard();
    expect(TestBed.inject(Router).serializeUrl(result as never)).toBe('/platform/auth/login');
  });
});
