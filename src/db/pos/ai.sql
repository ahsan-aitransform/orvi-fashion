-- ============================================================================================
-- "Ask AI" (admin): read-only login + safe views. Applied by `npm run pos:setup` when
-- AI_DB_PASSWORD is set in .env.local (re-runnable). Run as the database owner (postgres).
--
--   * role   orvi_ai   the AI's login: read-only, 5 s per query, can only use schema `ai`
--   * schema ai        views over the website's data WITHOUT phone numbers, addresses, emails,
--                      staff notes, passwords or tokens. Money in rupees, times in Pakistan time.
--
-- The AI reads table and column descriptions from the COMMENTs below (list_tables /
-- describe_table), so keep them up to date when a view changes. Views run with the owner's
-- rights: orvi_ai needs (and has) no access to web.* or any E-Footwear schema.
-- ============================================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'orvi_ai') THEN
        CREATE ROLE orvi_ai LOGIN;
    END IF;
END $$;
ALTER ROLE orvi_ai WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS
    CONNECTION LIMIT 5 PASSWORD '{{AI_DB_PASSWORD}}';
ALTER ROLE orvi_ai SET default_transaction_read_only = on;
ALTER ROLE orvi_ai SET statement_timeout = '5s';
ALTER ROLE orvi_ai SET idle_in_transaction_session_timeout = '15s';
ALTER ROLE orvi_ai SET search_path = ai;
ALTER ROLE orvi_ai SET timezone = 'Asia/Karachi';

-- Rebuilt every run so removed columns really disappear.
DROP SCHEMA IF EXISTS ai CASCADE;
CREATE SCHEMA ai AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA ai FROM PUBLIC;

-- No other schema for the AI (PUBLIC may have USAGE on public in older databases).
REVOKE ALL ON SCHEMA web FROM orvi_ai;
REVOKE CREATE ON SCHEMA public FROM orvi_ai;

COMMENT ON SCHEMA ai IS
'Orvi Fashion online store (shoes, Pakistan). Rules: money columns ending in _rs are rupees. '
'Times are Pakistan time (the session time zone is Asia/Karachi), so date(placed_at) and now() are local. '
'"Sales" / "sold" = orders whose status is not cancelled or returned. "Revenue collected" = delivered orders only (cash on delivery). '
'Order status flow: pending -> confirmed -> packed -> shipped -> out_for_delivery -> delivered; or cancelled / returned. '
'Products, sizes and stock come from the E-Footwear POS; orders, customers, coupons and reviews are the website''s own.';

-- ─── Catalogue ──────────────────────────────────────────────────────────────────────────────

CREATE VIEW ai.categories AS
SELECT id, name FROM web.categories;
COMMENT ON VIEW ai.categories IS 'Product categories.';

CREATE VIEW ai.products AS
SELECT p.id, p.code, p.name, p.category_id, c.name AS category, p.gender, p.brand,
       round(p.price / 100.0, 2) AS price_rs, p.is_active, p.is_new, p.created_at
FROM web.products p
LEFT JOIN web.categories c ON c.id = p.category_id;
COMMENT ON VIEW ai.products IS 'Products (shoe articles). One product has several sizes (ai.product_sizes).';
COMMENT ON COLUMN ai.products.code IS 'E-Footwear article code, e.g. ART-1001.';
COMMENT ON COLUMN ai.products.category_id IS '-> ai.categories.id';
COMMENT ON COLUMN ai.products.gender IS 'women, men, kids or unisex.';
COMMENT ON COLUMN ai.products.price_rs IS 'Lowest size price, rupees.';
COMMENT ON COLUMN ai.products.is_active IS 'Shown on the website.';
COMMENT ON COLUMN ai.products.is_new IS 'Added in the last 30 days.';

CREATE VIEW ai.product_sizes AS
SELECT v.id, v.product_id, p.name AS product_name, v.size, v.color, v.sku,
       round(v.price / 100.0, 2) AS price_rs, v.stock_total AS available_pairs,
       v.low_stock_threshold, v.is_active
FROM web.product_variants v
JOIN web.products p ON p.id = v.product_id;
COMMENT ON VIEW ai.product_sizes IS 'Each size/colour of a product, with pairs available across all stores.';
COMMENT ON COLUMN ai.product_sizes.product_id IS '-> ai.products.id';
COMMENT ON COLUMN ai.product_sizes.sku IS 'Barcode.';
COMMENT ON COLUMN ai.product_sizes.available_pairs IS 'Pairs that can be sold now, all stores together (on shelf minus held for online orders).';
COMMENT ON COLUMN ai.product_sizes.low_stock_threshold IS 'available_pairs at or below this = low stock.';

CREATE VIEW ai.store_stock AS
SELECT s.variant_id AS size_id, v.product_id, p.name AS product_name, v.size, v.color,
       s.store_name, s.is_primary AS is_main_store, s.on_hand AS on_shelf,
       s.held AS held_for_orders, s.stock AS available
FROM web.variant_store_stock s
JOIN web.product_variants v ON v.id = s.variant_id
JOIN web.products p ON p.id = v.product_id;
COMMENT ON VIEW ai.store_stock IS 'Stock of each size in each shop (E-Footwear stores).';
COMMENT ON COLUMN ai.store_stock.size_id IS '-> ai.product_sizes.id';
COMMENT ON COLUMN ai.store_stock.product_id IS '-> ai.products.id';
COMMENT ON COLUMN ai.store_stock.held_for_orders IS 'Pairs reserved for confirmed online orders.';
COMMENT ON COLUMN ai.store_stock.available IS 'on_shelf minus held_for_orders.';

-- ─── Sales ──────────────────────────────────────────────────────────────────────────────────

CREATE VIEW ai.customers AS
SELECT id, name, city, tags, order_count, round(total_spent / 100.0, 2) AS delivered_value_rs,
       last_order_at, created_at AS first_seen_at, user_id IS NOT NULL AS has_account
FROM web.customers
WHERE company_id = web.company_id();
COMMENT ON VIEW ai.customers IS 'Customers (one per phone number; contact details are not available here).';
COMMENT ON COLUMN ai.customers.tags IS 'Staff tags, text[]: VIP, Repeat, Wholesale, Fake orders, Blocked, or custom.';
COMMENT ON COLUMN ai.customers.order_count IS 'All orders ever placed.';
COMMENT ON COLUMN ai.customers.delivered_value_rs IS 'Lifetime value of delivered orders, rupees.';
COMMENT ON COLUMN ai.customers.has_account IS 'Signed up on the website (otherwise guest).';

CREATE VIEW ai.orders AS
SELECT id, order_number, customer_id, status::text AS status, payment_status::text AS payment_status,
       round(subtotal / 100.0, 2) AS subtotal_rs, round(discount / 100.0, 2) AS discount_rs,
       round(delivery_fee / 100.0, 2) AS delivery_fee_rs, round(total / 100.0, 2) AS total_rs,
       coupon_code, shipping_city AS city, shipping_province AS province, courier::text AS courier,
       created_at AS placed_at, confirmed_at, delivered_at
FROM web.orders
WHERE company_id = web.company_id();
COMMENT ON VIEW ai.orders IS 'Website orders (cash on delivery). Count sales with status not in (''cancelled'', ''returned'').';
COMMENT ON COLUMN ai.orders.order_number IS 'e.g. ORV-10001.';
COMMENT ON COLUMN ai.orders.customer_id IS '-> ai.customers.id';
COMMENT ON COLUMN ai.orders.status IS 'pending, confirmed, packed, shipped, out_for_delivery, delivered, cancelled, returned.';
COMMENT ON COLUMN ai.orders.payment_status IS 'unpaid until the courier collects the cash, then paid.';
COMMENT ON COLUMN ai.orders.subtotal_rs IS 'Items before discount, rupees.';
COMMENT ON COLUMN ai.orders.total_rs IS 'subtotal - discount + delivery fee, rupees.';
COMMENT ON COLUMN ai.orders.city IS 'Delivery city.';
COMMENT ON COLUMN ai.orders.placed_at IS 'When the customer placed the order.';
COMMENT ON COLUMN ai.orders.delivered_at IS 'Set when delivered (use for revenue collected).';

CREATE VIEW ai.order_items AS
SELECT i.id, i.order_id, i.product_id, i.variant_id AS size_id, i.name AS product_name, i.size, i.color,
       i.quantity, round(i.unit_price / 100.0, 2) AS unit_price_rs, round(i.line_total / 100.0, 2) AS line_total_rs,
       i.store_name
FROM web.order_items i
JOIN web.orders o ON o.id = i.order_id
WHERE o.company_id = web.company_id();
COMMENT ON VIEW ai.order_items IS 'Products in each order (one row per size). Join ai.orders for status and dates.';
COMMENT ON COLUMN ai.order_items.order_id IS '-> ai.orders.id';
COMMENT ON COLUMN ai.order_items.product_id IS '-> ai.products.id';
COMMENT ON COLUMN ai.order_items.size_id IS '-> ai.product_sizes.id';
COMMENT ON COLUMN ai.order_items.product_name IS 'Name at the time of the order.';
COMMENT ON COLUMN ai.order_items.quantity IS 'Pairs.';
COMMENT ON COLUMN ai.order_items.store_name IS 'Shop the pairs were held at / sold from (after confirmation).';

CREATE VIEW ai.order_status_history AS
SELECT h.order_id, h.status::text AS status, h.created_at AS changed_at
FROM web.order_status_history h
JOIN web.orders o ON o.id = h.order_id
WHERE o.company_id = web.company_id();
COMMENT ON VIEW ai.order_status_history IS 'Every status change of each order, e.g. to measure time from placed to delivered.';
COMMENT ON COLUMN ai.order_status_history.order_id IS '-> ai.orders.id';

CREATE VIEW ai.coupons AS
SELECT id, code, type::text AS type,
       CASE WHEN type::text = 'percent' THEN value::numeric ELSE round(value / 100.0, 2) END AS value,
       round(min_order / 100.0, 2) AS min_order_rs, round(max_discount / 100.0, 2) AS max_discount_rs,
       starts_at, expires_at, usage_limit, used_count, is_active
FROM web.coupons
WHERE company_id = web.company_id();
COMMENT ON VIEW ai.coupons IS 'Discount codes. Orders using one have ai.orders.coupon_code = code.';
COMMENT ON COLUMN ai.coupons.type IS 'percent or fixed.';
COMMENT ON COLUMN ai.coupons.value IS 'Percent (1-100) for percent coupons, rupees for fixed.';

CREATE VIEW ai.reviews AS
SELECT r.id, r.product_id, r.rating, r.title, r.comment, r.approved, r.created_at
FROM web.reviews r
WHERE r.company_id = web.company_id();
COMMENT ON VIEW ai.reviews IS 'Product reviews from customers (text is customer-written).';
COMMENT ON COLUMN ai.reviews.product_id IS '-> ai.products.id';
COMMENT ON COLUMN ai.reviews.rating IS '1 to 5 stars.';
COMMENT ON COLUMN ai.reviews.approved IS 'Published on the website.';

GRANT USAGE ON SCHEMA ai TO orvi_ai;
GRANT SELECT ON ALL TABLES IN SCHEMA ai TO orvi_ai;
-- Functions inside views are checked against the caller: these only return fixed values
-- (this website's company / store, colour swatches), no data.
GRANT EXECUTE ON FUNCTION web.company_id(), web.store_id(), web.slugify(text), web.color_hex(text) TO orvi_ai;
