import { Component, EventEmitter, Input, Output } from '@angular/core';
import { BreakTime } from '../../core/models';
import { toMin } from '../dates';

/** Daily break times (e.g. lunch 13:00–14:00). No bookings can start inside a break. Use as [(breaks)]. */
@Component({
  selector: 'app-breaks-editor',
  templateUrl: './breaks-editor.component.html',
  styleUrls: ['./breaks-editor.component.css'],
})
export class BreaksEditorComponent {
  @Input() breaks: BreakTime[] = [];
  @Output() breaksChange = new EventEmitter<BreakTime[]>();

  start = '13:00'; end = '14:00'; error = '';

  add(): void {
    this.error = '';
    if (!this.start || !this.end) { this.error = 'Choose a start and end time.'; return; }
    if (toMin(this.end) <= toMin(this.start)) { this.error = 'The break must end after it starts.'; return; }
    if (this.breaks.length >= 10) { this.error = 'Up to 10 breaks.'; return; }
    const next = [...this.breaks, { start: this.start, end: this.end }].sort((a, b) => a.start.localeCompare(b.start));
    this.breaksChange.emit(next);
  }
  remove(i: number): void { this.breaksChange.emit(this.breaks.filter((_, j) => j !== i)); }
}
