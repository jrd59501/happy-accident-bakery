import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CancelInfo, MyOrder } from '../models';

@Injectable({ providedIn: 'root' })
export class OrdersService {
  private http = inject(HttpClient);

  // The order behind a cancel link, and whether it can be canceled
  getCancelInfo(token: string): Observable<CancelInfo> {
    return this.http.get<CancelInfo>(`/api/orders/cancel/${token}`);
  }

  // Cancels the order and refunds the card
  cancelOrder(token: string): Observable<{ refunded: number }> {
    return this.http.post<{ refunded: number }>(`/api/orders/cancel/${token}`, {});
  }

  // The logged-in customer's orders
  getMyOrders(): Observable<MyOrder[]> {
    return this.http.get<MyOrder[]>('/api/orders/mine');
  }
}
