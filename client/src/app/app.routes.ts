import { Routes } from '@angular/router';
import { Menu } from './menu/menu';
import { Item } from './item/item';
import { Cart } from './cart/cart';
import { Checkout } from './checkout/checkout';

export const routes: Routes = [
  { path: '', redirectTo: 'menu', pathMatch: 'full' },
  { path: 'menu', component: Menu },
  { path: 'menu/:id', component: Item },
  { path: 'cart', component: Cart },
  { path: 'checkout', component: Checkout },
];