export type AppMode = 'server' | 'demo';

export interface Category {
  id: string;
  name: string;
  sort_order: number;
}

export interface OptionChoice {
  id: string;
  label: string;
  extra_price_etb: number;
}

export interface ItemOption {
  id: string;
  item_id: string;
  label: string;
  type: 'single' | 'multiple';
  required: boolean;
  choices: OptionChoice[];
}

export interface MenuItem {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price_etb: number;
  image_url: string;
  is_available: boolean;
  sort_order: number;
  options: ItemOption[];
}

export interface RestaurantTable {
  id: string;
  number: number;
  label: string;
  is_active: boolean;
}

export interface SelectedOptionInput {
  option_id: string;
  choice_ids: string[];
}

export interface ChosenOptionSnapshot {
  option_id: string;
  option_label: string;
  choices: OptionChoice[];
}

export interface CartLine {
  cart_line_id: string;
  item_id: string;
  item_name: string;
  base_price_etb: number;
  unit_price_etb: number;
  image_url: string;
  quantity: number;
  selected_options: SelectedOptionInput[];
  chosen_summary: ChosenOptionSnapshot[];
  note: string;
}

export type OrderStatus = 'received' | 'preparing' | 'ready' | 'served' | 'cancelled';

export interface OrderLine {
  id: string;
  item_id: string;
  item_name_snapshot: string;
  unit_price_snapshot: number;
  quantity: number;
  chosen_options: ChosenOptionSnapshot[];
  note: string;
}

export interface Order {
  id: string;
  order_number: string;
  order_key: string;
  table_number: number;
  status: OrderStatus;
  total_etb: number;
  created_at: string;
  updated_at: string;
  lines: OrderLine[];
}

export type WaiterRequestType =
  | 'Assistance'
  | 'Napkins / Cutlery'
  | 'Water'
  | 'The bill'
  | 'Other';

export interface WaiterRequest {
  id: string;
  table_number: number;
  type: WaiterRequestType;
  note: string;
  status: 'open' | 'resolved';
  created_at: string;
  resolved_at: string | null;
}

export type StaffRole = 'staff' | 'manager';

export interface StaffUser {
  id: string;
  username: string;
  name: string;
  role: StaffRole;
}

export interface StaffSession {
  token: string;
  expiresAt: number;
  user: StaffUser;
}

export interface MenuPayload {
  categories: Category[];
  items: MenuItem[];
  tables: RestaurantTable[];
}
