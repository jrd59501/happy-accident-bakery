import { Routes } from '@angular/router';
import { Menu } from './menu/menu';
import { Item } from './item/item';

export const routes: Routes = [
  { path: '', redirectTo: 'menu', pathMatch: 'full' },
  { path: 'menu', component: Menu },
  { path: 'menu/:id', component: Item },
];