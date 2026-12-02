-- Run this in your Supabase SQL editor (Dashboard → SQL Editor → New query)

-- Orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at timestamptz DEFAULT now() NOT NULL,
  payment_date timestamptz,
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  location text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'pre-order', 'hold pre-order', 'processing', 'confirmed', 'shipped', 'completed', 'cancelled', 'refunded')),
  estimated_total numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  delivery_method text,
  payment_method text,
  items jsonb NOT NULL DEFAULT '[]'
);

-- Products table
CREATE TABLE IF NOT EXISTS products (
  id text PRIMARY KEY,
  name text NOT NULL,
  sku text,
  price numeric NOT NULL DEFAULT 0,
  sale_price numeric,
  cost numeric NOT NULL DEFAULT 0,
  stock integer NOT NULL DEFAULT 0,
  brands text,
  image text NOT NULL DEFAULT '',
  main_image text,
  gallery_images text[] NOT NULL DEFAULT '{}',
  social_image text,
  brand_id uuid REFERENCES taxonomy(id) ON DELETE SET NULL,
  category_ids uuid[] NOT NULL DEFAULT '{}',
  tag_ids uuid[] NOT NULL DEFAULT '{}',
  pre_order boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- Seed existing products
INSERT INTO products (id, name, price, image, status, sort_order) VALUES
  ('prod-01', 'BX-51 String Launcher (Black x Green)', 629, '/assets/string-launcher.webp', 'inactive', 1),
  ('prod-02', 'CX-13 Bahamut Blitz BK1-50I', 999, '/assets/blitz-bahamut.webp', 'active', 2),
  ('prod-03', 'CX-14 Knight Fortress GV8-70UN', 999, '/assets/knigh-fortress.webp', 'active', 3),
  ('prod-04', 'CX15 Ragna Rage FE4-55Y', 649, '/assets/ragna-rage.webp', 'active', 4),
  ('prod-05', 'CX-18 Random Booster Brachio Whip Select', 649, '/assets/brachio-whip.webp', 'inactive', 5),
  ('prod-06', 'G1682 Fort Hornet R7-60T', 1199, '/assets/fort-hornet.webp', 'active', 6),
  ('prod-07', 'G1534 Keel Shark 1-60Q', 899, '/assets/keel-shark-1-60.webp', 'active', 7),
  ('prod-08', 'G2738 Stun Medusa 9-60GB', 1199, '/assets/stun-medusa.webp', 'inactive', 8),
  ('prod-09', 'G1669 Tide Whale 5-80E', 799, '/assets/tide-whale.webp', 'active', 9)
ON CONFLICT (id) DO NOTHING;

-- Taxonomy table (brands, categories, tags)
CREATE TABLE IF NOT EXISTS taxonomy (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  type text NOT NULL CHECK (type IN ('brand', 'category', 'tag')),
  name text NOT NULL,
  description text,
  slug text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  UNIQUE (type, slug)
);

-- Customers table (linked to Supabase Auth)
CREATE TABLE IF NOT EXISTS customers (
  id uuid REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  first_name text NOT NULL DEFAULT '',
  last_name text NOT NULL DEFAULT '',
  email text NOT NULL,
  auth_provider text NOT NULL DEFAULT 'email',
  billing_address_1 text NOT NULL DEFAULT '',
  billing_address_2 text NOT NULL DEFAULT '',
  billing_city text NOT NULL DEFAULT '',
  billing_postcode text NOT NULL DEFAULT '',
  billing_region text NOT NULL DEFAULT 'Philippines',
  billing_state text NOT NULL DEFAULT '',
  billing_phone text NOT NULL DEFAULT '',
  shipping_address_1 text NOT NULL DEFAULT '',
  shipping_address_2 text NOT NULL DEFAULT '',
  shipping_city text NOT NULL DEFAULT '',
  shipping_postcode text NOT NULL DEFAULT '',
  shipping_region text NOT NULL DEFAULT 'Philippines',
  shipping_state text NOT NULL DEFAULT '',
  shipping_phone text NOT NULL DEFAULT '',
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "customers_select_own" ON customers FOR SELECT USING (auth.uid() = id);
CREATE POLICY "customers_insert_own" ON customers FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "customers_update_own" ON customers FOR UPDATE USING (auth.uid() = id);

-- Auto-create customer record on new auth user.
--
-- For OAuth providers (Google) we only get a single display name
-- ("full_name" / "name"), never separate first/last fields, so it has to be
-- split. The last word is always treated as the last name and everything
-- before it as the first name — e.g. "Paul Dominic Pedro" becomes first name
-- "Paul Dominic", last name "Pedro" (NOT "Paul" / "Dominic", which drops the
-- real surname whenever the name has 3+ words).
CREATE OR REPLACE FUNCTION public.handle_new_customer()
RETURNS trigger AS $$
DECLARE
  full_name text := trim(COALESCE(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''));
  fname text;
  lname text;
BEGIN
  IF full_name = '' THEN
    fname := COALESCE(new.raw_user_meta_data->>'given_name', '');
    lname := COALESCE(new.raw_user_meta_data->>'family_name', '');
  ELSIF position(' ' IN full_name) = 0 THEN
    fname := full_name;
    lname := '';
  ELSE
    fname := trim(regexp_replace(full_name, '\s+\S+$', ''));
    lname := regexp_replace(full_name, '^.*\s', '');
  END IF;

  INSERT INTO public.customers (id, email, auth_provider, first_name, last_name)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_app_meta_data->>'provider', 'email'),
    fname,
    lname
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_customer();

-- Ledger table (income/expense entries, e.g. BIR books)
CREATE TABLE IF NOT EXISTS ledger (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL,
  source text NOT NULL DEFAULT '',
  type text NOT NULL CHECK (type IN ('incoming', 'outgoing')),
  amount numeric NOT NULL DEFAULT 0,
  entry_date timestamptz NOT NULL DEFAULT now()
);

-- Site content (editable storefront copy, managed in /admin/content). One row per
-- section (currently just "hero"); `value` is that section's JSON payload. A
-- missing row falls back to the defaults in lib/site-content.ts.
CREATE TABLE IF NOT EXISTS site_content (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}',
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- Enable RLS with no policies (default-deny for the anon/authenticated Data API).
-- All reads/writes in this app go through server-side API routes using the
-- service-role key (lib/supabase.ts), which always bypasses RLS — so this only
-- blocks direct public access via the anon key, without breaking the app.
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE taxonomy ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger ENABLE ROW LEVEL SECURITY;

-- ─── If you already ran the old schema, run these ALTER statements instead ───
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS sku text;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS sale_price numeric;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS pre_order boolean NOT NULL DEFAULT false;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS brand_id uuid REFERENCES taxonomy(id) ON DELETE SET NULL;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS category_ids uuid[] NOT NULL DEFAULT '{}';
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS tag_ids uuid[] NOT NULL DEFAULT '{}';
-- ALTER TABLE products DROP CONSTRAINT IF EXISTS products_status_check;
-- ALTER TABLE products ADD CONSTRAINT products_status_check CHECK (status IN ('active', 'inactive'));
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS cost numeric NOT NULL DEFAULT 0;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS stock integer NOT NULL DEFAULT 0;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS brands text;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS main_image text;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS gallery_images text[] NOT NULL DEFAULT '{}';
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS social_image text;

-- ─── If you already ran the old orders schema, run these migrations ───────────
-- ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
-- ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK (status IN ('pending', 'pre-order', 'confirmed', 'shipped', 'completed', 'cancelled'));
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount numeric NOT NULL DEFAULT 0;
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_method text;
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method text;
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_number text;
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS notes text[] NOT NULL DEFAULT '{}';

-- ─── Adds the "hold pre-order" order status (run this against the live DB —
--     it currently rejects it via orders_status_check) ────────────────────────
-- ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
-- ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK (status IN ('pending', 'pre-order', 'hold pre-order', 'processing', 'confirmed', 'shipped', 'completed', 'cancelled'));

-- ─── If taxonomy table is new, just run the CREATE TABLE above ───────────────

-- ─── Admin overhaul additions (official receipt, down payment, taxable) ───────
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS official_receipt text;
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS down_payment numeric NOT NULL DEFAULT 0;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS taxable boolean NOT NULL DEFAULT false;

-- ─── Scheduled sale price ──────────────────────────────────────────────────────
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS sale_start date;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS sale_end date;

-- ─── Customer account blocking ─────────────────────────────────────────────────
-- ALTER TABLE customers ADD COLUMN IF NOT EXISTS is_blocked boolean NOT NULL DEFAULT false;
-- ALTER TABLE customers ADD COLUMN IF NOT EXISTS block_reason text;

-- ─── Per-product maximum purchase limit ────────────────────────────────────────
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS max_purchase_enabled boolean NOT NULL DEFAULT false;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS max_purchase_limit integer;

-- ─── Order shipping fee (null = not yet set / TBA) ─────────────────────────────
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_fee numeric;

-- ─── Facebook link (required on pre-order, checkout & account info forms) ──────
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS facebook text;
-- ALTER TABLE customers ADD COLUMN IF NOT EXISTS facebook_url text;

-- ─── Fix Google sign-up name splitting (last word = last name) ────────────────
-- The trigger function only needs replacing — re-run the updated
-- `CREATE OR REPLACE FUNCTION public.handle_new_customer()` block above in
-- the Supabase SQL editor. It only affects customer rows created from here
-- on; existing customers who signed up while the bug was live keep whatever
-- name they already have (fix manually in /admin/customers if needed).

-- ─── Order payment date & "refunded" status (run this against the live DB) ────
-- payment_date is nullable: null means "same as the order date" (created_at).
-- BIR and analytics use COALESCE(payment_date, created_at).
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_date timestamptz;
-- ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
-- ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK (status IN ('pending', 'pre-order', 'hold pre-order', 'processing', 'confirmed', 'shipped', 'completed', 'cancelled', 'refunded'));

-- ─── "Sneak Peek" products + editable site content (run this against the live DB) ─
-- A sneak-peek product is shown on the storefront but can't be bought, added to
-- the cart or pre-ordered (and it can't be a pre-order product at the same time).
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS sneak_peek boolean NOT NULL DEFAULT false;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS sneak_peek_note text;
-- CREATE TABLE IF NOT EXISTS site_content (
--   key text PRIMARY KEY,
--   value jsonb NOT NULL DEFAULT '{}',
--   updated_at timestamptz DEFAULT now() NOT NULL
-- );
-- ALTER TABLE site_content ENABLE ROW LEVEL SECURITY;

-- ─── "New Arrival" flag with auto-expiring schedule (run against the live DB) ──
-- new_arrival_until is checked at read-time (new_arrival_until IS NULL OR > now());
-- nothing flips the boolean itself — expired items just stop matching the query.
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS new_arrival boolean NOT NULL DEFAULT false;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS new_arrival_until timestamptz;

-- ─── Supabase Storage ─────────────────────────────────────────────────────────
-- 1. Go to Storage → New bucket
-- 2. Name: product-images
-- 3. Public bucket: YES (toggle on)
-- 4. Click Create bucket

-- ─── Pre-order down payment (run this against the live DB) ────────────────────
-- When down_payment_required is on (pre-order products only), the customer pays
-- down_payment_price per unit upfront and the order is saved as "hold pre-order".
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS down_payment_required boolean NOT NULL DEFAULT false;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS down_payment_price numeric;

-- ─── Bundle products (run this against the live DB) ───────────────────────────
-- A bundle groups several products under one price. `items` is
-- [{ "product_id": "...", "qty": 1 }, ...]. Bundles have no stock of their own:
-- availability is the lowest stock among the included products. Ordering a
-- bundle saves the individual products on the order (at their normal price) plus
-- a discount for the price difference and a note naming the bundle.
-- CREATE TABLE IF NOT EXISTS bundles (
--   id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
--   name text NOT NULL,
--   price numeric NOT NULL DEFAULT 0,
--   image text,
--   items jsonb NOT NULL DEFAULT '[]',
--   status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
--   sort_order integer NOT NULL DEFAULT 0,
--   created_at timestamptz DEFAULT now() NOT NULL,
--   updated_at timestamptz DEFAULT now() NOT NULL
-- );
-- ALTER TABLE bundles ENABLE ROW LEVEL SECURITY;

-- ─── "Bundle Product Only" flag (run this against the live DB) ────────────────
-- A bundle-only product can't be added to the cart or ordered on its own — only
-- as part of a bundle that includes it.
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS bundle_only boolean NOT NULL DEFAULT false;

-- ─── Order proof images (run this against the live DB) ────────────────────────
-- Proof of payment / proof of purchase screenshots uploaded in /admin/orders/[id].
-- Each entry: { "url": "...", "type": "payment" | "purchase", "uploaded_at": "<iso>" }.
-- Files live in the product-images bucket under order-proofs/.
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS proof_images jsonb NOT NULL DEFAULT '[]';

-- ─── Customer proof of payment + OCR verification (run this against the live DB) ─
-- /checkout and /pre-order require a payment screenshot. It's read with
-- Tesseract.js (amount, reference number, date); a match auto-confirms the order
-- (checkout → confirmed, pre-order → pre-order), anything else goes to
-- pending / hold pre-order. Files live in product-images under payment-proofs/.
-- payment_reference is used to catch the same receipt on two orders.
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS proof_images jsonb NOT NULL DEFAULT '[]';
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_reference text;
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_verification jsonb;
-- CREATE INDEX IF NOT EXISTS orders_payment_reference_idx ON orders (payment_reference);

-- ─── J&T Express shipping (run this against the live DB) ──────────────────────
-- Products: the J&T pouch each ships in (null = priced by weight), the per-order
-- quantity that bumps it to a medium / large pouch, and weight in kg per unit.
-- Orders: the J&T province/city ids picked at checkout and the receiver name.
-- delivery_method ("J&T Express" / "Pickup") and shipping_fee already exist.
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS pouch_size text CHECK (pouch_size IN ('small', 'medium', 'large'));
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS pouch_upgrade_medium_qty integer;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS pouch_upgrade_large_qty integer;
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS weight numeric;
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_name text;
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS billing_province_id text;
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS billing_city_id text;
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_province_id text;
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_city_id text;

-- ─── Ledger compute switch (run this against the live DB) ─────────────────────
-- Off = the row stays listed on /admin/ledger but is left out of the totals.
-- ALTER TABLE ledger ADD COLUMN IF NOT EXISTS computed boolean NOT NULL DEFAULT true;
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS ledger_computed boolean NOT NULL DEFAULT true;

-- ─── Favorites (heart) + waitlist (run this against the live DB) ──────────────
-- favorites: a customer "hearts" a product (/product/[slug]); shown in /account/favorites.
-- waitlist: a customer asks to be notified when an out-of-stock / sneak-peek product
-- is available; shown in /account/waitlist.
-- CREATE TABLE IF NOT EXISTS favorites (
--   customer_id uuid REFERENCES customers(id) ON DELETE CASCADE,
--   product_id text REFERENCES products(id) ON DELETE CASCADE,
--   created_at timestamptz DEFAULT now() NOT NULL,
--   PRIMARY KEY (customer_id, product_id)
-- );
-- CREATE TABLE IF NOT EXISTS waitlist (
--   customer_id uuid REFERENCES customers(id) ON DELETE CASCADE,
--   product_id text REFERENCES products(id) ON DELETE CASCADE,
--   created_at timestamptz DEFAULT now() NOT NULL,
--   PRIMARY KEY (customer_id, product_id)
-- );
-- ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE waitlist ENABLE ROW LEVEL SECURITY;

-- ─── Exclude a product from the Est. Total / Total Profit totals (run against the live DB) ──
-- Default on (included). Turn off in /admin/products for products that shouldn't count toward
-- the inventory value / profit totals shown at the top of the page (samples, giveaways, etc).
-- ALTER TABLE products ADD COLUMN IF NOT EXISTS include_in_totals boolean NOT NULL DEFAULT true;

-- ─── Per-bundle maximum purchase limit (run this against the live DB) ─────────
-- Same rolling window as the per-product limit. `orders.bundles` records which
-- bundles an order bought ([{ "id": "...", "qty": 1 }, ...]) so past bundle
-- purchases can be counted against the limit.
-- ALTER TABLE bundles ADD COLUMN IF NOT EXISTS max_purchase_enabled boolean NOT NULL DEFAULT false;
-- ALTER TABLE bundles ADD COLUMN IF NOT EXISTS max_purchase_limit integer;
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS bundles jsonb NOT NULL DEFAULT '[]';

-- ─── Flaker accounts (run this against the live DB) ───────────────────────────
-- A flaker can still buy through /checkout but can't place orders on /pre-order.
-- ALTER TABLE customers ADD COLUMN IF NOT EXISTS is_flaker boolean NOT NULL DEFAULT false;
-- ALTER TABLE customers ADD COLUMN IF NOT EXISTS flaker_reason text;

-- ─── Sub orders (run this against the live DB) ────────────────────────────────
-- An order can be split into sub orders: groups of its items that ship separately,
-- each with its own delivery method and delivery fee. Each item in orders.items
-- carries an optional "sub_order_id". This column holds the groups:
--   [{ "id": "main", "name": "Main order", "delivery_method": "J&T Express", "shipping_fee": 120 },
--    { "id": "sub_x1", "name": "Sub order 1", "delivery_method": "J&T Express", "shipping_fee": 95 }]
-- It stays '[]' for orders without sub orders. When it isn't empty, orders.shipping_fee
-- is the SUM of every delivery fee, so totals elsewhere stay right; the "main" entry
-- keeps the main order's own fee.
-- A batch can also carry items of the same customer's OTHER orders, so one delivery fee
-- covers them: "linked_items": [{ "order_id": "<uuid>", "item_id": "it_ab12", "qty": 2 }].
-- The item stays on its own order (and is billed there); items are matched by the stable
-- "item_id" each line in orders.items carries. No extra column or table is needed.
-- ALTER TABLE orders ADD COLUMN IF NOT EXISTS sub_orders jsonb NOT NULL DEFAULT '[]';
