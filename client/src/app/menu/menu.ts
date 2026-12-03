import { Component, inject, signal, computed } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { MenuService } from '../menu.service';
import { MenuItem } from '../models';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-menu',
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './menu.html',
  styleUrl: './menu.css',
})
export class Menu {
  private menuService = inject(MenuService);

  // A signal holds a value and updates the page when it changes
  items = signal<MenuItem[]>([]);

  // Allergens the customer wants to avoid
  hiddenAllergens = signal<string[]>([]);

  // Every allergen used on the menu, for the checkboxes
  allAllergens = computed(() => {
    const list: string[] = [];
    for (const item of this.items()) {
      for (const allergen of item.allergens) {
        if (!list.includes(allergen)) {
          list.push(allergen);
        }
      }
    }
    return list.sort();
  });

  // The items left after the allergen filter
  visibleItems = computed(() => {
    return this.items().filter((item) => {
      // Keep the item only if it has none of the hidden allergens
      return !item.allergens.some((allergen) => this.hiddenAllergens().includes(allergen));
    });
  });

  // Categories that still have items in them
  categories = computed(() => {
    const names: string[] = [];
    for (const item of this.visibleItems()) {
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
    return this.visibleItems().filter((item) => item.category === category);
  }

  // Runs when a checkbox is clicked: adds or removes that allergen
  toggleAllergen(allergen: string) {
    if (this.hiddenAllergens().includes(allergen)) {
      this.hiddenAllergens.set(this.hiddenAllergens().filter((a) => a !== allergen));
    } else {
      this.hiddenAllergens.set([...this.hiddenAllergens(), allergen]);
    }
  }
}