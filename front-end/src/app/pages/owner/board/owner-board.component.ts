import { Component, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';
import { ApiService } from '../../../core/api.service';
import { errMsg } from '../../../core/guards';
import { Board, BoardBarber, BoardSlot, BookingRow, BookingStatus } from '../../../core/models';
import { localDate, toMin } from '../../../shared/dates';

interface SlotGroup { label: string; icon: string; slots: BoardSlot[]; }

@Component({
  selector: 'app-owner-board',
  templateUrl: './owner-board.component.html',
  styleUrls: ['./owner-board.component.css'],
})
export class OwnerBoardComponent implements OnInit, OnDestroy {
  @Output() changed = new EventEmitter<void>();

  date = localDate();
  board: Board | null = null;
  loading = false; error = '';

  selectedId: number | null = null;
  groups: SlotGroup[] = [];
  nowTime: string | null = null;

  /** Booking id with an action in progress / asking to confirm cancel. */
  busyId: number | null = null;
  confirmCancelId: number | null = null;
  actionError = ''; actionErrorId: number | null = null;

  private timer: any;

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    try { const v = localStorage.getItem('bf_board_emp'); if (v) this.selectedId = +v; } catch {}
    this.load();
    this.timer = setInterval(() => this.load(true), 60_000); // keep "passed" and new bookings fresh
  }
  ngOnDestroy(): void { clearInterval(this.timer); }

  get isToday(): boolean { return this.date === localDate(); }
  get selected(): BoardBarber | null { return this.board?.barbers.find((b) => b.id === this.selectedId) ?? null; }

  load(silent = false): void {
    if (!silent) this.loading = true;
    this.api.ownerBoard(this.date).subscribe({
      next: (b) => {
        this.board = b; this.loading = false; this.error = '';
        if (!b.barbers.some((x) => x.id === this.selectedId)) this.selectedId = b.barbers[0]?.id ?? null;
        this.buildGroups();
      },
      error: (e) => { this.error = errMsg(e); this.loading = false; },
    });
  }

  select(b: BoardBarber): void {
    this.selectedId = b.id; this.confirmCancelId = null; this.actionError = '';
    try { localStorage.setItem('bf_board_emp', String(b.id)); } catch {}
    this.buildGroups();
  }

  /** Split the selected employee's slots into Morning / Afternoon / Evening. */
  private buildGroups(): void {
    const slots = this.selected?.slots ?? [];
    const defs: [string, string, (m: number) => boolean][] = [
      ['Morning', '🌅', (m) => m < 12 * 60],
      ['Afternoon', '☀️', (m) => m >= 12 * 60 && m < 17 * 60],
      ['Evening', '🌙', (m) => m >= 17 * 60],
    ];
    this.groups = defs.map(([label, icon, fn]) => ({ label, icon, slots: slots.filter((s) => fn(toMin(s.time))) }))
      .filter((g) => g.slots.length);
    const now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
    this.nowTime = this.isToday ? [...slots].reverse().find((s) => toMin(s.time) <= mins)?.time ?? null : null;
  }

  utilisation(b: BoardBarber): number { return b.slots.length ? Math.round((b.booked / b.slots.length) * 100) : 0; }
  initials(name: string): string { return name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); }
  rowClass(s: BoardSlot): string { return s.booking ? 'st-' + s.booking.status : s.state; }
  statusLabel(s: BoardSlot): string {
    if (!s.booking) return ({ free: 'Available', past: 'Passed', break: 'Break', busy: 'Busy (previous booking)' } as Record<string, string>)[s.state] ?? s.state;
    const st = s.booking.status;
    if (st === 'booked') return this.started(s.booking) ? 'Awaiting update' : 'Booked';
    return st === 'completed' ? 'Completed' : 'No-show';
  }
  started(bk: BookingRow): boolean { return new Date(`${bk.date}T${bk.time}:00`) <= new Date(); }

  // ---- Date navigation ----
  shift(days: number): void {
    const d = new Date(`${this.date}T00:00:00`); d.setDate(d.getDate() + days);
    this.setDate(localDate(d));
  }
  setDate(d: string): void { if (!d) return; this.date = d; this.confirmCancelId = null; this.load(); }

  // ---- Booking actions ----
  setStatus(bk: BookingRow, status: BookingStatus): void {
    this.busyId = bk.id; this.actionError = ''; this.actionErrorId = null;
    this.api.setBookingStatus(bk.id, status).subscribe({
      next: () => { this.busyId = null; this.confirmCancelId = null; this.load(true); this.changed.emit(); },
      error: (e) => { this.busyId = null; this.actionError = errMsg(e); this.actionErrorId = bk.id; },
    });
  }
}
