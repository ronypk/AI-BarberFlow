import { Pipe, PipeTransform } from '@angular/core';

/** "14:30" → "2:30 PM" */
@Pipe({ name: 'time12' })
export class Time12Pipe implements PipeTransform {
  transform(t: string | null | undefined): string {
    if (!t) return '';
    const [h, m] = t.split(':').map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  }
}
