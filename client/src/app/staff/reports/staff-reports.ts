import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { StaffService } from '../../services/staff.service';
import { CheckoutService } from '../../services/checkout.service';
import { Report } from '../../models';
import { formatDate } from '../../format';

@Component({
  selector: 'app-staff-reports',
  imports: [CurrencyPipe],
  templateUrl: './staff-reports.html',
})
export class StaffReports {
  private staffService = inject(StaffService);
  private checkoutService = inject(CheckoutService);

  formatDate = formatDate;

  from = signal('');
  to = signal('');
  report = signal<Report | null>(null);
  error = signal('');

  constructor() {
    // Start with this month so far, like 2026-12-01 to today
    this.checkoutService.getInfo().subscribe((info) => {
      this.from.set(info.today.slice(0, 8) + '01');
      this.to.set(info.today);
      this.load();
    });
  }

  load() {
    this.error.set('');
    this.staffService.getReport(this.from(), this.to()).subscribe({
      next: (report) => this.report.set(report),
      error: (err) => this.error.set(err.error?.error ?? 'Something went wrong.'),
    });
  }
}
