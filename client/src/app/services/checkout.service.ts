import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CheckoutInfo, OrderConfirmation, OrderRequest, OrderResult } from '../models';

@Injectable({ providedIn: 'root' })
export class CheckoutService {
  private http = inject(HttpClient);

  // Hours, closed days, and tax rate
  getInfo(): Observable<CheckoutInfo> {
    return this.http.get<CheckoutInfo>('/api/checkout/info');
  }

  // Sends the order to Express to be checked and saved
  placeOrder(order: OrderRequest): Observable<OrderResult> {
    return this.http.post<OrderResult>('/api/checkout', order);
  }

  // Asks the server if Stripe says the order is paid
  confirm(sessionId: string): Observable<OrderConfirmation> {
    return this.http.get<OrderConfirmation>('/api/checkout/confirm', {
      params: { session_id: sessionId },
    });
  }
}
