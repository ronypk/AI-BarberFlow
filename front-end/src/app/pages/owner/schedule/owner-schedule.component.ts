import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { ApiService } from '../../../core/api.service';
import { errMsg } from '../../../core/guards';
import { OwnerSetup } from '../../../core/models';

@Component({
  selector: 'app-owner-schedule',
  templateUrl: './owner-schedule.component.html',
  styleUrls: ['./owner-schedule.component.css'],
})
export class OwnerScheduleComponent implements OnChanges {
  @Input() setup!: OwnerSetup;
  @Output() changed = new EventEmitter<void>();

  slots: string[] = []; offWeekdays: number[] = []; offDates: string[] = [];
  dirty = false; busy = false; error = ''; notice = '';

  constructor(private api: ApiService) {}

  ngOnChanges(): void {
    if (this.dirty || !this.setup) return;
    this.slots = [...this.setup.shop.slots];
    this.offWeekdays = [...this.setup.shop.offWeekdays];
    this.offDates = [...this.setup.shop.offDates];
  }
  get customCount(): number { return this.setup.barbers.filter((b) => b.customSlots).length; }

  touch(): void { this.dirty = true; this.notice = ''; this.error = ''; }

  save(): void {
    this.busy = true; this.error = '';
    this.api.saveSchedule({ slots: this.slots, offWeekdays: this.offWeekdays, offDates: this.offDates }).subscribe({
      next: () => { this.busy = false; this.dirty = false; this.notice = 'Schedule saved. Customers see it right away.'; this.changed.emit(); },
      error: (e) => { this.busy = false; this.error = errMsg(e); },
    });
  }
}
