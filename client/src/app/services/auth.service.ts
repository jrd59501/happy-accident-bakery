import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { User } from '../models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);

  // Who is logged in. null means nobody.
  user = signal<User | null>(null);

  // Asks the server who is logged in (the session cookie is sent automatically)
  loadUser(): Observable<User | null> {
    return this.http.get<User | null>('/api/auth/me').pipe(tap((user) => this.user.set(user)));
  }

  login(email: string, password: string): Observable<User> {
    return this.http
      .post<User>('/api/auth/login', { email, password })
      .pipe(tap((user) => this.user.set(user)));
  }

  signup(name: string, email: string, phone: string, password: string): Observable<User> {
    return this.http
      .post<User>('/api/auth/signup', { name, email, phone, password })
      .pipe(tap((user) => this.user.set(user)));
  }

  logout(): Observable<unknown> {
    return this.http.post('/api/auth/logout', {}).pipe(tap(() => this.user.set(null)));
  }
}
