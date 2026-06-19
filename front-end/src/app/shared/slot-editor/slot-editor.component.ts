import { Component, EventEmitter, Input, Output } from '@angular/core';
import { toMin, toTime } from '../dates';

/** Edit a list of HH:MM times: add one, generate a range, remove. Use as [(slots)]. */
@Component({
  selector: 'app-slot-editor',
  templateUrl: './slot-editor.component.html',
  styleUrls: ['./slot-editor.component.css'],
})
export class SlotEditorComponent {
  @Input() slots: string[] = [];
  @Output() slotsChange = new EventEmitter<string[]>();

  newTime = '';
  gen = { start: '10:00', end: '21:00', every: 30 };
  error = '';

  private emit(list: string[]): void { this.error = ''; this.slotsChange.emit([...new Set(list)].sort()); }

  add(): void {
    if (!this.newTime) return;
    this.emit([...this.slots, this.newTime.slice(0, 5)]);
    this.newTime = '';
  }
  remove(t: string): void { this.emit(this.slots.filter((x) => x !== t)); }
  clear(): void { this.emit([]); }

  /** Replace the list with start → end (exclusive) every N minutes. */
  generate(): void {
    const start = toMin(this.gen.start || ''), end = toMin(this.gen.end || ''), every = +this.gen.every;
    if (!this.gen.start || !this.gen.end || end <= start) { this.error = 'End time must be after start time.'; return; }
    const list: string[] = [];
    for (let m = start; m < end; m += every) list.push(toTime(m));
    this.emit(list);
  }
}
