import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ApiService } from '../../../core/api.service';
import { errMsg } from '../../../core/guards';
import { BarberInput, OwnerBarber, OwnerSetup } from '../../../core/models';
import { localDate, WEEKDAYS } from '../../../shared/dates';

@Component({
  selector: 'app-owner-employees',
  templateUrl: './owner-employees.component.html',
  styleUrls: ['./owner-employees.component.css'],
})
export class OwnerEmployeesComponent {
  @Input() setup!: OwnerSetup;
  @Output() changed = new EventEmitter<void>();

  /** null = closed, 0 = new employee, otherwise the id being edited. */
  editingId: number | null = null;
  form: BarberInput = this.blank();
  busy = false; error = ''; notice = '';
  /** Whether the employee being edited already has a panel login (password then optional). */
  editingHasLogin = false;
  confirmDeleteId: number | null = null; deleteError = '';

  constructor(private api: ApiService) {}

  private blank(): BarberInput {
    return { name: '', phone: '', serviceIds: (this.setup?.services ?? []).map((s) => s.id), customSlots: false, slots: [], offWeekdays: [], offDates: [], breaks: [], email: '', password: '' };
  }

  initials(name: string): string { return name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); }
  serviceNames(b: OwnerBarber): string[] {
    return this.setup.services.filter((s) => b.serviceIds.includes(s.id)).map((s) => s.name);
  }
  breakSummary(b: OwnerBarber): string { return b.breaks.map((x) => `${x.start}–${x.end}`).join(', '); }
  offSummary(b: OwnerBarber): string {
    const days = b.offWeekdays.map((d) => WEEKDAYS[d]).join(', ');
    const dates = b.offDates.filter((d) => d >= localDate()).length;
    return [days && `Off every ${days}`, dates && `${dates} off date(s)`].filter(Boolean).join(' · ') || 'Works every open day';
  }

  startAdd(): void { this.reset(); this.form = this.blank(); this.editingHasLogin = false; this.editingId = 0; }
  startEdit(b: OwnerBarber): void {
    this.reset();
    this.form = {
      name: b.name, phone: b.phone, serviceIds: [...b.serviceIds], customSlots: b.customSlots,
      slots: b.customSlots ? [...b.slots] : [...this.setup.shop.slots], offWeekdays: [...b.offWeekdays], offDates: [...b.offDates],
      breaks: [...(b.breaks ?? [])], email: b.email ?? '', password: '',
    };
    this.editingHasLogin = b.hasLogin;
    this.editingId = b.id;
  }
  close(): void { this.editingId = null; this.error = ''; }
  private reset(): void { this.error = ''; this.notice = ''; this.confirmDeleteId = null; this.deleteError = ''; }

  toggleService(id: number): void {
    const s = this.form.serviceIds;
    this.form.serviceIds = s.includes(id) ? s.filter((x) => x !== id) : [...s, id];
  }
  useCustomSlots(on: boolean): void {
    this.form.customSlots = on;
    if (on && !this.form.slots.length) this.form.slots = [...this.setup.shop.slots];
  }

  save(): void {
    if (!this.form.name.trim()) { this.error = 'Employee name is required.'; return; }
    if (!this.form.serviceIds.length) { this.error = 'Choose at least one service this employee offers.'; return; }
    const email = this.form.email.trim();
    if (email && !this.editingHasLogin && this.form.password.length < 6) { this.error = 'Set a password (6+ characters) so the employee can log in.'; return; }
    if (this.form.password && this.form.password.length < 6) { this.error = 'Password must be at least 6 characters.'; return; }
    this.busy = true; this.error = '';
    const id = this.editingId;
    const req = id ? this.api.updateBarber(id, this.form) : this.api.createBarber(this.form);
    req.subscribe({
      next: (r) => {
        this.busy = false; this.editingId = null;
        this.notice = id ? `${r.barber.name} updated.` : `${r.barber.name} added to your team.`;
        this.changed.emit();
      },
      error: (e) => { this.busy = false; this.error = errMsg(e); },
    });
  }

  askDelete(b: OwnerBarber): void { this.reset(); this.confirmDeleteId = b.id; }
  doDelete(b: OwnerBarber): void {
    this.busy = true; this.deleteError = '';
    this.api.deleteBarber(b.id).subscribe({
      next: () => { this.busy = false; this.confirmDeleteId = null; this.notice = `${b.name} removed.`; this.changed.emit(); },
      error: (e) => { this.busy = false; this.deleteError = errMsg(e); },
    });
  }
}
