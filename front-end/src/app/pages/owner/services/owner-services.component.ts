import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ApiService } from '../../../core/api.service';
import { errMsg } from '../../../core/guards';
import { OwnerSetup, Service } from '../../../core/models';

interface ServiceForm { name: string; price: number; duration: number; description: string; image: string; }

@Component({
  selector: 'app-owner-services',
  templateUrl: './owner-services.component.html',
  styleUrls: ['./owner-services.component.css'],
})
export class OwnerServicesComponent {
  @Input() setup!: OwnerSetup;
  @Output() changed = new EventEmitter<void>();

  /** null = closed, 0 = new service, otherwise the id being edited. */
  editingId: number | null = null;
  form: ServiceForm = this.blank();
  confirmDeleteId: number | null = null;
  busy = false; error = ''; notice = ''; imgBusy = false;

  constructor(private api: ApiService) {}

  private blank(): ServiceForm { return { name: '', price: 200, duration: 30, description: '', image: '' }; }
  usedBy(s: Service): number { return this.setup.barbers.filter((b) => b.serviceIds.includes(s.id)).length; }

  startAdd(): void { this.clear(); this.form = this.blank(); this.editingId = 0; }
  startEdit(s: Service): void {
    this.clear();
    this.form = { name: s.name, price: s.price, duration: s.duration, description: s.description ?? '', image: s.image ?? '' };
    this.editingId = s.id;
  }
  clear(): void { this.editingId = null; this.confirmDeleteId = null; this.error = ''; this.notice = ''; }

  /** Shrink the photo in the browser (max 640px, JPEG) so it stays small in the database. */
  onFile(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { this.error = 'Please choose an image file.'; return; }
    this.imgBusy = true; this.error = '';
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 640, k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        this.form.image = c.toDataURL('image/jpeg', 0.82);
        this.imgBusy = false;
      };
      img.onerror = () => { this.imgBusy = false; this.error = 'Could not read that image.'; };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  }

  save(): void {
    const f = this.form;
    if (!f.name.trim()) { this.error = 'Service name is required.'; return; }
    if (!(f.duration >= 5 && f.duration <= 480)) { this.error = 'Time must be between 5 and 480 minutes.'; return; }
    if (!(f.price >= 0)) { this.error = 'Price must be 0 or more.'; return; }
    const id = this.editingId;
    this.busy = true; this.error = '';
    (id ? this.api.updateService(id, f) : this.api.createService(f)).subscribe({
      next: (r) => {
        this.busy = false; this.editingId = null;
        this.notice = id ? `${r.service.name} updated.` : `${r.service.name} added. Tick it for each employee who offers it.`;
        this.changed.emit();
      },
      error: (e) => { this.busy = false; this.error = errMsg(e); },
    });
  }
  remove(s: Service): void {
    this.busy = true; this.error = '';
    this.api.deleteService(s.id).subscribe({
      next: () => { this.busy = false; this.confirmDeleteId = null; this.notice = `${s.name} removed.`; this.changed.emit(); },
      error: (e) => { this.busy = false; this.error = errMsg(e); },
    });
  }
}
