import { Component } from '@angular/core';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-navbar',
  template: `
    <div class="nav">
      <a class="logo" routerLink="/">Barber<span>Flow</span></a>
      <div class="right">
        <ng-container *ngIf="auth.user as u; else guest">
          <span>{{ u.name }}</span>
          <button class="btn ghost" (click)="auth.logout()">Logout</button>
        </ng-container>
        <ng-template #guest><a routerLink="/login" style="color:#f1ede4">Login</a></ng-template>
      </div>
    </div>`,
})
export class NavbarComponent { constructor(public auth: AuthService) {} }
