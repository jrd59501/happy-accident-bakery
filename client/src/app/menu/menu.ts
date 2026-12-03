import { Component, inject, signal, computed } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { MenuService } from '../menu.service';
import { MenuItem } from '../models';

@Component({
  selector: 'app-menu',
  imports: [CurrencyPipe],
  templateUrl: './menu.html',
  styleUrl: './menu.css',
})
export class Menu {
  private menuService = inject(MenuService);

  // A signal holds a value and updates the page when it changes
  items = signal<MenuItem[]>([]);

  // The list of categories, in the order they come from the server
  categories = computed(() => {
    const names: string[] = [];
    for (const item of this.items()) {
      if (!names.includes(item.category)) {
        names.push(item.category);
      }
    }
    return names;
  });

  constructor() {
    this.menuService.getMenu().subscribe((items) => this.items.set(items));
  }

  // The items in one category
  itemsIn(category: string) {
    return this.items().filter((item) => item.category === category);
  }
}