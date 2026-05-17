import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { errMsg } from '../../core/guards';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css'],
})
export class LoginComponent {
  email = ''; password = ''; error = ''; busy = false;
  constructor(private auth: AuthService, private router: Router) {}
  submit(): void {
    this.busy = true; this.error = '';
    this.auth.login({ email: this.email, password: this.password }).subscribe({
      next: (r) => this.router.navigateByUrl(this.auth.home(r.user)),
      error: (e) => { this.error = errMsg(e); this.busy = false; },
    });
  }
}
