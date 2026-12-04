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