import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  ClosedDay,
  ErrorEntry,
  MenuItem,
  MenuItemForm,
  Report,
  Settings,
  StaffOrder,
} from '../models';

@Injectable({ providedIn: 'root' })
export class StaffService {
  private http = inject(HttpClient);

  // Orders picked up on one day, like "2026-12-11"
  getOrders(date: string): Observable<StaffOrder[]> {
    return this.http.get<StaffOrder[]>('/api/staff/orders', { params: { date } });
  }

  // status is 'ready', 'picked_up', or 'not_picked_up'
  setStatus(orderId: number, status: string): Observable<unknown> {
    return this.http.patch(`/api/staff/orders/${orderId}/status`, { status });
  }

  cancelOrder(orderId: number, refund: boolean): Observable<{ refunded: number }> {
    return this.http.post<{ refunded: number }>(`/api/staff/orders/${orderId}/cancel`, { refund });
  }

  // ---------- Menu ----------

  getMenu(): Observable<(MenuItem & { is_active: boolean })[]> {
    return this.http.get<(MenuItem & { is_active: boolean })[]>('/api/staff/menu');
  }

  addMenuItem(item: MenuItemForm): Observable<{ id: number }> {
    return this.http.post<{ id: number }>('/api/staff/menu', item);
  }

  saveMenuItem(id: number, item: MenuItemForm): Observable<unknown> {
    return this.http.put(`/api/staff/menu/${id}`, item);
  }

  // ---------- Closed days ----------

  getClosedDays(): Observable<ClosedDay[]> {
    return this.http.get<ClosedDay[]>('/api/staff/closed-days');
  }

  addClosedDay(date: string, reason: string): Observable<{ id: number; bookedOrders: number }> {
    return this.http.post<{ id: number; bookedOrders: number }>('/api/staff/closed-days', {
      date,
      reason,
    });
  }

  removeClosedDay(id: number): Observable<unknown> {
    return this.http.delete(`/api/staff/closed-days/${id}`);
  }

  // ---------- Settings ----------

  getSettings(): Observable<Settings> {
    return this.http.get<Settings>('/api/staff/settings');
  }

  saveSettings(settings: Settings): Observable<unknown> {
    return this.http.put('/api/staff/settings', settings);
  }

  // ---------- Gallery photos ----------

  // image is a data URL like "data:image/jpeg;base64,..."
  addPhoto(tab: string, caption: string, image: string): Observable<{ id: number }> {
    return this.http.post<{ id: number }>('/api/staff/photos', { tab, caption, image });
  }

  deletePhoto(id: number): Observable<unknown> {
    return this.http.delete(`/api/staff/photos/${id}`);
  }

  // ---------- Reports ----------

  getReport(from: string, to: string): Observable<Report> {
    return this.http.get<Report>('/api/staff/reports', { params: { from, to } });
  }

  // ---------- Errors ----------

  getErrors(): Observable<ErrorEntry[]> {
    return this.http.get<ErrorEntry[]>('/api/staff/errors');
  }
}
