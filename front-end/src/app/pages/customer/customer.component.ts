import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { NearbyBarber, ShopCard } from '../../core/models';

@Component({
  selector: 'app-customer',
  templateUrl: './customer.component.html',
  styleUrls: ['./customer.component.css'],
})
export class CustomerComponent implements OnInit {
  q = ''; shops: ShopCard[] = []; barbers: NearbyBarber[] = []; loaded = false; pos: { lat: number; lng: number } | null = null;
  freeOnly = false;
  // Barber search (all shops, nearest first)
  bq = ''; results: NearbyBarber[] = []; searching = false;
  private searchTimer: any;
  constructor(public auth: AuthService, private api: ApiService) {}
  // The server sorts by distance from the customer's saved signup location by default.
  ngOnInit(): void { this.load(); }
  load(): void {
    this.api.shops(this.q, this.pos).subscribe((r) => { this.shops = r.shops; this.barbers = r.barbers ?? []; this.loaded = true; });
  }
  nearMe(): void {
    navigator.geolocation?.getCurrentPosition(
      (p) => { this.pos = { lat: p.coords.latitude, lng: p.coords.longitude }; this.load(); if (this.bq.trim()) this.searchBarbers(); },
      () => alert('Location permission denied'));
  }

  searchBarbers(): void {
    clearTimeout(this.searchTimer);
    const q = this.bq.trim();
    if (!q) { this.results = []; this.searching = false; return; }
    this.searching = true;
    this.searchTimer = setTimeout(() => {
      this.api.searchBarbers(q, this.pos).subscribe({
        next: (r) => { if (this.bq.trim() === q) { this.results = r.barbers; this.searching = false; } },
        error: () => (this.searching = false),
      });
    }, 250);
  }

  get shopCount(): number { return new Set(this.barbers.map((b) => b.shopId)).size; }
  /** Available barbers first, then on break, then fully booked / off; nearest first within each. */
  get visibleBarbers(): NearbyBarber[] {
    const rank = { available: 0, break: 1, full: 2, off: 3 };
    const list = (this.bq.trim() ? this.results : this.barbers)
      .filter((b) => !this.freeOnly || b.status === 'available' || b.status === 'break');
    if (this.bq.trim()) return list; // search results stay nearest-first
    return list
      .map((b, i) => ({ b, i }))
      .sort((x, y) => rank[x.b.status] - rank[y.b.status] || x.i - y.i)
      .map((x) => x.b);
  }
  statusText(b: NearbyBarber): string {
    return { available: 'Available', break: 'On break', full: 'Full today', off: 'Off today' }[b.status];
  }
  initials(name: string): string { return name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); }
}
