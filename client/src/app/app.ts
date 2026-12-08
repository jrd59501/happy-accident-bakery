import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './services/auth.service';
import { CartService } from './services/cart.service';
import { CheckoutService } from './services/checkout.service';
import { ErrorBannerService } from './services/error-banner.service';
import { formatTime } from './format';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {
  auth = inject(AuthService);
  cart = inject(CartService);
  private checkoutService = inject(CheckoutService);
  private router = inject(Router);
  banner = inject(ErrorBannerService);

  // Open hours for the footer, like "Tue–Sat, 7:00 AM–2:00 PM"
  hours = signal('');

  constructor() {
    let firstPage = true;

    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        // Clear the error bar when the visitor goes to another page
        this.banner.clear();

        // Screen readers don't notice when Angular swaps pages, so move focus
        // to the new page. Skipped on the first page so it starts at the top like any site.
        if (!firstPage) {
          document.getElementById('main')?.focus({ preventScroll: true });
        }
        firstPage = false;
      }
    });

    // Find out if someone is already logged in (from an earlier visit)
    this.auth.loadUser().subscribe();

    // Hours come from Staff > Settings, so the footer is always up to date
    this.checkoutService.getInfo().subscribe((info) => {
      const days = openDaysText(info.openDays);
      this.hours.set(`${days}, ${formatTime(info.openTime)}–${formatTime(info.closeTime)}`);
    });
  }

  // "Skip to content": moves keyboard focus past the header
  skipToMain() {
    document.getElementById('main')?.focus();
  }
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// [2, 3, 4, 5, 6] -> "Tue–Sat". Days that aren't in a row -> "Mon, Wed, Fri"
function openDaysText(days: number[]) {
  const sorted = [...days].sort();
  const inARow = sorted.every((day, i) => i === 0 || day === sorted[i - 1] + 1);

  if (sorted.length > 2 && inARow) {
    return `${DAY_NAMES[sorted[0]]}–${DAY_NAMES[sorted[sorted.length - 1]]}`;
  }
  return sorted.map((day) => DAY_NAMES[day]).join(', ');
}
