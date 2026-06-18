import { Component, EventEmitter, Input, Output } from '@angular/core';
import { localDate, WEEKDAYS } from '../dates';

/** Weekly off days + specific off dates. Use as [(weekdays)] and [(dates)]. */
@Component({
  selector: 'app-off-days-editor',
  templateUrl: './off-days-editor.component.html',
  styleUrls: ['./off-days-editor.component.css'],
})
export class OffDaysEditorComponent {
  @Input() weekdays: number[] = [];
  @Output() weekdaysChange = new EventEmitter<number[]>();
  @Input() dates: string[] = [];
  @Output() datesChange = new EventEmitter<string[]>();
  /** e.g. "Shop" or "Sohel" – used in the help text. */
  @Input() who = 'Shop';

  names = WEEKDAYS;
  today = localDate();
  newDate = '';

  toggleDay(d: number): void {
    const next = this.weekdays.includes(d) ? this.weekdays.filter((x) => x !== d) : [...this.weekdays, d];
    if (next.length === 7) return; // must keep at least one working day
    this.weekdaysChange.emit(next.sort());
  }
  addDate(): void {
    if (!this.newDate) return;
    this.datesChange.emit([...new Set([...this.dates, this.newDate])].sort());
    this.newDate = '';
  }
  removeDate(d: string): void { this.datesChange.emit(this.dates.filter((x) => x !== d)); }
  get upcomingDates(): string[] { return this.dates.filter((d) => d >= this.today); }
  get pastCount(): number { return this.dates.length - this.upcomingDates.length; }
}
