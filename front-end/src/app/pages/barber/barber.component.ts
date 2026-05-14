import { Component, OnDestroy, OnInit } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { errMsg } from '../../core/guards';
import { BarberPanel, BookingStatus, BreakTime, PanelAppt } from '../../core/models';
import { localDate, WEEKDAYS } from '../../shared/dates';

type Tab = 'today' | 'upcoming' | 'completed' | 'reviews' | 'availability';

/** Each employee's own panel: their appointments, customer details, breaks and leave. */
@Component({
  selector: 'app-barber',
  templateUrl: './barber.component.html',
  styleUrls: ['./barber.component.css'],
})
export class BarberComponent implements OnInit, OnDestroy {
  p: BarberPanel | null = null; error = ''; notice = '';
  tab: Tab = 'today';
  q = '';
  openId: number | null = null;   // appointment whose customer details are expanded
  busyId: number | null = null; rowError: { id: number; msg: string } | null = null;
  breakBusy = false;

  // Availability editor
  breaks: BreakTime[] = []; offDates: string[] = []; newLeave = '';
  saving = false; availError = '';

  today = localDate();
  weekdays = WEEKDAYS;
  private timer: any;

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    try { const t = localStorage.getItem('bf_barber_tab') as Tab | null; if (t) this.tab = t; } catch {}
    this.load(true);
    // Keep "today" fresh while the panel stays open at the shop.
    this.timer = setInterval(() => this.load(false), 60000);
  }
  ngOnDestroy(): void { clearInterval(this.timer); }

  load(resetEditor: boolean): void {
    this.today = localDate();
    this.api.barberPanel().subscribe({
      next: (p) => {
        this.p = p; this.error = '';
        if (resetEditor) { this.breaks = [...p.barber.breaks]; this.offDates = [...p.barber.offDates]; }
      },
      error: (e) => (this.error = errMsg(e)),
    });
  }

  go(t: Tab): void { this.tab = t; this.notice = ''; try { localStorage.setItem('bf_barber_tab', t); } catch {} }

  greeting(): string {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  }
  initials(name: string): string { return name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); }

  /** The appointment happening right now, if any. */
  get current(): PanelAppt | null {
    const now = new Date();
    return this.p?.todayList.find((a) => a.status === 'booked'
      && new Date(`${a.date}T${a.time}:00`) <= now && new Date(`${a.date}T${a.endTime}:00`) > now) ?? null;
  }
  get next(): PanelAppt | null {
    const now = new Date();
    return this.p?.todayList.find((a) => a.status === 'booked' && new Date(`${a.date}T${a.time}:00`) > now) ?? null;
  }

  /** Upcoming bookings grouped by day. */
  get upcomingGroups(): { date: string; list: PanelAppt[] }[] {
    const map = new Map<string, PanelAppt[]>();
    for (const a of this.p?.upcoming ?? []) map.set(a.date, [...(map.get(a.date) ?? []), a]);
    return [...map].map(([date, list]) => ({ date, list }));
  }
  get completedFiltered(): PanelAppt[] {
    const q = this.q.trim().toLowerCase();
    const list = this.p?.completed ?? [];
    return q ? list.filter((a) => (a.customer.name + ' ' + a.customer.phone + ' ' + a.services.join(' ')).toLowerCase().includes(q)) : list;
  }

  statusLabel(a: PanelAppt): string {
    if (a.status === 'booked') return a.started ? 'Awaiting update' : 'Booked';
    return { completed: 'Completed', no_show: 'No-show', cancelled: 'Cancelled' }[a.status];
  }
  toggle(a: PanelAppt): void { this.openId = this.openId === a.id ? null : a.id; }

  setStatus(a: PanelAppt, status: BookingStatus): void {
    this.busyId = a.id; this.rowError = null;
    this.api.barberSetStatus(a.id, status).subscribe({
      next: () => { this.busyId = null; this.load(false); },
      error: (e) => { this.busyId = null; this.rowError = { id: a.id, msg: errMsg(e) }; },
    });
  }

  // ---- Break now ----
  takeBreak(minutes: number): void {
    this.breakBusy = true; this.notice = '';
    this.api.barberBreak(minutes).subscribe({
      next: (r) => {
        this.breakBusy = false;
        if (this.p) this.p.barber = r.barber;
        this.notice = !minutes ? 'Welcome back — customers can book you again.'
          : `On break until ${r.barber.breakUntil}. No new bookings until then.`
            + (r.bookingsDuringBreak ? ` Note: ${r.bookingsDuringBreak} existing booking(s) fall in this time.` : '');
        this.load(false);
      },
      error: (e) => { this.breakBusy = false; this.notice = errMsg(e); },
    });
  }

  // ---- Availability (daily breaks + leave dates) ----
  get upcomingLeave(): string[] { return this.offDates.filter((d) => d >= this.today); }
  addLeave(): void {
    if (!this.newLeave) return;
    this.offDates = [...new Set([...this.offDates, this.newLeave])].sort();
    this.newLeave = '';
  }
  removeLeave(d: string): void { this.offDates = this.offDates.filter((x) => x !== d); }
  get weeklyOff(): string { return (this.p?.barber.offWeekdays ?? []).map((d) => WEEKDAYS[d]).join(', '); }
  get dirty(): boolean {
    const b = this.p?.barber;
    return !!b && (JSON.stringify(b.breaks) !== JSON.stringify(this.breaks) || JSON.stringify(b.offDates) !== JSON.stringify(this.offDates));
  }
  saveAvailability(): void {
    this.saving = true; this.availError = ''; this.notice = '';
    this.api.barberAvailability({ breaks: this.breaks, offDates: this.offDates }).subscribe({
      next: (r) => {
        this.saving = false;
        if (this.p) this.p.barber = r.barber;
        this.breaks = [...r.barber.breaks]; this.offDates = [...r.barber.offDates];
        this.notice = 'Your breaks and leave are saved. Customers can no longer book those times.';
      },
      error: (e) => { this.saving = false; this.availError = errMsg(e); },
    });
  }
  resetAvailability(): void {
    if (!this.p) return;
    this.breaks = [...this.p.barber.breaks]; this.offDates = [...this.p.barber.offDates]; this.availError = '';
  }
}
