import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { OrdersService } from '../../services/orders.service';
import { CancelInfo } from '../../models';
import { formatDate, formatTime } from '../../format';

@Component({
  selector: 'app-cancel',
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './cancel.html',
})
export class Cancel {
  private route = inject(ActivatedRoute);
  private ordersService = inject(OrdersService);

  // Lets the HTML use these
  formatDate = formatDate;
  formatTime = formatTime;

  // The long code from the email link, like /cancel/32212a08...
  private token = this.route.snapshot.paramMap.get('token') ?? '';

  order = signal<CancelInfo | null>(null);
  error = signal('');
  canceling = signal(false);
  refunded = signal<number | null>(null);

  constructor() {
    this.ordersService.getCancelInfo(this.token).subscribe({
      next: (order) => this.order.set(order),
      error: () => this.error.set("We couldn't find that order."),
    });
  }

  cancelOrder() {
    this.error.set('');
    this.canceling.set(true);

    this.ordersService.cancelOrder(this.token).subscribe({
      next: (result) => {
        this.refunded.set(result.refunded);
        this.canceling.set(false);
      },
      error: (err) => {
        this.error.set(err.error?.error ?? 'Something went wrong. Please try again.');
        this.canceling.set(false);
      },
    });
  }
}
