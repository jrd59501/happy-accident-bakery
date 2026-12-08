import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

// Shown for any address that isn't a real page
@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  templateUrl: './not-found.html',
})
export class NotFound {}
