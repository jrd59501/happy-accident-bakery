import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../services/auth.service';

// The staff area: a sub-menu on top, and the chosen staff page below it
@Component({
  selector: 'app-staff',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './staff.html',
})
export class Staff {
  auth = inject(AuthService);
  private router = inject(Router);

  logout() {
    this.auth.logout().subscribe(() => this.router.navigate(['/login']));
  }
}
