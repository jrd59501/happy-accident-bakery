import { Injectable, signal } from '@angular/core';

// The red message bar under the header. Any part of the app can show a message in it.
@Injectable({ providedIn: 'root' })
export class ErrorBannerService {
  message = signal('');

  show(message: string) {
    this.message.set(message);
  }

  clear() {
    this.message.set('');
  }
}
