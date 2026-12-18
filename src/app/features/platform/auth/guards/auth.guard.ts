import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { Observable, catchError, map, of } from 'rxjs';
import { AuthService } from '@features/platform/auth/services/application/auth-application.service';

export const authGuard: CanActivateFn = (): Observable<boolean | UrlTree> => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const loginTree = () => router.createUrlTree(['/platform/auth/login']);

  if (!authService.isAuthenticated()) return of(loginTree());

  return authService.ensureAccess().pipe(
    map((access) => (access ? true : loginTree())),
    catchError(() => {
      authService.clearAuthState();
      return of(loginTree());
    }),
  );
};
