import { Component, inject, signal, computed } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { StaffService } from '../../services/staff.service';
import { MenuItem, MenuItemForm } from '../../models';

type StaffMenuItem = MenuItem & { is_active: boolean };

@Component({
  selector: 'app-staff-menu',
  imports: [CurrencyPipe],
  templateUrl: './staff-menu.html',
})
export class StaffMenu {
  private staffService = inject(StaffService);

  allAllergens = ['wheat', 'dairy', 'eggs', 'soy', 'peanuts', 'nuts'];

  items = signal<StaffMenuItem[]>([]);
  error = signal('');

  // The item being edited. id is null when adding a new item.
  editingId = signal<number | null>(null);
  form = signal<MenuItemForm | null>(null);

  // Categories already in use, for the category suggestions
  categories = computed(() => {
    const names: string[] = [];
    for (const item of this.items()) {
      if (!names.includes(item.category)) names.push(item.category);
    }
    return names;
  });

  constructor() {
    this.load();
  }

  load() {
    this.staffService.getMenu().subscribe((items) => this.items.set(items));
  }

  // Turns a menu item into the shape the form and server use
  toForm(item: StaffMenuItem): MenuItemForm {
    return {
      name: item.name,
      description: item.description ?? '',
      category: item.category,
      basePrice: Number(item.base_price),
      allergens: [...item.allergens],
      isCustomCake: item.is_custom_cake,
      isSoldOut: item.is_sold_out,
      isActive: item.is_active,
    };
  }

  startAdd() {
    this.error.set('');
    this.editingId.set(null);
    this.form.set({
      name: '',
      description: '',
      category: '',
      basePrice: 0,
      allergens: [],
      isCustomCake: false,
      isSoldOut: false,
      isActive: true,
    });
  }

  startEdit(item: StaffMenuItem) {
    this.error.set('');
    this.editingId.set(item.id);
    this.form.set(this.toForm(item));
  }

  closeForm() {
    this.form.set(null);
    this.editingId.set(null);
  }

  // Changes one field on the form, like updateForm('name', 'Rye Bread')
  updateForm(field: keyof MenuItemForm, value: string | number | boolean) {
    const form = this.form();
    if (form) {
      this.form.set({ ...form, [field]: value });
    }
  }

  toggleAllergen(allergen: string) {
    const form = this.form();
    if (!form) return;
    const allergens = form.allergens.includes(allergen)
      ? form.allergens.filter((a) => a !== allergen)
      : [...form.allergens, allergen];
    this.form.set({ ...form, allergens });
  }

  saveForm() {
    const form = this.form();
    if (!form) return;
    this.error.set('');

    const id = this.editingId();
    const request =
      id === null ? this.staffService.addMenuItem(form) : this.staffService.saveMenuItem(id, form);

    request.subscribe({
      next: () => {
        this.closeForm();
        this.load();
      },
      error: (err) => this.error.set(err.error?.error ?? 'Something went wrong.'),
    });
  }

  // Quick switches on the list: sold out, and shown on the menu
  toggleSoldOut(item: StaffMenuItem) {
    this.quickSave(item, { ...this.toForm(item), isSoldOut: !item.is_sold_out });
  }

  toggleActive(item: StaffMenuItem) {
    this.quickSave(item, { ...this.toForm(item), isActive: !item.is_active });
  }

  private quickSave(item: StaffMenuItem, form: MenuItemForm) {
    this.error.set('');
    this.staffService.saveMenuItem(item.id, form).subscribe({
      next: () => this.load(),
      error: (err) => this.error.set(err.error?.error ?? 'Something went wrong.'),
    });
  }
}
