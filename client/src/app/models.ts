export interface ItemOption {
  id: number;
  menu_item_id: number;
  group_name: string;
  name: string;
  price_change: string;
}

export interface MenuItem {
  id: number;
  name: string;
  description: string;
  category: string;
  base_price: string;
  photo_url: string | null;
  allergens: string[];
  is_custom_cake: boolean;
  is_sold_out: boolean;
  options: ItemOption[];
}

export interface CartItem {
  menuItemId: number;
  name: string;
  options: { group: string; name: string }[];
  optionIds: number[];
  quantity: number;
  unitPrice: number;
  isCustomCake: boolean;
  cakeMessage: string;
}

// Hours, closed days, and tax from GET /api/checkout/info
export interface CheckoutInfo {
  today: string;
  taxRate: number;
  cakeLimit: number;
  cakeNoticeDays: number;
  openDays: number[];
  openTime: string;
  closeTime: string;
  closedDays: string[];
}

// What Angular sends to POST /api/checkout (no prices, the server sets those)
export interface OrderRequest {
  customerName: string;
  email: string;
  phone: string;
  pickupDate: string;
  pickupTime: string;
  specialRequests: string;
  items: {
    menuItemId: number;
    optionIds: number[];
    quantity: number;
    cakeMessage: string;
  }[];
}

// What the server sends back: the Stripe page to send the customer to
export interface OrderResult {
  orderId: number;
  url: string;
}

// The order shown on the confirmation page
export interface OrderConfirmation {
  orderId: number;
  customerName: string;
  status: string;
  total: number;
  pickupDate: string;
  pickupTime: string;
  items: {
    name: string;
    options: { group: string; name: string }[];
    quantity: number;
    cakeMessage: string | null;
  }[];
}

// An order looked up by its cancel link
export interface CancelInfo {
  orderId: number;
  customerName: string;
  status: string;
  total: number;
  pickupDate: string;
  pickupTime: string;
  items: {
    name: string;
    options: { group: string; name: string }[];
    quantity: number;
    cakeMessage: string | null;
  }[];
  canCancel: boolean;
  reason: string;
}

// A logged-in staff member or customer
export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: 'customer' | 'staff';
}

// One row on the "My orders" list
export interface MyOrder {
  orderId: number;
  status: string;
  total: number;
  pickupDate: string;
  pickupTime: string;
  cancelToken: string;
}

// One order on the staff orders page
export interface StaffOrder {
  orderId: number;
  customerName: string;
  email: string;
  phone: string;
  status: string;
  total: number;
  refunded: number;
  specialRequests: string;
  pickupTime: string;
  items: {
    name: string;
    options: { group: string; name: string }[];
    quantity: number;
    cakeMessage: string | null;
  }[];
}

// A day the bakery is closed
export interface ClosedDay {
  id: number;
  date: string;
  reason: string | null;
}

// Settings staff can change
export interface Settings {
  taxRate: number;
  cakeLimit: number;
  cakeNoticeDays: number;
  openDays: number[];
  openTime: string;
  closeTime: string;
}

// What the staff menu form sends to the server
export interface MenuItemForm {
  name: string;
  description: string;
  category: string;
  basePrice: number;
  allergens: string[];
  isCustomCake: boolean;
  isSoldOut: boolean;
  isActive: boolean;
}

// A gallery photo. tab is 'food', 'bakery', or 'custom_cakes'.
export interface GalleryPhoto {
  id: number;
  tab: string;
  imageUrl: string;
  caption: string | null;
}

// Sales numbers for the staff reports page
export interface Report {
  netSales: number;
  refunded: number;
  orders: number;
  tax: number;
  byDay: { date: string; orders: number; sales: number }[];
  topItems: { name: string; quantity: number; sales: number }[];
}

// One server error from errors.log, for Staff > Errors
export interface ErrorEntry {
  time: string;
  method: string;
  path: string;
  message: string;
  stack?: string;
}
