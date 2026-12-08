import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { User } from '../../models';

@Component({
  selector: 'app-login',
  templateUrl: './login.html',
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);

  // 'login' or 'signup'
  mode = signal<'login' | 'signup'>('login');

  name = signal('');
  email = signal('');
  phone = signal('');
  password = signal('');

  error = signal('');
  working = signal(false);

  switchMode() {
    this.mode.set(this.mode() === 'login' ? 'signup' : 'login');
    this.error.set('');
  }

  submit() {
    this.error.set('');
    this.working.set(true);

    const request =
      this.mode() === 'login'
        ? this.auth.login(this.email(), this.password())
        : this.auth.signup(this.name(), this.email(), this.phone(), this.password());

    request.subscribe({
      next: (user: User) => {
        // Staff go to the staff pages, customers to their account
        this.router.navigate([user.role === 'staff' ? '/staff' : '/account']);
      },
      error: (err) => {
        this.error.set(err.error?.error ?? 'Something went wrong. Please try again.');
        this.working.set(false);
      },
    });
  }
}
