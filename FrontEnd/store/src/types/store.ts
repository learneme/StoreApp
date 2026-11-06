export type UserRole = "guest" | "customer" | "staff";

export interface CustomerProfile {
  id: number;
  user: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  customer_type: "INDIVIDUAL" | "COMPANY";
  company_name: string;
  phone: string;
  contacts: CustomerContact[];
  addresses: CustomerAddress[];
  created_at: string;
}

export interface CustomerContact {
  id: number;
  contact_type: "PHONE" | "INSTAGRAM" | "TIKTOK" | "MESSENGER" | "FACEBOOK" | "WHATSAPP" | "OTHER";
  label: string;
  value: string;
  is_primary: boolean;
}

export interface CustomerAddress {
  id: number;
  label: string;
  recipient_name: string;
  phone: string;
  address_line: string;
  city: string;
  wilaya: string;
  postal_code: string;
  delivery_notes: string;
  is_default: boolean;
}

export interface Product {
  id: number;
  name: string;
  reference: string;
  image: string | null;
  description: string;
  quantity: number;
  in_stock: boolean;
  price: string;
  purchase_price?: string;
  subblock?: number;
  subblock_name?: string;
  block_name?: string;
}

export interface WishlistItem {
  id: number;
  product: Product;
  created_at: string;
}

export interface CartItem {
  id: number;
  product: Product;
  quantity: number;
  line_total: string;
  added_at: string;
}

export interface Cart {
  id: number;
  status: string;
  items: CartItem[];
  item_count: number;
  subtotal: string;
}

export interface SaleItem {
  id: number;
  product: number;
  product_name: string;
  product_reference: string;
  quantity: number;
  purchase_price: string;
  selling_price: string;
  final_unit_price: string;
  discount_reason: string;
  line_total: string;
}

export interface CashPayment {
  id: number;
  sale: number;
  amount: string;
  note: string;
  received_by_name: string;
  received_at: string;
}

export interface Delivery {
  id: number;
  sale: number;
  provider: "IN_HOUSE" | "YALIDINE" | "ALGERIA_POST" | "OTHER";
  provider_display: string;
  status: "PENDING" | "READY" | "SHIPPED" | "IN_TRANSIT" | "DELIVERED" | "FAILED" | "CANCELLED";
  status_display: string;
  recipient_name: string;
  phone: string;
  address_line: string;
  city: string;
  wilaya: string;
  postal_code: string;
  delivery_notes: string;
  tracking_number: string;
  estimated_delivery_date: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  management_task: number | null;
  created_at: string;
  updated_at: string;
}

export interface Sale {
  id: number;
  reference: string;
  customer: number | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_company_name: string;
  created_by_name: string;
  fulfillment_method: "IN_STORE" | "DELIVERY";
  status: "CONFIRMED" | "COMPLETED" | "CANCELLED";
  payment_status: "UNPAID" | "PARTIAL" | "PAID" | "REFUNDED";
  currency: string;
  subtotal: string;
  discount_total: string;
  shipping_fee: string;
  total: string;
  amount_paid: string;
  balance_due: string;
  customer_note: string;
  internal_note: string;
  created_at: string;
  completed_at: string | null;
  cancelled_at: string | null;
  items: SaleItem[];
  payments: CashPayment[];
  delivery?: Delivery | null;
}

export interface ProformaItem {
  id: number;
  product: number;
  product_name: string;
  product_reference: string;
  quantity: number;
  unit_price: string;
  final_unit_price: string;
  line_total: string;
}

export interface Proforma {
  id: number;
  reference: string;
  customer: number;
  customer_name: string;
  created_by: number;
  status: "DRAFT" | "ISSUED" | "ACCEPTED" | "EXPIRED" | "CONVERTED" | "CANCELLED";
  currency: string;
  subtotal: string;
  discount_total: string;
  total: string;
  valid_until: string | null;
  note: string;
  converted_sale: number | null;
  created_at: string;
  items: ProformaItem[];
}

export interface CustomerListItem extends CustomerProfile {
  id: number;
}

export interface StockMovement {
  id: number;
  product_id: number;
  product_name: string;
  reference: string;
  action_type: "IN" | "OUT" | "ADJUSTMENT";
  quantity: number;
  note: string;
  user: string;
  update_date: string;
}

export interface MostSoldRow {
  product_id: number;
  product_name: string;
  product_reference: string;
  units_sold: number;
  revenue: string;
}

export interface ApiPage<T> {
  items: T[];
  count: number;
  next: string | null;
  previous: string | null;
}
