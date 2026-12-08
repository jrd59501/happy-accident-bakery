import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CartService } from '../../services/cart.service';
import { CheckoutService } from '../../services/checkout.service';
import { OrderConfirmation } from '../../models';
import { formatDate, formatTime } from '../../format';

@Component({
  selector: 'app-order-confirmed',
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './order-confirmed.html',
})
export class OrderConfirmed {
  private route = inject(ActivatedRoute);
  private cart = inject(CartService);
  private checkoutService = inject(CheckoutService);

  // Lets the HTML use these
  formatDate = formatDate;
  formatTime = formatTime;

  order = signal<OrderConfirmation | null>(null);
  error = signal('');

  constructor() {
    // Stripe adds ?session_id=cs_... to the address
    const sessionId = this.route.snapshot.queryParamMap.get('session_id') ?? '';

    this.checkoutService.confirm(sessionId).subscribe({
      next: (order) => {
        this.order.set(order);
        if (order.status === 'paid') {
          this.cart.clear();
        }
      },
      error: () => this.error.set("We couldn't find that order."),
    });
  }
}
