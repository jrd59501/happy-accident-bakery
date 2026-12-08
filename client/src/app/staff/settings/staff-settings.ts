import { Component, inject, signal } from '@angular/core';
import { StaffService } from '../../services/staff.service';
import { Settings } from '../../models';

@Component({
  selector: 'app-staff-settings',
  templateUrl: './staff-settings.html',
})
export class StaffSettings {
  private staffService = inject(StaffService);

  // Sunday is 0, like JavaScript's getDay()
  weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  settings = signal<Settings | null>(null);
  error = signal('');
  saved = signal(false);

  constructor() {
    this.staffService.getSettings().subscribe((settings) => this.settings.set(settings));
  }

  // Changes one setting, like update('cakeLimit', 5)
  update(field: keyof Settings, value: string | number) {
    const settings = this.settings();
    if (settings) {
      this.settings.set({ ...settings, [field]: value });
      this.saved.set(false);
    }
  }

  toggleDay(day: number) {
    const settings = this.settings();
    if (!settings) return;
    const openDays = settings.openDays.includes(day)
      ? settings.openDays.filter((d) => d !== day)
      : [...settings.openDays, day];
    this.settings.set({ ...settings, openDays });
    this.saved.set(false);
  }

  save() {
    const settings = this.settings();
    if (!settings) return;
    this.error.set('');

    this.staffService.saveSettings(settings).subscribe({
      next: () => this.saved.set(true),
      error: (err) => this.error.set(err.error?.error ?? 'Something went wrong.'),
    });
  }
}
