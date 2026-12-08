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

// Each title shows in the browser tab, and screen readers read it when the page changes
export const routes: Routes = [
  { path: '', redirectTo: 'menu', pathMatch: 'full' },
  { path: 'menu', component: Menu, title: 'Menu · Happy Accident Bakery' },
  { path: 'menu/:id', component: Item, title: 'Menu item · Happy Accident Bakery' },
  { path: 'cart', component: Cart, title: 'Cart · Happy Accident Bakery' },
  { path: 'checkout', component: Checkout, title: 'Checkout · Happy Accident Bakery' },
  { path: 'order-confirmed', component: OrderConfirmed, title: 'Order confirmed · Happy Accident Bakery' },
  { path: 'cancel/:token', component: Cancel, title: 'Cancel order · Happy Accident Bakery' },
  { path: 'gallery', component: Gallery, title: 'Gallery · Happy Accident Bakery' },
  { path: 'login', component: Login, title: 'Log in · Happy Accident Bakery' },
  { path: 'account', component: Account, canActivate: [loginGuard], title: 'My account · Happy Accident Bakery' },
  {
    path: 'staff',
    component: Staff,
    canActivate: [staffGuard],
    children: [
      { path: '', component: StaffOrders, title: 'Staff orders · Happy Accident Bakery' },
      { path: 'menu', component: StaffMenu, title: 'Staff menu · Happy Accident Bakery' },
      { path: 'photos', component: StaffPhotos, title: 'Staff photos · Happy Accident Bakery' },
      { path: 'closed-days', component: StaffClosedDays, title: 'Closed days · Happy Accident Bakery' },
      { path: 'settings', component: StaffSettings, title: 'Settings · Happy Accident Bakery' },
      { path: 'reports', component: StaffReports, title: 'Reports · Happy Accident Bakery' },
    ],
  },
];
