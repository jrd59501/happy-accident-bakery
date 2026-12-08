import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { StaffOrder } from './models';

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
}
