import { Component, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { errMsg } from '../../core/guards';
import { Appointment, Barber, Service, ShopDetails } from '../../core/models';
import { SlotPickerComponent } from '../../shared/slot-picker/slot-picker.component';
import { isOffOn, localDate, nextDays } from '../../shared/dates';

@Component({
  selector: 'app-shop-details',
  templateUrl: './shop-details.component.html',
  styleUrls: ['./shop-details.component.css'],
})
export class ShopDetailsComponent implements OnInit {
  @ViewChild(SlotPickerComponent) picker?: SlotPickerComponent;

  d: ShopDetails | null = null; error = '';

  // Booking: barber + date → time → services
  barber: Barber | null = null;
  today = localDate();
  date = this.today;
  days = nextDays(7);
  time: string | null = null;
  selected = new Set<number>();
  bookError = ''; busy = false;
  booked: Appointment | null = null;

  constructor(private route: ActivatedRoute, private api: ApiService) {}

  ngOnInit(): void {
    this.api.shop(this.route.snapshot.paramMap.get('id')!).subscribe({
      next: (d) => {
        this.d = d;
        // Coming from the "Barbers near you" list: start with that barber chosen.
        const pre = +(this.route.snapshot.queryParamMap.get('barber') ?? 0);
        const b = d.barbers.find((x) => x.id === pre);
        if (b) {
          this.pickBarber(b);
          setTimeout(() => document.getElementById('book')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
        }
      },
      error: (e) => (this.error = errMsg(e)),
    });
  }

  /** Services the chosen barber offers (all of them until a barber is picked). */
  get barberServices(): Service[] {
    const all = this.d?.services ?? [];
    return this.barber?.serviceIds ? all.filter((s) => this.barber!.serviceIds!.includes(s.id)) : all;
  }
  get chosenServices(): Service[] { return this.barberServices.filter((s) => this.selected.has(s.id)); }

  /** 'closed' = whole shop off, 'off' = chosen barber off, null = open. */
  dayState(date: string): 'closed' | 'off' | null {
    if (isOffOn(this.d?.shop, date)) return 'closed';
    if (isOffOn(this.barber, date)) return 'off';
    return null;
  }
  /** First open day for this barber within the quick-pick range. */
  private firstOpenDay(): string {
    return this.days.find((d) => !this.dayState(d.value))?.value ?? this.date;
  }
  get total(): number { return this.chosenServices.reduce((sum, s) => sum + s.price, 0); }
  get duration(): number { return this.chosenServices.reduce((sum, s) => sum + s.duration, 0); }
  get canBook(): boolean { return !!this.barber && !!this.time && this.selected.size > 0 && !this.busy; }
  /** Booking that starts within 24h can't be changed later – warn the customer. */
  get insideChangeWindow(): boolean {
    return !!this.time && new Date(`${this.date}T${this.time}:00`).getTime() - Date.now() < 24 * 3600 * 1000;
  }

  isQuickDay(): boolean { return this.days.some((d) => d.value === this.date); }
  initials(name: string): string { return name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); }

  pickBarber(b: Barber): void {
    this.barber = b; this.time = null;
    // Keep only services this barber offers; move off a day they can't work.
    const offered = new Set(this.barberServices.map((s) => s.id));
    this.selected.forEach((id) => { if (!offered.has(id)) this.selected.delete(id); });
    if (this.dayState(this.date)) this.date = this.firstOpenDay();
    this.reset();
  }
  pickDate(d: string): void { if (!d) return; this.date = d; this.time = null; this.reset(); }
  pickTime(t: string | null): void { this.time = t; this.reset(); }
  toggleService(s: Service): void { this.selected.has(s.id) ? this.selected.delete(s.id) : this.selected.add(s.id); this.reset(); }
  private reset(): void { this.booked = null; this.bookError = ''; }

  confirm(): void {
    if (!this.d || !this.barber || !this.time) return;
    this.busy = true; this.bookError = '';
    this.api.book({ shopId: this.d.shop.id, barberId: this.barber.id, serviceIds: [...this.selected], date: this.date, time: this.time })
      .subscribe({
        next: (r) => { this.booked = r.appointment; this.busy = false; this.time = null; this.selected.clear(); this.picker?.reload(); },
        error: (e) => { this.bookError = errMsg(e); this.busy = false; this.picker?.reload(); },
      });
  }
}
