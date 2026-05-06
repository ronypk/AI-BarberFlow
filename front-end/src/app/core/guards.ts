import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { Role } from './models';

export const roleGuard = (role: Role): CanActivateFn => () => {
  const auth = inject(AuthService), router = inject(Router);
  if (!auth.loggedIn) return router.parseUrl('/login');
  return auth.user!.role === role ? true : router.parseUrl(auth.home());
};
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService), router = inject(Router);
  return auth.loggedIn ? router.parseUrl(auth.home()) : true;
};
export const errMsg = (e: any): string => {
  if (e?.error?.error) return e.error.error;                       // message sent by our API
  if (e?.status === 0 || e?.status === 504) return 'Cannot reach the server. Please make sure the backend is running.';
  if (e?.status === 404) return 'This feature is not available on the server yet. Please restart the backend server.';
  return 'Something went wrong. Please try again.';
};
