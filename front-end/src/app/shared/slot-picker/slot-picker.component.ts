import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { errMsg } from '../../core/guards';
import { Slot } from '../../core/models';

/** Grid of a barber's time slots for one day: white = available, red = booked, gray = passed. */
@Component({
  selector: 'app-slot-picker',
  templateUrl: './slot-picker.component.html',
  styleUrls: ['./slot-picker.component.css'],
})
export class SlotPickerComponent implements OnChanges {
  @Input() shopId!: number;
  @Input() barberId: number | null = null;
  @Input() date = '';
  /** Booking being rescheduled — its own slot is shown as free. */
  @Input() exclude: number | null = null;
  /** Minutes of the chosen services; slots without enough free time before the next booking show as taken. */
  @Input() duration: number | null = null;
  @Input() selected: string | null = null;
  @Output() selectedChange = new EventEmitter<string | null>();

  slots: Slot[] = []; loading = false; error = ''; closedReason: string | null = null;

  constructor(private api: ApiService) {}

  get freeCount(): number { return this.slots.filter((s) => this.open(s)).length; }
  open(s: Slot): boolean { return !s.booked && !s.past && !s.onBreak && !s.mine; }
  title(s: Slot): string {
    return s.booked ? 'Already booked' : s.past ? 'Time has passed' : s.onBreak ? 'Barber is on a break'
      : s.mine ? 'You already have another booking at this time' : 'Available';
  }
  get anyBreak(): boolean { return this.slots.some((s) => s.onBreak); }
  get anyMine(): boolean { return this.slots.some((s) => s.mine && !s.booked); }

  ngOnChanges(ch: any): void {
    if (ch.shopId || ch.barberId || ch.date || ch.exclude || ch.duration) this.reload();
  }

  reload(): void {
    this.slots = []; this.error = ''; this.closedReason = null;
    if (!this.shopId || !this.barberId || !this.date) return;
    this.loading = true;
    this.api.slots(this.shopId, this.barberId, this.date, this.exclude, this.duration).subscribe({
      next: (r) => {
        this.slots = r.slots; this.closedReason = r.closed ? r.reason : null; this.loading = false;
        // Drop a selection that is no longer available.
        const cur = this.slots.find((s) => s.time === this.selected);
        if (this.selected && (!cur || !this.open(cur))) this.selectedChange.emit(null);
      },
      error: (e) => { this.error = errMsg(e); this.loading = false; },
    });
  }

  pick(s: Slot): void {
    if (!this.open(s)) return;
    this.selectedChange.emit(this.selected === s.time ? null : s.time);
  }
}
