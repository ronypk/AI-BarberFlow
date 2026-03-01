import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { OwnerDashboard } from '../../core/models';

@Component({
  selector: 'app-owner',
  template: `
    <div class="wrap" *ngIf="d as x">
      <h1 style="margin:0">{{ x.shop.name }}</h1>
      <p class="muted">{{ x.shop.address }}, {{ x.shop.city }}</p>
      <div class="stats">
        <div class="card stat"><b>{{ x.stats.customers }}</b><span>Customers</span></div>
        <div class="card stat"><b>{{ x.stats.appointments }}</b><span>Appointments</span></div>
        <div class="card stat"><b>{{ x.stats.employees }}</b><span>Employees</span></div>
        <div class="card stat"><b>{{ x.stats.services }}</b><span>Services</span></div>
      </div>
      <h2>Customers</h2>
      <div class="card">
        <div class="row" style="margin-top:0"><input [(ngModel)]="q" placeholder="Search customer name"></div>
        <table>
          <thead><tr><th>Name</th><th>Phone</th><th>Joined</th></tr></thead>
          <tbody>
            <tr *ngFor="let c of filtered()"><td>{{ c.name }}</td><td>{{ c.phone || '—' }}</td><td>{{ c.joinedAt | date: 'mediumDate' }}</td></tr>
            <tr *ngIf="!filtered().length"><td colspan="3" class="muted">No customers yet.</td></tr>
          </tbody>
        </table>
      </div>
    </div>`,
})
export class OwnerComponent implements OnInit {
  d: OwnerDashboard | null = null; q = '';
  constructor(private api: ApiService) {}
  ngOnInit(): void { this.api.ownerDashboard().subscribe((d) => (this.d = d)); }
  filtered() { const t = this.q.toLowerCase(); return (this.d?.customers ?? []).filter((c) => c.name.toLowerCase().includes(t)); }
}
