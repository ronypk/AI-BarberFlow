import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { errMsg } from '../../core/guards';
import { ShopDetails } from '../../core/models';

@Component({
  selector: 'app-shop-details',
  template: `
    <div class="wrap">
      <a routerLink="/customer">← Back to shops</a>
      <div class="card" style="margin-top:12px">
        <p *ngIf="error">{{ error }}</p>
        <p *ngIf="!d && !error">Loading…</p>
        <ng-container *ngIf="d as x">
          <h1 style="margin:0">{{ x.shop.name }}</h1>
          <p class="muted">{{ x.shop.address }}, {{ x.shop.city }}</p>
          <p>{{ x.shop.description }}<span class="muted" *ngIf="!x.shop.description">No description yet.</span></p>
          <span class="pill">🕘 {{ x.shop.openHours }}</span>
          <span class="pill" *ngIf="x.shop.phone"> 📞 {{ x.shop.phone }}</span>
        </ng-container>
      </div>
      <ng-container *ngIf="d as x">
        <h2>Services</h2>
        <div class="card">
          <table *ngIf="x.services.length">
            <tr><th>Service</th><th>Duration</th><th>Price</th></tr>
            <tr *ngFor="let s of x.services"><td>{{ s.name }}</td><td>{{ s.duration }} min</td><td>৳{{ s.price }}</td></tr>
          </table>
          <span class="muted" *ngIf="!x.services.length">The shop has not added services yet.</span>
        </div>
        <h2>Barbers</h2>
        <div class="card">
          <span class="pill" *ngFor="let b of x.barbers" style="margin-right:6px">✂ {{ b.name }}</span>
          <span class="muted" *ngIf="!x.barbers.length">No barbers listed yet.</span>
        </div>
      </ng-container>
    </div>`,
})
export class ShopDetailsComponent implements OnInit {
  d: ShopDetails | null = null; error = '';
  constructor(private route: ActivatedRoute, private api: ApiService) {}
  ngOnInit(): void {
    this.api.shop(this.route.snapshot.paramMap.get('id')!).subscribe({
      next: (d) => (this.d = d), error: (e) => (this.error = errMsg(e)),
    });
  }
}
