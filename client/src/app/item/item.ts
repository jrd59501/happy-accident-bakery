import { Component, inject, signal, computed } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MenuService } from '../menu.service';
import { MenuItem } from '../models';

@Component({
  selector: 'app-item',
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './item.html',
  styleUrl: './item.css',
})
export class Item {
  private route = inject(ActivatedRoute);
  private menuService = inject(MenuService);

  // Lets the HTML use Number() to turn price text into a number
  Number = Number;

  item = signal<MenuItem | null>(null);
  quantity = signal(1);

  // The option picked in each group, like { Size: 12, Flavor: 14 }
  selected = signal<Record<string, number>>({});

  // Group names like Size and Flavor
  groups = computed(() => {
    const names: string[] = [];
    for (const option of this.item()?.options ?? []) {
      if (!names.includes(option.group_name)) {
        names.push(option.group_name);
      }
    }
    return names;
  });

  // Price = base price + picked options, times quantity
  price = computed(() => {
    const item = this.item();
    if (!item) return 0;

    let total = Number(item.base_price);
    for (const option of item.options) {
      if (Object.values(this.selected()).includes(option.id)) {
        total += Number(option.price_change);
      }
    }
    return total * this.quantity();
  });

  constructor() {
    // Gets the id from the address, like /menu/5
    const id = Number(this.route.snapshot.paramMap.get('id'));

    this.menuService.getItem(id).subscribe((item) => {
      this.item.set(item);

      // Start with the first option in each group picked
      const firstPicks: Record<string, number> = {};
      for (const option of item.options) {
        if (!(option.group_name in firstPicks)) {
          firstPicks[option.group_name] = option.id;
        }
      }
      this.selected.set(firstPicks);
    });
  }

  // The options in one group
  optionsIn(group: string) {
    return this.item()?.options.filter((option) => option.group_name === group) ?? [];
  }

  pick(group: string, optionId: number) {
    this.selected.set({ ...this.selected(), [group]: optionId });
  }

  setQuantity(value: string) {
    const number = Number(value);
    this.quantity.set(number > 0 ? number : 1);
  }
}