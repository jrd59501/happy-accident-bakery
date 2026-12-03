// The shape of a menu item coming from the server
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
  description: string | null;
  category: string;
  base_price: string;
  photo_url: string | null;
  allergens: string[];
  is_custom_cake: boolean;
  is_sold_out: boolean;
  options: ItemOption[];
}