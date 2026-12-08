import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './auth.service';
import { CartService } from './cart.service';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {
  auth = inject(AuthService);
  cart = inject(CartService);

  constructor() {
    // Find out if someone is already logged in (from an earlier visit)
    this.auth.loadUser().subscribe();
  }
}
