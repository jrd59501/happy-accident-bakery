import { Injectable, computed, signal } from '@angular/core';
import { CartItem } from '../models';

@Injectable({ providedIn: 'root' })
export class CartService {
  items = signal<CartItem[]>(this.load());

  count = computed(() => {
    let total = 0;
    for (const item of this.items()) {
      total += item.quantity;
    }
    return total;
  });

  subtotal = computed(() => {
    let total = 0;
    for (const item of this.items()) {
      total += item.unitPrice * item.quantity;
    }
    return total;
  });

  add(item: CartItem) {
    this.items.update((items) => [...items, item]);
    this.save();
  }

  remove(index: number) {
    this.items.update((items) => items.filter((_, i) => i !== index));
    this.save();
  }

  clear() {
    this.items.set([]);
    this.save();
  }

  private save() {
    try {
      localStorage.setItem('cart', JSON.stringify(this.items()));
    } catch {}
  }

  private load(): CartItem[] {
    try {
      const saved = localStorage.getItem('cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }
}
