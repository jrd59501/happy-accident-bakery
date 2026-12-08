import { Component, inject, signal, computed } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CartService } from '../../services/cart.service';
import { CheckoutService } from '../../services/checkout.service';
import { AuthService } from '../../services/auth.service';
import { CheckoutInfo } from '../../models';
import { formatTime } from '../../format';

@Component({
  selector: 'app-checkout',
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './checkout.html',
})
export class Checkout {
  cart = inject(CartService);
  private checkoutService = inject(CheckoutService);
  private auth = inject(AuthService);

  // Lets the HTML use formatTime()
  formatTime = formatTime;

  info = signal<CheckoutInfo | null>(null);

  customerName = signal('');
  email = signal('');
  phone = signal('');
  pickupDate = signal('');
  pickupTime = signal('');
  specialRequests = signal('');

  error = signal('');
  placing = signal(false);

  hasCake = computed(() => this.cart.items().some((item) => item.isCustomCake));

  // Earliest pickup day. Cakes need a few days notice.
  earliestDate = computed(() => {
    const info = this.info();
    if (!info) return '';
    return this.hasCake() ? addDays(info.today, info.cakeNoticeDays) : info.today;
  });

  // Why the picked day won't work, or '' if it's fine
  dateProblem = computed(() => {
    const info = this.info();
    const date = this.pickupDate();
    if (!info || !date) return '';

    if (date < this.earliestDate()) {
      return this.hasCake()
        ? `Custom cakes need ${info.cakeNoticeDays} days notice.`
        : 'Please pick today or later.';
    }
    if (info.closedDays.includes(date)) {
      return "We're closed that day.";
    }
    const weekday = new Date(date + 'T00:00:00Z').getUTCDay();
    if (!info.openDays.includes(weekday)) {
      return "We're not open that day.";
    }
    return '';
  });

  // Pickup times every 30 minutes while we're open
  timeSlots = computed(() => {
    const info = this.info();
    if (!info) return [];

    const slots: string[] = [];
    let minutes = toMinutes(info.openTime);
    const closing = toMinutes(info.closeTime);
    while (minutes < closing) {
      slots.push(fromMinutes(minutes));
      minutes += 30;
    }
    return slots;
  });

  // Estimate only. The server works out the real tax.
  tax = computed(() => {
    const info = this.info();
    if (!info) return 0;
    return Math.round(this.cart.subtotal() * info.taxRate) / 100;
  });

  total = computed(() => this.cart.subtotal() + this.tax());

  constructor() {
    this.checkoutService.getInfo().subscribe((info) => this.info.set(info));

    // Fill in name, email, and phone for logged-in customers
    this.auth.loadUser().subscribe((user) => {
      if (user) {
        this.customerName.set(user.name);
        this.email.set(user.email);
        this.phone.set(user.phone ?? '');
      }
    });
  }

  placeOrder() {
    this.error.set('');

    if (!this.customerName().trim() || !this.email().trim() || !this.phone().trim()) {
      this.error.set('Please fill in your name, email, and phone.');
      return;
    }
    if (!this.pickupDate() || !this.pickupTime()) {
      this.error.set('Please pick a pickup day and time.');
      return;
    }
    if (this.dateProblem()) {
      this.error.set(this.dateProblem());
      return;
    }

    this.placing.set(true);

    this.checkoutService
      .placeOrder({
        customerName: this.customerName(),
        email: this.email(),
        phone: this.phone(),
        pickupDate: this.pickupDate(),
        pickupTime: this.pickupTime(),
        specialRequests: this.specialRequests(),
        // Only ids and amounts go to the server, never prices
        items: this.cart.items().map((item) => ({
          menuItemId: item.menuItemId,
          optionIds: item.optionIds,
          quantity: item.quantity,
          cakeMessage: item.cakeMessage,
        })),
      })
      .subscribe({
        // Go to Stripe's payment page. The cart is cleared after they pay.
        next: (result) => {
          window.location.href = result.url;
        },
        error: (err) => {
          this.error.set(err.error?.error ?? 'Something went wrong. Please try again.');
          this.placing.set(false);
        },
      });
  }
}

// Adds days to a date like 2026-12-04
function addDays(date: string, days: number) {
  const result = new Date(date + 'T00:00:00Z');
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

// "07:30" -> 450
function toMinutes(time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

// 450 -> "07:30"
function fromMinutes(total: number) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}
