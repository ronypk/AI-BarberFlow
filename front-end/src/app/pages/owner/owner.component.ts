import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { BookingRow, OwnerDashboard, OwnerSetup } from '../../core/models';
import { localDate } from '../../shared/dates';

type Tab = 'overview' | 'board' | 'employees' | 'services' | 'schedule';
type Filter = 'today' | 'upcoming' | 'past' | 'cancelled' | 'all';

@Component({
  selector: 'app-owner',
  templateUrl: './owner.component.html',
  styleUrls: ['./owner.component.css'],
})
export class OwnerComponent implements OnInit {
  d: OwnerDashboard | null = null;
  setup: OwnerSetup | null = null;
  q = ''; bq = '';
  tab: Tab = 'overview';
  tabs: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'board', label: 'Staff schedule' },
    { id: 'employees', label: 'Employees' },
    { id: 'services', label: 'Services' },
    { id: 'schedule', label: 'Shop hours & off days' },
  ];
  filter: Filter = 'today';
  filters: { id: Filter; label: string }[] = [
    { id: 'today', label: 'Today' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'past', label: 'Past' },
    { id: 'cancelled', label: 'Cancelled' },
    { id: 'all', label: 'All' },
  ];
  today = localDate();

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    try { const t = localStorage.getItem('bf_owner_tab') as Tab | null; if (t && this.tabs.some((x) => x.id === t)) this.tab = t; } catch {}
    this.reload();
  }

  reload(): void {
    this.today = localDate();
    this.api.ownerDashboard().subscribe((d) => (this.d = d));
    this.api.ownerSetup().subscribe((s) => (this.setup = s));
  }

  go(t: Tab): void {
    this.tab = t;
    try { localStorage.setItem('bf_owner_tab', t); } catch {}
  }

  greeting(): string {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  }

  private startsAt(b: BookingRow): Date { return new Date(`${b.date}T${b.time}:00`); }

  /** Today's appointments that haven't started yet. */
  upNext(): BookingRow[] {
    const now = new Date();
    return (this.d?.bookings ?? []).filter((b) => b.date === this.today && b.status === 'booked' && this.startsAt(b) >= now).slice(0, 5);
  }

  filteredBookings(): BookingRow[] {
    const now = new Date(), q = this.bq.toLowerCase();
    let list = (this.d?.bookings ?? []).filter((b) => {
      switch (this.filter) {
        case 'today': return b.date === this.today && b.status !== 'cancelled';
        case 'upcoming': return b.status === 'booked' && this.startsAt(b) >= now;
        case 'past': return b.status !== 'cancelled' && this.startsAt(b) < now;
        case 'cancelled': return b.status === 'cancelled';
        default: return true;
      }
    });
    if (q) list = list.filter((b) => (b.customer + ' ' + b.barber + ' ' + b.services.join(' ')).toLowerCase().includes(q));
    // Past & cancelled read best newest-first.
    return this.filter === 'past' || this.filter === 'cancelled' || this.filter === 'all' ? [...list].reverse() : list;
  }

  statusLabel(b: BookingRow): string {
    if (b.status === 'booked') return this.startsAt(b) < new Date() ? 'Awaiting update' : 'Booked';
    return { completed: 'Completed', no_show: 'No-show', cancelled: 'Cancelled' }[b.status];
  }

  filtered() { const t = this.q.toLowerCase(); return (this.d?.customers ?? []).filter((c) => c.name.toLowerCase().includes(t)); }
}
