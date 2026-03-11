import { Injectable } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(private auth: AuthService, private router: Router) {}
  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const t = this.auth.token;
    const r = t ? req.clone({ setHeaders: { Authorization: 'Bearer ' + t } }) : req;
    return next.handle(r).pipe(
      catchError((e: HttpErrorResponse) => {
        if (e.status === 401 && t) { this.auth.clear(); this.router.navigateByUrl('/login'); }
        return throwError(() => e);
      })
    );
  }
}
