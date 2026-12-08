import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { OrdersService } from '../../services/orders.service';
import { MyOrder } from '../../models';
import { formatDate, formatTime } from '../../format';

@Component({
  selector: 'app-account',
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './account.html',
})
export class Account {
  auth = inject(AuthService);
  private ordersService = inject(OrdersService);
  private router = inject(Router);

  // Lets the HTML use these
  formatDate = formatDate;
  formatTime = formatTime;

  orders = signal<MyOrder[]>([]);

  constructor() {
    this.ordersService.getMyOrders().subscribe((orders) => this.orders.set(orders));
  }

  logout() {
    this.auth.logout().subscribe(() => this.router.navigate(['/menu']));
  }
}
