import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { errMsg } from '../../core/guards';

@Component({
  selector: 'app-signup',
  template: `
    <div class="auth card">
      <h2 style="margin-top:0">Create account</h2>
      <div class="tabs">
        <button type="button" class="btn ghost" [class.on]="role === 'customer'" (click)="role = 'customer'">Customer</button>
        <button type="button" class="btn ghost" [class.on]="role === 'owner'" (click)="role = 'owner'">Shop Owner</button>
      </div>
      <form (ngSubmit)="submit()">
        <label>Full name</label><input name="name" [(ngModel)]="f.name" required>
        <label>Email</label><input name="email" type="email" [(ngModel)]="f.email" required>
        <label>Phone</label><input name="phone" [(ngModel)]="f.phone">
        <label>Password (min 6)</label><input name="password" type="password" minlength="6" [(ngModel)]="f.password" required>
        <ng-container *ngIf="role === 'owner'">
          <label>Shop name</label><input name="shopName" [(ngModel)]="f.shopName" required>
          <label>Opening hours</label><input name="openHours" placeholder="10:00 AM - 9:00 PM" [(ngModel)]="f.openHours">
          <label>About the shop</label><textarea name="description" rows="2" [(ngModel)]="f.description"></textarea>
        </ng-container>
        <label>{{ role === 'owner' ? 'Shop address' : 'Your address' }}</label><input name="address" [(ngModel)]="f.address" required>
        <label>District / City</label><input name="city" placeholder="e.g. Dhaka, Rajshahi" [(ngModel)]="f.city" required>
        <label>Map location (required)</label>
        <app-map-picker (picked)="f.lat = $event.lat; f.lng = $event.lng"></app-map-picker>
        <div class="err">{{ error }}</div>
        <button class="btn" style="width:100%;margin-top:8px" [disabled]="busy">Sign up</button>
      </form>
      <p class="muted">Already have an account? <a routerLink="/login">Log in</a></p>
    </div>`,
})
export class SignupComponent {
  role: 'customer' | 'owner';
  f: any = { name: '', email: '', phone: '', password: '', shopName: '', address: '', city: '', openHours: '', description: '', lat: '', lng: '' };
  error = ''; busy = false;
  constructor(route: ActivatedRoute, private auth: AuthService, private router: Router) {
    this.role = route.snapshot.queryParamMap.get('role') === 'owner' ? 'owner' : 'customer';
  }
  submit(): void {
    if (!this.f.lat || !this.f.lng) { this.error = 'Please pick your location on the map.'; return; }
    this.busy = true; this.error = '';
    this.auth.signup({ ...this.f, role: this.role }).subscribe({
      next: (r) => this.router.navigateByUrl(this.auth.home(r.user)),
      error: (e) => { this.error = errMsg(e); this.busy = false; },
    });
  }
}
