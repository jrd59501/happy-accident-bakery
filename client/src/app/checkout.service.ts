import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CheckoutInfo, OrderRequest, OrderResult } from './models';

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
}
