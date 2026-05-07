import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { AuthResponse, User } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  constructor(private http: HttpClient, private router: Router) {}

  get token(): string | null { try { return localStorage.getItem('bf_token'); } catch { return null; } }
  get user(): User | null { try { return JSON.parse(localStorage.getItem('bf_user') || 'null'); } catch { return null; } }
  get loggedIn(): boolean { return !!this.token && !!this.user; }

  home(u: User | null = this.user): string { return u?.role === 'owner' ? '/owner' : u?.role === 'barber' ? '/barber' : '/customer'; }

  login(body: { email: string; password: string }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/login', body).pipe(tap((r) => this.save(r)));
  }
  signup(body: Record<string, unknown>): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/signup', body).pipe(tap((r) => this.save(r)));
  }
  logout(): void { this.clear(); this.router.navigateByUrl('/'); }
  clear(): void { try { localStorage.removeItem('bf_token'); localStorage.removeItem('bf_user'); } catch {} }
  private save(r: AuthResponse): void {
    try { localStorage.setItem('bf_token', r.token); localStorage.setItem('bf_user', JSON.stringify(r.user)); } catch {}
  }
}
