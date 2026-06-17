import { Component, ElementRef, HostListener, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AppNotification } from '../../core/models';

/** Bell with unread count; checks for new notifications every 20 seconds. */
@Component({
  selector: 'app-notifications',
  templateUrl: './notifications.component.html',
  styleUrls: ['./notifications.component.css'],
})
export class NotificationsComponent implements OnInit, OnDestroy {
  items: AppNotification[] = []; unread = 0; open = false;
  private timer: any;

  constructor(private api: ApiService, private auth: AuthService, private router: Router, private el: ElementRef) {}

  ngOnInit(): void { this.load(); this.timer = setInterval(() => this.load(), 20000); }
  ngOnDestroy(): void { clearInterval(this.timer); }

  load(): void {
    if (!this.auth.loggedIn) return;
    this.api.notifications().subscribe({ next: (r) => { this.items = r.items; this.unread = r.unread; }, error: () => {} });
  }
  toggle(): void { this.open = !this.open; if (this.open) this.load(); }

  icon(n: AppNotification): string { return { booking: '📅', changed: '🔁', cancelled: '❌', review: '⭐' }[n.type] ?? '🔔'; }

  openItem(n: AppNotification): void {
    if (!n.read) { n.read = true; this.unread = Math.max(0, this.unread - 1); this.api.markRead([n.id]).subscribe(); }
    this.open = false;
    const role = this.auth.user?.role;
    this.router.navigateByUrl(role === 'owner' ? '/owner' : role === 'barber' ? '/barber' : '/bookings');
  }
  readAll(): void {
    this.items.forEach((n) => (n.read = true)); this.unread = 0;
    this.api.markRead().subscribe();
  }

  @HostListener('document:click', ['$event'])
  outside(e: Event): void { if (this.open && !this.el.nativeElement.contains(e.target)) this.open = false; }
}
