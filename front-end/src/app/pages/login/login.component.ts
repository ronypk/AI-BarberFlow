import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { errMsg } from '../../core/guards';

@Component({
  selector: 'app-login',
  template: `
    <div class="auth card">
      <h2 style="margin-top:0">Log in</h2>
      <form (ngSubmit)="submit()">
        <label>Email</label><input name="email" type="email" [(ngModel)]="email" required>
        <label>Password</label><input name="password" type="password" [(ngModel)]="password" required>
        <div class="err">{{ error }}</div>
        <button class="btn" style="width:100%;margin-top:8px" [disabled]="busy">Log in</button>
      </form>
      <p class="muted">New here? <a routerLink="/signup" [queryParams]="{ role: 'customer' }">Customer sign up</a> ·
        <a routerLink="/signup" [queryParams]="{ role: 'owner' }">Shop sign up</a></p>
    </div>`,
})
export class LoginComponent {
  email = ''; password = ''; error = ''; busy = false;
  constructor(private auth: AuthService, private router: Router) {}
  submit(): void {
    this.busy = true; this.error = '';
    this.auth.login({ email: this.email, password: this.password }).subscribe({
      next: (r) => this.router.navigateByUrl(this.auth.home(r.user)),
      error: (e) => { this.error = errMsg(e); this.busy = false; },
    });
  }
}
