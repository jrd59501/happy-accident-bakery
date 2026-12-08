import { Component, inject, signal, computed } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MenuService } from '../../services/menu.service';
import { MenuItem } from '../../models';
import { CartService } from '../../services/cart.service';

@Component({
  selector: 'app-item',
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './item.html',
})
export class Item {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private menuService = inject(MenuService);
  private cart = inject(CartService);

  // Lets the HTML use Number() to turn price text into a number
  Number = Number;

  item = signal<MenuItem | null>(null);
  notFound = signal(false);
  quantity = signal(1);
  cakeMessage = signal('');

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

    this.menuService.getItem(id).subscribe({
      next: (item) => {
        this.item.set(item);

        // Start with the first option in each group picked
        const firstPicks: Record<string, number> = {};
        for (const option of item.options) {
          if (!(option.group_name in firstPicks)) {
            firstPicks[option.group_name] = option.id;
          }
        }
        this.selected.set(firstPicks);
      },
      // A bad or hidden item id, like /menu/999
      error: (err) => {
        if (err.status === 404) {
          this.notFound.set(true);
        }
      },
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

  addToCart() {
    const item = this.item();
    if (!item) return;

    // The options they picked
    const picked = item.options.filter((option) =>
      Object.values(this.selected()).includes(option.id),
    );

    this.cart.add({
      menuItemId: item.id,
      name: item.name,
      options: picked.map((option) => ({ group: option.group_name, name: option.name })),
      optionIds: picked.map((option) => option.id),
      quantity: this.quantity(),
      unitPrice: this.price() / this.quantity(),
      isCustomCake: item.is_custom_cake,
      cakeMessage: this.cakeMessage(),
    });

    // Go to the cart after adding
    this.router.navigate(['/cart']);
  }
}
