import { Component, inject, signal } from '@angular/core';
import { StaffService } from '../../services/staff.service';
import { ErrorEntry } from '../../models';

// The newest server errors from errors.log
@Component({
  selector: 'app-staff-errors',
  templateUrl: './staff-errors.html',
})
export class StaffErrors {
  private staffService = inject(StaffService);

  errors = signal<ErrorEntry[]>([]);

  constructor() {
    this.load();
  }

  load() {
    this.staffService.getErrors().subscribe((errors) => this.errors.set(errors));
  }

  // "2026-12-08T15:55:22Z" -> "Dec 8, 10:55:22 AM" in the visitor's time zone
  formatWhen(time: string) {
    return new Date(time).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
    });
  }
}
