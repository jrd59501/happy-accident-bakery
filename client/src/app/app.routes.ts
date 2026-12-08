import { Routes } from '@angular/router';
import { Menu } from './menu/menu';
import { Item } from './item/item';
import { Cart } from './cart/cart';
import { Checkout } from './checkout/checkout';
import { OrderConfirmed } from './order-confirmed/order-confirmed';
import { Cancel } from './cancel/cancel';
import { Login } from './login/login';
import { Account } from './account/account';
import { Staff } from './staff/staff';
import { StaffOrders } from './staff-orders/staff-orders';
import { StaffMenu } from './staff-menu/staff-menu';
import { StaffClosedDays } from './staff-closed-days/staff-closed-days';
import { StaffSettings } from './staff-settings/staff-settings';
import { StaffPhotos } from './staff-photos/staff-photos';
import { StaffReports } from './staff-reports/staff-reports';
import { Gallery } from './gallery/gallery';
import { loginGuard, staffGuard } from './auth.guards';

export const routes: Routes = [
  { path: '', redirectTo: 'menu', pathMatch: 'full' },
  { path: 'menu', component: Menu },
  { path: 'menu/:id', component: Item },
  { path: 'cart', component: Cart },
  { path: 'checkout', component: Checkout },
  { path: 'order-confirmed', component: OrderConfirmed },
  { path: 'cancel/:token', component: Cancel },
  { path: 'gallery', component: Gallery },
  { path: 'login', component: Login },
  { path: 'account', component: Account, canActivate: [loginGuard] },
  {
    path: 'staff',
    component: Staff,
    canActivate: [staffGuard],
    children: [
      { path: '', component: StaffOrders },
      { path: 'menu', component: StaffMenu },
      { path: 'photos', component: StaffPhotos },
      { path: 'closed-days', component: StaffClosedDays },
      { path: 'settings', component: StaffSettings },
      { path: 'reports', component: StaffReports },
    ],
  },
];
