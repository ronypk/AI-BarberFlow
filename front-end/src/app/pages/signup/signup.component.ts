import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { errMsg } from '../../core/guards';

@Component({
  selector: 'app-signup',
  templateUrl: './signup.component.html',
  styleUrls: ['./signup.component.css'],
})
export class SignupComponent {
  role: 'customer' | 'owner';
  f: any = { name: '', email: '', phone: '', password: '', shopName: '', address: '', city: '', openHours: '', description: '', lat: '', lng: '' };
  error = ''; busy = false;
  constructor(route: ActivatedRoute, private auth: AuthService, private router: Router) {
    this.role = route.snapshot.queryParamMap.get('role') === 'owner' ? 'owner' : 'customer';
  }
  submit(): void {
    if (!this.f.lat || !this.f.lng) { this.error = 'Please pick your location on the map.'; return; }
    this.busy = true; this.error = '';
    this.auth.signup({ ...this.f, role: this.role }).subscribe({
      next: (r) => this.router.navigateByUrl(this.auth.home(r.user)),
      error: (e) => { this.error = errMsg(e); this.busy = false; },
    });
  }
}
