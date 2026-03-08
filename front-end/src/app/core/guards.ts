import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const roleGuard = (role: 'owner' | 'customer'): CanActivateFn => () => {
  const auth = inject(AuthService), router = inject(Router);
  if (!auth.loggedIn) return router.parseUrl('/login');
  return auth.user!.role === role ? true : router.parseUrl(auth.home());
};
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService), router = inject(Router);
  return auth.loggedIn ? router.parseUrl(auth.home()) : true;
};
export const errMsg = (e: any): string => e?.error?.error || 'Something went wrong';
