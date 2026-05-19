import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { errMsg } from '../../core/guards';
import { Barber, MyBooking, Shop } from '../../core/models';
import { isOffOn, localDate, nextDays } from '../../shared/dates';

interface Editor { shop: Shop | null; barbers: Barber[]; barberId: number; date: string; time: string | null; busy: boolean; error: string; }

@Component({
  selector: 'app-my-bookings',
  templateUrl: './my-bookings.component.html',
  styleUrls: ['./my-bookings.component.css'],
})
export class MyBookingsComponent implements OnInit {
  upcoming: MyBooking[] = []; past: MyBooking[] = [];
  loaded = false; error = ''; notice = '';

  today = localDate();
  days = nextDays(7);
  editingId: number | null = null;
  ed: Editor | null = null;
  confirmCancelId: number | null = null;
  cancelBusy = false; cancelError = '';

  // Review (1–5 stars) for a completed visit
  reviewingId: number | null = null;
  rv = { rating: 0, comment: '', busy: false, error: '' };
  ratingWords = ['Tap a star', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

  constructor(private api: ApiService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.api.myBookings().subscribe({
      next: (r) => { this.upcoming = r.upcoming; this.past = r.past; this.loaded = true; },
      error: (e) => { this.error = errMsg(e); this.loaded = true; },
    });
  }

  statusLabel(b: MyBooking): string {
    switch (b.status) {
      case 'cancelled': return b.cancelledBy === 'shop' ? 'Cancelled by shop' : 'Cancelled';
      case 'completed': return 'Completed';
      case 'no_show': return 'Missed';
      default: return 'Past';
    }
  }
    isQuickDay(d: string): boolean { return this.days.some((x) => x.value === d); }
  dayState(date: string): 'closed' | 'off' | null {
    if (!this.ed) return null;
    if (isOffOn(this.ed.shop, date)) return 'closed';
    if (isOffOn(this.ed.barbers.find((b) => b.id === this.ed!.barberId), date)) return 'off';
    return null;
  }

  // ---- Change ----
  startEdit(b: MyBooking): void {
    this.closeAll();
    this.editingId = b.id;
    this.ed = { shop: null, barbers: [], barberId: b.barberId, date: b.date, time: b.time, busy: false, error: '' };
    this.api.shop(String(b.shopId)).subscribe({
      next: (d) => {
        if (!this.ed) return;
        // Only barbers who offer every service in this booking.
        const need = b.services.map((s) => s.id);
        this.ed.shop = d.shop;
        this.ed.barbers = d.barbers.filter((br) => !br.serviceIds || need.every((id) => br.serviceIds!.includes(id)));
      },
      error: (e) => { if (this.ed) this.ed.error = errMsg(e); },
    });
  }
  setBarber(id: number): void { if (this.ed) { this.ed.barberId = id; this.ed.time = null; } }
  setDate(d: string): void { if (this.ed && d) { this.ed.date = d; this.ed.time = null; } }
  unchanged(b: MyBooking): boolean {
    return !!this.ed && this.ed.barberId === b.barberId && this.ed.date === b.date && this.ed.time === b.time;
  }
  saveEdit(b: MyBooking): void {
    const ed = this.ed;
    if (!ed || !ed.time) return;
    ed.busy = true; ed.error = '';
    this.api.updateBooking(b.id, { barberId: ed.barberId, date: ed.date, time: ed.time }).subscribe({
      next: () => { this.closeAll(); this.notice = 'Your booking has been updated.'; this.load(); },
      error: (e) => { ed.busy = false; ed.error = errMsg(e); },
    });
  }

  // ---- Review ----
  startReview(b: MyBooking): void {
    this.closeAll();
    this.reviewingId = b.id;
    this.rv = { rating: b.review?.rating ?? 0, comment: b.review?.comment ?? '', busy: false, error: '' };
  }
  sendReview(b: MyBooking): void {
    const rv = this.rv;
    rv.busy = true; rv.error = '';
    this.api.review(b.id, { rating: rv.rating, comment: rv.comment }).subscribe({
      next: (r) => {
        Object.assign(b, r.booking);
        this.reviewingId = null;
        this.notice = `Thanks! Your ${rv.rating}-star review for ${b.barberName} is saved.`;
      },
      error: (e) => { rv.busy = false; rv.error = errMsg(e); },
    });
  }

  // ---- Cancel ----
  askCancel(b: MyBooking): void { this.closeAll(); this.confirmCancelId = b.id; }
  doCancel(b: MyBooking): void {
    this.cancelBusy = true; this.cancelError = '';
    this.api.cancelBooking(b.id).subscribe({
      next: () => { this.closeAll(); this.notice = 'Your booking has been cancelled.'; this.load(); },
      error: (e) => { this.cancelBusy = false; this.cancelError = errMsg(e); },
    });
  }

  closeAll(): void {
    this.editingId = null; this.ed = null; this.confirmCancelId = null; this.reviewingId = null;
    this.cancelBusy = false; this.cancelError = ''; this.notice = '';
  }
}
