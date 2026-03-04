import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ShopCard } from '../../core/models';

@Component({
  selector: 'app-customer',
  template: `
    <div class="wrap">
      <h1 style="margin:0">Hello, {{ auth.user?.name }} 👋</h1>
      <p class="muted">Barber shops nearest to you{{ auth.user?.city ? ' (' + auth.user?.address + ')' : '' }}.</p>
      <div class="row">
        <input [(ngModel)]="q" (ngModelChange)="load()" placeholder="Search by shop name, city or area">
        <button class="btn" (click)="nearMe()">{{ pos ? '📍 Using current location' : '📍 Use current location' }}</button>
      </div>
      <div class="grid">
        <a class="card shop" *ngFor="let s of shops; let i = index" [routerLink]="['/shop', s.id]" style="color:inherit">
          <h3>{{ s.name }}<span class="badge" *ngIf="i === 0 && s.distanceKm !== null && !q">Nearest</span></h3>
          <div class="muted">{{ s.address }}, {{ s.city }}</div>
          <span class="pill">🕘 {{ s.openHours }}</span>
          <span class="pill" *ngIf="s.distanceKm !== null">📍 {{ s.distanceKm }} km away</span>
        </a>
      </div>
      <p class="muted" *ngIf="loaded && !shops.length">No shops found.</p>
    </div>`,
})
export class CustomerComponent implements OnInit {
  q = ''; shops: ShopCard[] = []; loaded = false; pos: { lat: number; lng: number } | null = null;
  constructor(public auth: AuthService, private api: ApiService) {}
  // The server sorts by distance from the customer's saved signup location by default.
  ngOnInit(): void { this.load(); }
  load(): void { this.api.shops(this.q, this.pos).subscribe((r) => { this.shops = r.shops; this.loaded = true; }); }
  nearMe(): void {
    navigator.geolocation?.getCurrentPosition(
      (p) => { this.pos = { lat: p.coords.latitude, lng: p.coords.longitude }; this.load(); },
      () => alert('Location permission denied'));
  }
}
