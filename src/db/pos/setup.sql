-- ============================================================================================
-- Orvi website  <->  E-Footwear POS: one-time (re-runnable) database setup.
--
-- Run with the DATABASE OWNER login (postgres) via `npm run pos:setup`, which fills in the
-- {{placeholders}} from .env.local. Never run as the website login.
--
-- What it creates (nothing in E-Footwear's own schemas is changed):
--   * role  orvi_web      the website's login: no access to any E-Footwear schema
--   * schema web          the website's own tables (created by Drizzle migrations) and the
--                          read-only catalogue views below
--   * web.company_id()    / web.store_id(): the one company and store this website belongs to,
--                          fixed here, so the website login cannot switch to another company
--   * views               web.categories, web.products, web.product_variants, web.product_images,
--                          web.product_image_files: E-Footwear's catalogue for that company only
--
-- The views are owned by postgres and filtered by web.company_id(): the website login can read
-- them, but has no rights on catalog.*, master.*, inv.*, sales.* ... themselves.
-- ============================================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'orvi_web') THEN
        CREATE ROLE orvi_web LOGIN;
    END IF;
END $$;
ALTER ROLE orvi_web WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '{{WEB_DB_PASSWORD}}';
ALTER ROLE orvi_web SET search_path = web;

CREATE SCHEMA IF NOT EXISTS web AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA web FROM PUBLIC;
GRANT USAGE ON SCHEMA web TO orvi_web;

-- Tables and sequences that Drizzle migrations create later (as postgres) are usable by the website.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA web GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO orvi_web;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA web GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO orvi_web;

-- ─── This website's company and store ──────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION web.company_id() RETURNS uuid
    LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $f$ SELECT '{{POS_COMPANY_ID}}'::uuid $f$;

CREATE OR REPLACE FUNCTION web.store_id() RETURNS uuid
    LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $f$ SELECT '{{POS_STORE_ID}}'::uuid $f$;

CREATE OR REPLACE FUNCTION web.slugify(t text) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $f$
    SELECT trim(BOTH '-' FROM regexp_replace(lower(coalesce(t, '')), '[^a-z0-9]+', '-', 'g'))
$f$;

-- Swatch colour for E-Footwear colour names (they have no hex). Unknown names get none (gold default).
CREATE OR REPLACE FUNCTION web.color_hex(name text) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $f$
    SELECT CASE regexp_replace(lower(coalesce(name, '')), '[^a-z]', '', 'g')
        WHEN 'black' THEN '#1F1F1F'   WHEN 'white' THEN '#F5F3EE'   WHEN 'offwhite' THEN '#EFEBE0'
        WHEN 'cream' THEN '#EFE6D2'   WHEN 'beige' THEN '#D9C7A7'   WHEN 'tan' THEN '#C19A6B'
        WHEN 'camel' THEN '#C19A6B'   WHEN 'brown' THEN '#6F4E37'   WHEN 'darkbrown' THEN '#4A3426'
        WHEN 'coffee' THEN '#4B3621'  WHEN 'mustard' THEN '#D4A017' WHEN 'golden' THEN '#C8A45D'
        WHEN 'gold' THEN '#C8A45D'    WHEN 'silver' THEN '#C0C0C0'  WHEN 'grey' THEN '#8A8A8A'
        WHEN 'gray' THEN '#8A8A8A'    WHEN 'navy' THEN '#1F2A44'    WHEN 'navyblue' THEN '#1F2A44'
        WHEN 'blue' THEN '#2F5DA8'    WHEN 'skyblue' THEN '#87CEEB' WHEN 'green' THEN '#2E7D4F'
        WHEN 'olive' THEN '#708238'   WHEN 'red' THEN '#B22222'     WHEN 'maroon' THEN '#800000'
        WHEN 'pink' THEN '#E8A3B5'    WHEN 'peach' THEN '#F4C2A1'   WHEN 'purple' THEN '#6A3D9A'
        WHEN 'orange' THEN '#E8772E'  WHEN 'yellow' THEN '#E9C46A'  WHEN 'multi' THEN '#C8A45D'
        ELSE NULL
    END
$f$;

-- ─── Catalogue views (column names match the website's Drizzle definitions in src/db/catalog.ts) ──

DROP VIEW IF EXISTS web.product_image_files, web.product_images, web.product_variants, web.variant_store_stock, web.products, web.categories;

CREATE VIEW web.categories AS
SELECT c.id,
       c.name,
       web.slugify(c.name)
         || CASE WHEN count(*) OVER (PARTITION BY lower(c.name)) > 1 THEN '-' || web.slugify(d.name) ELSE '' END AS slug,
       NULL::text AS description,
       NULL::text AS image,
       c.sort_order,
       (c.is_active AND EXISTS (
            SELECT 1 FROM catalog.products p
            WHERE p.company_id = c.company_id AND p.category_id = c.id AND NOT p.is_deleted AND p.status = 'ACTIVE'
       )) AS is_active,
       c.created_at,
       coalesce(c.updated_at, c.created_at) AS updated_at
FROM master.categories c
JOIN master.departments d ON d.company_id = c.company_id AND d.id = c.department_id
WHERE c.company_id = web.company_id() AND NOT c.is_deleted;

CREATE VIEW web.products AS
WITH priced AS (
    SELECT v.product_id, min(vp.sale_price) AS min_price
    FROM catalog.variants v
    JOIN catalog.variant_prices vp ON vp.company_id = v.company_id AND vp.variant_id = v.id
    WHERE v.company_id = web.company_id() AND NOT v.is_deleted AND v.status = 'ACTIVE'
    GROUP BY v.product_id
), sold AS (
    SELECT l.product_id, sum(l.qty) AS qty
    FROM sales.invoice_lines l
    JOIN sales.invoices i ON i.company_id = l.company_id AND i.id = l.invoice_id
    WHERE l.company_id = web.company_id() AND i.status = 'POSTED'
    GROUP BY l.product_id
), base AS (
    SELECT p.*,
           pr.min_price,
           greatest(0, coalesce(s.qty, 0)) AS sold_qty,
           (p.status = 'ACTIVE' AND pr.product_id IS NOT NULL) AS live,
           g.name AS gender_name,
           b.name AS brand_name
    FROM catalog.products p
    LEFT JOIN priced pr ON pr.product_id = p.id
    LEFT JOIN sold s ON s.product_id = p.id
    LEFT JOIN master.genders g ON g.company_id = p.company_id AND g.id = p.gender_id
    LEFT JOIN master.brands b ON b.company_id = p.company_id AND b.id = p.brand_id
    WHERE p.company_id = web.company_id() AND NOT p.is_deleted
)
SELECT id,
       name,
       web.slugify(name || '-' || code) AS slug,
       coalesce(description, '') AS description,
       '{}'::text[] AS details,
       (coalesce(min_price, 0) * 100)::int AS price,
       NULL::int AS compare_at_price,
       category_id,
       CASE
           WHEN lower(gender_name) IN ('men', 'man', 'male', 'gents', 'gent') THEN 'men'
           WHEN lower(gender_name) IN ('women', 'woman', 'female', 'ladies', 'lady') THEN 'women'
           WHEN lower(gender_name) IN ('kids', 'kid', 'children', 'child', 'boys', 'girls') THEN 'kids'
           ELSE 'unisex'
       END AS gender,
       coalesce(brand_name, 'Orvi') AS brand,
       live AS is_active,
       -- "Best sellers": the 8 live products with the most units sold in E-Footwear (newest first on a tie).
       (live AND row_number() OVER (ORDER BY live DESC, sold_qty DESC, created_at DESC) <= 8) AS featured,
       (created_at > now() - interval '30 days') AS is_new,
       0 AS rating_x10,
       0 AS review_count,
       sold_qty::int AS sold_count,
       created_at,
       coalesce(updated_at, created_at) AS updated_at,
       code
FROM base;

-- Stock per size per active store: on hand minus pairs held for unfulfilled online orders.
CREATE VIEW web.variant_store_stock AS
WITH held AS (
    SELECT r.store_id, r.variant_id, sum(r.qty) AS qty
    FROM integ.stock_reservations r
    WHERE r.company_id = web.company_id() AND r.status = 'HELD'
    GROUP BY r.store_id, r.variant_id
)
SELECT b.variant_id,
       st.id AS store_id,
       st.code AS store_code,
       st.name AS store_name,
       (st.id = web.store_id()) AS is_primary,
       greatest(0, floor(b.qty_on_hand - coalesce(h.qty, 0)))::int AS stock,
       greatest(0, floor(b.qty_on_hand))::int AS on_hand,
       coalesce(h.qty, 0)::int AS held
FROM inv.stock_balances b
JOIN core.stores st ON st.company_id = b.company_id AND st.id = b.store_id AND st.is_active
LEFT JOIN held h ON h.store_id = b.store_id AND h.variant_id = b.variant_id
WHERE b.company_id = web.company_id();

CREATE VIEW web.product_variants AS
SELECT v.id,
       v.product_id,
       v.size_code AS size,
       coalesce(col.name, 'Default') AS color,
       web.color_hex(col.name) AS color_hex,
       v.barcode AS sku,
       -- One online order line is filled from one store, so what can be bought is the best single store.
       coalesce(ss.best, 0) AS stock,
       -- All active stores together (admin lists).
       coalesce(ss.total, 0) AS stock_total,
       3 AS low_stock_threshold,
       row_number() OVER (
           PARTITION BY v.product_id
           ORDER BY lower(coalesce(col.name, '')),
                    CASE WHEN v.size_code ~ '^\d+(\.\d+)?$' THEN v.size_code::numeric END NULLS LAST,
                    v.size_code
       )::int AS sort_order,
       (v.status = 'ACTIVE') AS is_active,
       (vp.sale_price * 100)::int AS price,
       v.created_at,
       coalesce(v.updated_at, v.created_at) AS updated_at
FROM catalog.variants v
JOIN catalog.variant_prices vp ON vp.company_id = v.company_id AND vp.variant_id = v.id
LEFT JOIN master.colors col ON col.company_id = v.company_id AND col.id = v.color_id
LEFT JOIN LATERAL (
    SELECT max(s.stock)::int AS best, sum(s.stock)::int AS total
    FROM web.variant_store_stock s
    WHERE s.variant_id = v.id
) ss ON true
WHERE v.company_id = web.company_id() AND NOT v.is_deleted;

-- Photo URL carries a short hash of the file key, so a replaced photo gets a new URL (safe to cache forever).
CREATE VIEW web.product_images AS
SELECT i.id,
       i.product_id,
       '/pos-media/' || i.id || '/' || left(md5(i.storage_key), 10) AS url,
       NULL::text AS alt,
       i.slot::int AS sort_order,
       now() AS created_at
FROM catalog.product_images i
WHERE i.company_id = web.company_id();

-- Used only by the /pos-media route to find the file on disk.
CREATE VIEW web.product_image_files AS
SELECT i.id, i.storage_key, left(md5(i.storage_key), 10) AS version
FROM catalog.product_images i
WHERE i.company_id = web.company_id();

-- Read-only for the website (the default privileges above would otherwise allow writes through
-- the simple views into E-Footwear's tables).
REVOKE ALL ON web.categories, web.products, web.product_variants, web.variant_store_stock, web.product_images, web.product_image_files FROM orvi_web, PUBLIC;
GRANT SELECT ON web.categories, web.products, web.product_variants, web.variant_store_stock, web.product_images, web.product_image_files TO orvi_web;

REVOKE ALL ON FUNCTION web.company_id(), web.store_id(), web.slugify(text), web.color_hex(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION web.company_id(), web.store_id(), web.slugify(text), web.color_hex(text) TO orvi_web;

-- ============================================================================================
-- Online orders in E-Footwear (step 2)
--
--   web.reserve_order   staff confirm an order: each line is assigned to ONE store (the main store
--                        when it has enough, otherwise the store with the most) and the pairs are held
--                        in integ.stock_reservations, so the website stops offering them.
--   web.release_order   order cancelled: the held pairs are released.
--   web.post_order_sale order delivered (cash collected): one E-Footwear sale per store through
--                        E-Footwear's own sales.post_sale_invoice (stock, ledger, accounts, reports),
--                        then the reservations are marked FULFILLED.
--
-- They run as the owner (SECURITY DEFINER) but only ever for web.company_id(), so the website login
-- still has no direct access to E-Footwear. Sales are made by the E-Footwear user "online-store".
-- ============================================================================================

-- The website's sales channel (reservations point at it). E-Footwear's sale posting reports sales
-- under its own POS channel; the invoice description says "Online order ORV-…".
INSERT INTO integ.channels (company_id, code, name, kind, is_active)
SELECT web.company_id(), 'WEBSITE', 'Online store (website)', 'ONLINE', true
WHERE NOT EXISTS (SELECT 1 FROM integ.channels WHERE company_id = web.company_id() AND code = 'WEBSITE');

-- The E-Footwear user that makes the website's sales. It cannot sign in (no valid password) and
-- only has the permissions a sale needs.
INSERT INTO sec.users (company_id, username, email, password_hash, full_name, role_code, all_stores, status, must_change_password)
SELECT web.company_id(), 'online-store', 'online-store+' || replace(web.company_id()::text, '-', '') || '@website.invalid',
       '!no-login: website integration user', 'Online store (website)', 'CASHIER_SALESMAN', true, 'ACTIVE', true
WHERE NOT EXISTS (SELECT 1 FROM sec.users WHERE company_id = web.company_id() AND lower(username) = 'online-store' AND NOT is_deleted);

INSERT INTO sec.user_permissions (company_id, user_id, permission_code)
SELECT web.company_id(), u.id, p.code
FROM sec.users u
CROSS JOIN (VALUES ('SALE_CREATE'), ('PRICE_CHANGE'), ('DISCOUNT_MANUAL')) AS p(code)
WHERE u.company_id = web.company_id() AND lower(u.username) = 'online-store' AND NOT u.is_deleted
  AND NOT EXISTS (SELECT 1 FROM sec.user_permissions x WHERE x.company_id = u.company_id AND x.user_id = u.id AND x.permission_code = p.code);

CREATE OR REPLACE FUNCTION web.reserve_order(p_order text, p_lines jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$
DECLARE
    c       uuid := web.company_id();
    ch      uuid;
    l       record;
    pick    record;
    v_name  text;
    result  jsonb := '[]'::jsonb;
BEGIN
    IF p_order IS NULL OR p_order !~ '^ORV-\d{1,12}$' THEN
        RAISE EXCEPTION 'invalid order number' USING ERRCODE = 'check_violation';
    END IF;
    SELECT id INTO ch FROM integ.channels WHERE company_id = c AND code = 'WEBSITE' AND is_active;
    IF ch IS NULL THEN
        RAISE EXCEPTION 'The WEBSITE channel is missing in E-Footwear. Run npm run pos:setup.' USING ERRCODE = 'check_violation';
    END IF;
    -- Serialise work on one order; a second call returns what is already held.
    PERFORM pg_advisory_xact_lock(hashtextextended('web.order:' || p_order, 0));
    IF EXISTS (SELECT 1 FROM integ.stock_reservations WHERE company_id = c AND channel_id = ch AND external_order_id = p_order AND status = 'HELD') THEN
        RETURN (SELECT jsonb_agg(jsonb_build_object('variantId', r.variant_id, 'storeId', r.store_id, 'storeName', st.name, 'qty', r.qty::int))
                FROM integ.stock_reservations r
                JOIN core.stores st ON st.company_id = r.company_id AND st.id = r.store_id
                WHERE r.company_id = c AND r.channel_id = ch AND r.external_order_id = p_order AND r.status = 'HELD');
    END IF;
    IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
        RAISE EXCEPTION 'the order has no items' USING ERRCODE = 'check_violation';
    END IF;

    FOR l IN
        SELECT (e ->> 'variantId')::uuid AS variant_id, (e ->> 'qty')::int AS qty
        FROM jsonb_array_elements(p_lines) e
        ORDER BY 1
    LOOP
        IF l.qty IS NULL OR l.qty < 1 OR l.qty > 100 THEN
            RAISE EXCEPTION 'invalid quantity' USING ERRCODE = 'check_violation';
        END IF;
        SELECT pr.name || ' (size ' || va.size_code || ')' INTO v_name
        FROM catalog.variants va JOIN catalog.products pr ON pr.company_id = va.company_id AND pr.id = va.product_id
        WHERE va.company_id = c AND va.id = l.variant_id;
        IF v_name IS NULL THEN
            RAISE EXCEPTION 'An item in this order no longer exists in E-Footwear.' USING ERRCODE = 'check_violation';
        END IF;
        -- Lock this size's stock rows (the same rows E-Footwear's sales lock), so the check and the hold are atomic.
        PERFORM 1 FROM inv.stock_balances WHERE company_id = c AND variant_id = l.variant_id ORDER BY store_id FOR UPDATE;
        SELECT st.id, st.name INTO pick
        FROM inv.stock_balances b
        JOIN core.stores st ON st.company_id = b.company_id AND st.id = b.store_id AND st.is_active
        CROSS JOIN LATERAL (
            SELECT b.qty_on_hand - coalesce((SELECT sum(r.qty) FROM integ.stock_reservations r
                                             WHERE r.company_id = c AND r.store_id = b.store_id
                                               AND r.variant_id = b.variant_id AND r.status = 'HELD'), 0) AS available
        ) a
        WHERE b.company_id = c AND b.variant_id = l.variant_id AND a.available >= l.qty
        ORDER BY (st.id = web.store_id()) DESC, a.available DESC, st.code
        LIMIT 1;
        IF pick.id IS NULL THEN
            RAISE EXCEPTION 'Not enough stock: no single store has % of %.', l.qty, v_name USING ERRCODE = 'check_violation';
        END IF;
        INSERT INTO integ.stock_reservations (company_id, channel_id, store_id, variant_id, qty, external_order_id)
        VALUES (c, ch, pick.id, l.variant_id, l.qty, p_order);
        result := result || jsonb_build_object('variantId', l.variant_id, 'storeId', pick.id, 'storeName', pick.name, 'qty', l.qty);
        pick := NULL;
    END LOOP;
    RETURN result;
END $f$;

CREATE OR REPLACE FUNCTION web.release_order(p_order text) RETURNS int
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$
DECLARE
    n int;
BEGIN
    IF p_order IS NULL OR p_order !~ '^ORV-\d{1,12}$' THEN
        RAISE EXCEPTION 'invalid order number' USING ERRCODE = 'check_violation';
    END IF;
    UPDATE integ.stock_reservations r
       SET status = 'RELEASED', closed_at = now()
      FROM integ.channels ch
     WHERE ch.company_id = r.company_id AND ch.id = r.channel_id AND ch.code = 'WEBSITE'
       AND r.company_id = web.company_id() AND r.external_order_id = p_order AND r.status = 'HELD';
    GET DIAGNOSTICS n = ROW_COUNT;
    RETURN n;
END $f$;

-- p_lines: [{ variantId, storeId, qty, unitPrice (whole rupees), discount (whole rupees per pair) }]
CREATE OR REPLACE FUNCTION web.post_order_sale(p_order text, p_name text, p_mobile text, p_lines jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $f$
DECLARE
    c        uuid := web.company_id();
    u        uuid;
    acc      record;
    st       uuid;
    v_lines  jsonb;
    v_net    bigint;
    v_inv    uuid;
    v_no     bigint;
    v_today  date := (now() AT TIME ZONE 'Asia/Karachi')::date;
    result   jsonb := '[]'::jsonb;
BEGIN
    IF p_order IS NULL OR p_order !~ '^ORV-\d{1,12}$' THEN
        RAISE EXCEPTION 'invalid order number' USING ERRCODE = 'check_violation';
    END IF;
    IF p_lines IS NULL OR jsonb_typeof(p_lines) <> 'array' OR jsonb_array_length(p_lines) = 0 THEN
        RAISE EXCEPTION 'the order has no items' USING ERRCODE = 'check_violation';
    END IF;
    SELECT id INTO u FROM sec.users
     WHERE company_id = c AND lower(username) = 'online-store' AND NOT is_deleted AND status = 'ACTIVE';
    IF u IS NULL THEN
        RAISE EXCEPTION 'The E-Footwear user "online-store" is missing or disabled. Run npm run pos:setup.' USING ERRCODE = 'check_violation';
    END IF;
    SELECT a.id, a.system_role INTO acc FROM acct.accounts a
     WHERE a.company_id = c AND a.code = '{{POS_ONLINE_PAYMENT_ACCOUNT}}' AND a.is_active AND a.is_postable;
    IF acc.id IS NULL THEN
        RAISE EXCEPTION 'E-Footwear account {{POS_ONLINE_PAYMENT_ACCOUNT}} (where online payments go) was not found.' USING ERRCODE = 'check_violation';
    END IF;

    -- Act as the online-store user, for this company only, inside this transaction.
    PERFORM set_config('app.company_id', c::text, true);
    PERFORM set_config('app.user_id', u::text, true);
    PERFORM set_config('app.all_stores', 'on', true);

    FOR st IN SELECT DISTINCT (e ->> 'storeId')::uuid FROM jsonb_array_elements(p_lines) e ORDER BY 1 LOOP
        PERFORM 1 FROM core.stores WHERE company_id = c AND id = st AND is_active;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'a store in this order is not an active E-Footwear store' USING ERRCODE = 'check_violation';
        END IF;
        SELECT jsonb_agg(jsonb_build_object(
                   'variantId', e ->> 'variantId',
                   'quantity', (e ->> 'qty')::int,
                   'unitPrice', (e ->> 'unitPrice')::bigint,
                   'discountType', CASE WHEN coalesce((e ->> 'discount')::bigint, 0) > 0 THEN 'AMOUNT' ELSE 'NONE' END,
                   'discountValue', nullif(coalesce((e ->> 'discount')::bigint, 0), 0))),
               sum((e ->> 'qty')::bigint * ((e ->> 'unitPrice')::bigint - coalesce((e ->> 'discount')::bigint, 0)))
          INTO v_lines, v_net
          FROM jsonb_array_elements(p_lines) e
         WHERE (e ->> 'storeId')::uuid = st;

        -- The client transaction id is derived from order + store: posting twice returns the first invoice.
        v_inv := sales.post_sale_invoice(
            c, st, v_today, md5('orvi-web-sale:' || c || ':' || p_order || ':' || st)::uuid,
            NULL, NULL, left(p_name, 120), left(p_mobile, 20), NULL,
            'Online order ' || p_order, v_lines,
            CASE WHEN v_net > 0 THEN jsonb_build_array(jsonb_build_object(
                'method', CASE WHEN acc.system_role = 'CASH' THEN 'CASH' ELSE 'BANK_TRANSFER' END,
                'paymentAccountId', acc.id, 'amount', v_net, 'reference', p_order))
            ELSE '[]'::jsonb END,
            0, 'PRICE_CHANGE', 'DISCOUNT_MANUAL');

        UPDATE integ.stock_reservations r
           SET status = 'FULFILLED', closed_at = now()
          FROM integ.channels ch
         WHERE ch.company_id = r.company_id AND ch.id = r.channel_id AND ch.code = 'WEBSITE'
           AND r.company_id = c AND r.external_order_id = p_order AND r.store_id = st AND r.status = 'HELD';

        SELECT invoice_no INTO v_no FROM sales.invoices WHERE company_id = c AND id = v_inv;
        result := result || jsonb_build_object('storeId', st, 'invoiceId', v_inv, 'invoiceNo', v_no);
    END LOOP;
    RETURN result;
END $f$;

REVOKE ALL ON FUNCTION web.reserve_order(text, jsonb), web.release_order(text), web.post_order_sale(text, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION web.reserve_order(text, jsonb), web.release_order(text), web.post_order_sale(text, text, text, jsonb) TO orvi_web;
