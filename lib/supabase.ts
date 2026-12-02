import { createClient } from "@supabase/supabase-js";
import type { PaymentVerification } from "@/lib/payment-proof";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export const supabase = createClient(url, key);

export type OrderStatus = "pending" | "pre-order" | "hold pre-order" | "processing" | "confirmed" | "shipped" | "completed" | "cancelled" | "refunded";

export type OrderItem = {
  product_id?: string | null;
  product: string;
  qty: number;
  unit_price: number;
  subtotal: number;
  /** Per-item taxable override set on the order. Missing = follow the product's own `taxable`. */
  taxable?: boolean;
  /** Which sub order this item ships in (an id from Order.sub_orders). Missing = the main order. */
  sub_order_id?: string;
  /** Stable id of this line. Another order's batch links to the item by it. */
  item_id?: string;
  /** Current product thumbnail, attached at read time for display — not stored on the row. */
  image?: string | null;
  /** Current product slug, attached at read time for linking to /product/[slug] — not stored on the row. */
  slug?: string | null;
};

export type Order = {
  id: string;
  order_number: number | null;
  created_at: string;
  /** When the order was paid. null = not set, falls back to `created_at`. */
  payment_date: string | null;
  customer_id: string | null;
  name: string;
  email: string;
  phone: string;
  location: string;
  facebook: string | null;
  status: OrderStatus;
  estimated_total: number;
  discount: number;
  delivery_method: string | null;
  payment_method: string | null;
  tracking_number: string | null;
  shipping_fee: number | null;
  official_receipt: string | null;
  down_payment: number;
  items: OrderItem[];
  billing_address_1: string;
  billing_address_2: string;
  billing_city: string;
  billing_state: string;
  billing_postcode: string;
  billing_region: string;
  billing_phone: string;
  shipping_address_1: string;
  shipping_address_2: string;
  shipping_city: string;
  shipping_state: string;
  shipping_postcode: string;
  shipping_region: string;
  shipping_phone: string;
  notes: string[];
  /** Proof of payment / purchase screenshots. Missing until the column is added. */
  proof_images?: OrderProofImage[];
  /** Reference number read from the customer's proof of payment (OCR). */
  payment_reference?: string | null;
  /** What OCR read from the proof of payment and whether it matched. */
  payment_verification?: PaymentVerification | null;
  /**
   * Groups of items that ship separately, each with its own delivery fee. Empty/missing = no
   * sub orders. When set, shipping_fee is the sum of every group's fee; the "main" entry
   * holds the main order's own fee.
   */
  sub_orders?: SubOrderInfo[];
  /** False = this order's /admin/ledger row is left out of the totals. Missing = on. */
  ledger_computed?: boolean;
};

/** Items of the customer's OTHER orders that ship in a batch. They stay on (and are billed with) their own order. */
export type LinkedItem = { order_id: string; item_id: string; qty: number };

export type SubOrderInfo = {
  id: string;
  name: string;
  delivery_method: string | null;
  shipping_fee: number | null;
  /** The batch's own waybill / tracking number. */
  tracking_number?: string | null;
  /** The batch's own status (same values as an order's). Missing = follows the order's status. */
  status?: string | null;
  /** Items of other orders (same customer) that ship in this batch, so one delivery fee covers them. */
  linked_items?: LinkedItem[];
};

export type OrderProofType = "payment" | "purchase";

export type OrderProofImage = { url: string; type: OrderProofType; uploaded_at: string };

export type TaxonomyType = "brand" | "category" | "tag";

export type Taxonomy = {
  id: string;
  type: TaxonomyType;
  name: string;
  description: string | null;
  slug: string;
  created_at: string;
};

export type DbProduct = {
  id: string;
  name: string;
  sku: string | null;
  price: number;
  sale_price: number | null;
  /** Sale window (YYYY-MM-DD, Manila, inclusive). Null = open-ended. */
  sale_start?: string | null;
  sale_end?: string | null;
  cost: number;
  stock: number;
  brands: string | null;
  brand_id: string | null;
  category_ids: string[];
  tag_ids: string[];
  image: string;
  main_image: string | null;
  gallery_images: string[];
  social_image: string | null;
  pre_order: boolean;
  pre_order_note: string | null;
  /** Pre-order only: customer must pay a down payment upfront (order is saved as "hold pre-order"). */
  down_payment_required: boolean;
  /** Down payment per unit, when required. */
  down_payment_price: number | null;
  sneak_peek: boolean;
  sneak_peek_note: string | null;
  /** Only sold as part of a bundle — can't be added to the cart on its own. */
  bundle_only: boolean;
  taxable: boolean;
  /** Counted in /admin/products' Est. Total / Total Profit when true (default). */
  include_in_totals: boolean;
  max_purchase_enabled: boolean;
  max_purchase_limit: number | null;
  new_arrival: boolean;
  new_arrival_until: string | null;
  /** J&T pouch this product ships in. Null = priced by weight. */
  pouch_size: "small" | "medium" | "large" | null;
  /** Units (of this product) on one order that need a medium pouch instead. */
  pouch_upgrade_medium_qty: number | null;
  /** Units (of this product) on one order that need a large pouch instead. */
  pouch_upgrade_large_qty: number | null;
  /** Kilograms per unit. */
  weight: number | null;
  status: "active" | "inactive";
  slug: string | null;
  description: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};
