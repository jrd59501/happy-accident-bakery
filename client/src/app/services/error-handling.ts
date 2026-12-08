import { ErrorHandler, inject } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { ErrorBannerService } from './error-banner.service';

// Runs on every API request. Shows a message for errors the page can't fix itself.
// Pages still get the error too, so they can show their own messages (like "Wrong password").
export const httpErrorsInterceptor: HttpInterceptorFn = (req, next) => {
  const banner = inject(ErrorBannerService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 0) {
        banner.show("Can't reach the bakery right now. Check your connection and try again.");
      } else if (error.status >= 500) {
        banner.show('Something went wrong on our end. Please try again in a minute.');
      } else if (error.status === 429) {
        banner.show('Too many tries. Please wait a few minutes.');
      } else if (error.status === 401 && req.url.startsWith('/api/staff')) {
        // Staff session ran out, so log in again
        router.navigate(['/login']);
      }
      return throwError(() => error);
    }),
  );
};

// Catches code crashes in the browser so the visitor sees a message instead of a frozen page
export class AppErrorHandler implements ErrorHandler {
  private banner = inject(ErrorBannerService);

  handleError(error: unknown) {
    console.error(error);

    // API errors were already handled above
    if (!(error instanceof HttpErrorResponse)) {
      this.banner.show('Something went wrong on this page. Please refresh and try again.');
    }
  }
}
