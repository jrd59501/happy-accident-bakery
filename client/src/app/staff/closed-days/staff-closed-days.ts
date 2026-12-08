import { Component, inject, signal } from '@angular/core';
import { StaffService } from '../../services/staff.service';
import { ClosedDay } from '../../models';
import { formatDate } from '../../format';

@Component({
  selector: 'app-staff-closed-days',
  templateUrl: './staff-closed-days.html',
})
export class StaffClosedDays {
  private staffService = inject(StaffService);

  formatDate = formatDate;

  days = signal<ClosedDay[]>([]);
  date = signal('');
  reason = signal('');
  error = signal('');
  warning = signal('');

  constructor() {
    this.load();
  }

  load() {
    this.staffService.getClosedDays().subscribe((days) => this.days.set(days));
  }

  add() {
    this.error.set('');
    this.warning.set('');

    this.staffService.addClosedDay(this.date(), this.reason()).subscribe({
      next: (result) => {
        // Closing a day doesn't cancel orders already booked for it
        if (result.bookedOrders > 0) {
          this.warning.set(
            `${result.bookedOrders} paid ${result.bookedOrders === 1 ? 'order is' : 'orders are'} already booked for ${formatDate(this.date())}. Cancel them on the Orders page.`,
          );
        }
        this.date.set('');
        this.reason.set('');
        this.load();
      },
      error: (err) => this.error.set(err.error?.error ?? 'Something went wrong.'),
    });
  }

  remove(day: ClosedDay) {
    this.staffService.removeClosedDay(day.id).subscribe(() => this.load());
  }
}
