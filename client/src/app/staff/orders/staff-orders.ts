import { Component, inject, signal, computed } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { StaffService } from '../../services/staff.service';
import { CheckoutService } from '../../services/checkout.service';
import { StaffOrder } from '../../models';
import { addDays, formatDate, formatTime } from '../../format';

@Component({
  selector: 'app-staff-orders',
  imports: [CurrencyPipe],
  templateUrl: './staff-orders.html',
})
export class StaffOrders {
  private staffService = inject(StaffService);
  private checkoutService = inject(CheckoutService);

  // Lets the HTML use these
  formatDate = formatDate;
  formatTime = formatTime;

  today = signal('');
  date = signal('');
  orders = signal<StaffOrder[]>([]);
  error = signal('');

  // The order showing the "refund or not" choice
  cancelingId = signal<number | null>(null);

  // How many cakes are due this day (canceled orders don't count)
  cakeCount = computed(() => {
    let total = 0;
    for (const order of this.orders()) {
      if (order.status === 'canceled') continue;
      for (const item of order.items) {
        if (item.cakeMessage !== null) {
          total += item.quantity;
        }
      }
    }
    return total;
  });

  constructor() {
    // Start on today's date (the server knows the bakery's time zone)
    this.checkoutService.getInfo().subscribe((info) => {
      this.today.set(info.today);
      this.showDay(info.today);
    });
  }

  showDay(date: string) {
    if (!date) return;
    this.date.set(date);
    this.cancelingId.set(null);
    this.load();
  }

  moveDay(days: number) {
    this.showDay(addDays(this.date(), days));
  }

  load() {
    this.staffService.getOrders(this.date()).subscribe((orders) => this.orders.set(orders));
  }

  setStatus(order: StaffOrder, status: string) {
    this.error.set('');
    this.staffService.setStatus(order.orderId, status).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err.error?.error ?? 'Something went wrong.'),
    });
  }

  cancel(order: StaffOrder, refund: boolean) {
    this.error.set('');
    this.staffService.cancelOrder(order.orderId, refund).subscribe({
      next: () => {
        this.cancelingId.set(null);
        this.load();
      },
      error: (err) => this.error.set(err.error?.error ?? 'Something went wrong.'),
    });
  }
}
