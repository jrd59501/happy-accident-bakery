import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';

// Only staff can open these pages. Everyone else goes to the login page.
export function staffGuard() {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth
    .loadUser()
    .pipe(map((user) => (user?.role === 'staff' ? true : router.parseUrl('/login'))));
}

// Any logged-in user can open these pages
export function loginGuard() {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.loadUser().pipe(map((user) => (user ? true : router.parseUrl('/login'))));
}
