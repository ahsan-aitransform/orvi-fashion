/**
 * The website's own tables, in the `web` schema of the shared E-Footwear database.
 *
 * Conventions
 * - Money is stored as integers in paisa (Rs 1 = 100 paisa) and formatted as "Rs 4,999" in the UI.
 * - Better Auth tables (users, sessions, accounts, verifications, rate_limits) keep the column
 *   names Better Auth expects; the adapter is configured with `usePlural: true`.
 * - Top-level tables carry company_id (default web.company_id(), set by src/db/pos/setup.sql), so
 *   one database can later serve several companies' websites.
 * - Products, variants, images and categories are NOT here: they are read-only views over
 *   E-Footwear's catalogue (src/db/catalog.ts, created by src/db/pos/setup.sql).
 *
 * drizzle-kit generates migrations from this file only.
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const web = pgSchema("web");

/** This website's E-Footwear company (filled in by the database). */
const companyId = () =>
  uuid("company_id")
    .notNull()
    .default(sql`web.company_id()`);

// ─── Enums ───────────────────────────────────────────────────────────────────

export const userRole = web.enum("user_role", ["customer", "staff", "admin"]);
export const gender = web.enum("gender", ["women", "men", "kids", "unisex"]);
export const orderStatus = web.enum("order_status", [
  "pending",
  "confirmed",
  "packed",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "returned",
]);
export const paymentMethod = web.enum("payment_method", ["cod", "bank_transfer", "jazzcash", "easypaisa"]);
export const paymentStatus = web.enum("payment_status", [
  "unpaid",
  "awaiting_verification",
  "paid",
  "refunded",
  "failed",
]);
export const courier = web.enum("courier", ["tcs", "leopards", "postex", "trax", "mnp"]);
export const couponType = web.enum("coupon_type", ["percent", "fixed"]);
export const inventoryReason = web.enum("inventory_reason", [
  "initial",
  "restock",
  "manual_adjustment",
  "order_confirmed",
  "order_cancelled",
  "order_returned",
  "damaged",
]);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ─── Better Auth ─────────────────────────────────────────────────────────────

export const users = web.table(
  "users",
  {
    companyId: companyId(),
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    role: userRole("role").notNull().default("customer"),
    phone: text("phone"),
    banned: boolean("banned").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("users_role_idx").on(t.role)],
);

export const sessions = web.table(
  "sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)],
);

export const accounts = web.table(
  "accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("accounts_user_id_idx").on(t.userId)],
);

export const verifications = web.table(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

/** Fixed-window counters shared by Better Auth (login) and our own limiter (checkout, /track). */
export const rateLimits = web.table("rate_limits", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/** Pending staff invitations (admin → email). Accepting creates a user with the given role. */
export const staffInvites = web.table("staff_invites", {
  companyId: companyId(),
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  role: userRole("role").notNull().default("staff"),
  token: text("token").notNull().unique(),
  invitedBy: text("invited_by").references(() => users.id, { onDelete: "set null" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  createdAt: createdAt(),
});

// ─── Customers (CRM) ─────────────────────────────────────────────────────────

/**
 * One row per real customer, keyed by phone (guests check out with a phone number).
 * Linked to `users` when the customer has an account.
 */
export const customers = web.table(
  "customers",
  {
    companyId: companyId(),
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .unique()
      .references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    /** Normalised to +92XXXXXXXXXX. */
    phone: text("phone").notNull(),
    email: text("email"),
    city: text("city"),
    address: text("address"),
    notes: text("notes"),
    tags: text("tags")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Lifetime value of delivered orders, in paisa. */
    totalSpent: integer("total_spent").notNull().default(0),
    orderCount: integer("order_count").notNull().default(0),
    lastOrderAt: timestamp("last_order_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("customers_phone_idx").on(t.phone),
    index("customers_email_idx").on(t.email),
    index("customers_city_idx").on(t.city),
    index("customers_created_at_idx").on(t.createdAt),
  ],
);

export const customerNotes = web.table(
  "customer_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    note: text("note").notNull(),
    authorId: text("author_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("customer_notes_customer_idx").on(t.customerId, t.createdAt)],
);

/** Saved delivery addresses for account holders. */
export const addresses = web.table(
  "addresses",
  {
    companyId: companyId(),
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    label: text("label").notNull().default("Home"),
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    address: text("address").notNull(),
    city: text("city").notNull(),
    province: text("province"),
    postalCode: text("postal_code"),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("addresses_user_idx").on(t.userId)],
);

export const inventoryLogs = web.table(
  "inventory_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    variantId: uuid("variant_id").notNull(),
    /** Signed change, e.g. -2 when an order is confirmed. */
    change: integer("change").notNull(),
    stockAfter: integer("stock_after").notNull(),
    reason: inventoryReason("reason").notNull(),
    note: text("note"),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    changedBy: text("changed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("inventory_logs_variant_idx").on(t.variantId, t.createdAt),
    index("inventory_logs_created_at_idx").on(t.createdAt),
  ],
);

export const wishlistItems = web.table(
  "wishlist_items",
  {
    companyId: companyId(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: uuid("product_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.productId] })],
);

// ─── Carts (logged-in users; guests keep theirs in localStorage) ─────────────

export const carts = web.table("carts", {
  companyId: companyId(),
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  couponCode: text("coupon_code"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const cartItems = web.table(
  "cart_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cartId: uuid("cart_id")
      .notNull()
      .references(() => carts.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id").notNull(),
    quantity: integer("quantity").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("cart_items_cart_variant_idx").on(t.cartId, t.variantId),
    check("cart_items_quantity_positive", sql`${t.quantity} > 0`),
  ],
);

// ─── Coupons ─────────────────────────────────────────────────────────────────

export const coupons = web.table(
  "coupons",
  {
    companyId: companyId(),
    id: uuid("id").primaryKey().defaultRandom(),
    /** Stored upper-case. */
    code: text("code").notNull(),
    description: text("description"),
    type: couponType("type").notNull(),
    /** Percent (1–100) for `percent`, paisa for `fixed`. */
    value: integer("value").notNull(),
    /** Minimum subtotal in paisa. */
    minOrder: integer("min_order").notNull().default(0),
    /** Cap for percent coupons, in paisa. */
    maxDiscount: integer("max_discount"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    usageLimit: integer("usage_limit"),
    usedCount: integer("used_count").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("coupons_code_idx").on(t.code),
    check("coupons_value_positive", sql`${t.value} > 0`),
    check("coupons_percent_range", sql`${t.type} <> 'percent' or ${t.value} <= 100`),
  ],
);

// ─── Orders ──────────────────────────────────────────────────────────────────

/** Feeds human-friendly order numbers: ORV-10001, ORV-10002, … */
export const orderNumberSeq = web.sequence("order_number_seq", { startWith: 10001 });

export const orders = web.table(
  "orders",
  {
    companyId: companyId(),
    id: uuid("id").primaryKey().defaultRandom(),
    orderNumber: text("order_number")
      .notNull()
      .default(sql`'ORV-' || nextval('web.order_number_seq')`),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    status: orderStatus("status").notNull().default("pending"),
    paymentMethod: paymentMethod("payment_method").notNull().default("cod"),
    paymentStatus: paymentStatus("payment_status").notNull().default("unpaid"),
    /** Bank-transfer receipt screenshot (Blob URL). */
    paymentReceiptUrl: text("payment_receipt_url"),
    // Money, in paisa
    subtotal: integer("subtotal").notNull(),
    discount: integer("discount").notNull().default(0),
    deliveryFee: integer("delivery_fee").notNull().default(0),
    total: integer("total").notNull(),
    couponId: uuid("coupon_id").references(() => coupons.id, { onDelete: "set null" }),
    couponCode: text("coupon_code"),
    // Shipping snapshot (the customer record can change later)
    shippingName: text("shipping_name").notNull(),
    shippingPhone: text("shipping_phone").notNull(),
    shippingEmail: text("shipping_email"),
    shippingAddress: text("shipping_address").notNull(),
    shippingCity: text("shipping_city").notNull(),
    shippingProvince: text("shipping_province"),
    shippingPostalCode: text("shipping_postal_code"),
    courier: courier("courier"),
    trackingNumber: text("tracking_number"),
    /** Left by the customer at checkout. */
    customerNote: text("customer_note"),
    /** Staff-only. */
    internalNotes: text("internal_notes"),
    /**
     * True while this order's pairs are held in E-Footwear (stock reservations, set on confirm and
     * cleared on cancel/return or when the sale is posted on delivery).
     */
    stockDeducted: boolean("stock_deducted").notNull().default(false),
    /** When the E-Footwear sale was posted (delivered). */
    posPostedAt: timestamp("pos_posted_at", { withTimezone: true }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("orders_order_number_idx").on(t.orderNumber),
    index("orders_status_idx").on(t.status, t.createdAt),
    index("orders_created_at_idx").on(t.createdAt),
    index("orders_phone_idx").on(t.shippingPhone),
    index("orders_customer_idx").on(t.customerId),
    index("orders_user_idx").on(t.userId),
    index("orders_city_idx").on(t.shippingCity),
    check("orders_total_non_negative", sql`${t.total} >= 0`),
  ],
);

export const orderItems = web.table(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id"),
    variantId: uuid("variant_id"),
    // Snapshot at purchase time
    name: text("name").notNull(),
    slug: text("slug"),
    image: text("image"),
    size: text("size").notNull(),
    color: text("color").notNull(),
    sku: text("sku"),
    /** Paisa. */
    unitPrice: integer("unit_price").notNull(),
    quantity: integer("quantity").notNull(),
    /** Paisa. */
    lineTotal: integer("line_total").notNull(),
    /** E-Footwear store that fills this line (set when the order is confirmed). */
    storeId: uuid("store_id"),
    storeName: text("store_name"),
    /** E-Footwear sale invoice posted when the order was delivered. */
    posInvoiceId: uuid("pos_invoice_id"),
    posInvoiceNo: bigint("pos_invoice_no", { mode: "number" }),
  },
  (t) => [
    index("order_items_order_idx").on(t.orderId),
    index("order_items_product_idx").on(t.productId),
    check("order_items_quantity_positive", sql`${t.quantity} > 0`),
  ],
);

export const orderStatusHistory = web.table(
  "order_status_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: orderStatus("status").notNull(),
    note: text("note"),
    /** Null for system/customer-initiated changes (e.g. order placed). */
    changedBy: text("changed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("order_status_history_order_idx").on(t.orderId, t.createdAt)],
);

// ─── Reviews ─────────────────────────────────────────────────────────────────

export const reviews = web.table(
  "reviews",
  {
    companyId: companyId(),
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id").notNull(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull(),
    rating: smallint("rating").notNull(),
    title: text("title"),
    comment: text("comment").notNull(),
    approved: boolean("approved").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index("reviews_product_idx").on(t.productId, t.approved),
    index("reviews_created_at_idx").on(t.createdAt),
    check("reviews_rating_range", sql`${t.rating} between 1 and 5`),
  ],
);

// ─── Media (uploaded images stored in the database) ─────────────────────────

/** Postgres bytea ⇄ Node Buffer. */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
  fromDriver: (v) => (Buffer.isBuffer(v) ? v : Buffer.from(v as unknown as Uint8Array)),
});

/**
 * Product photos uploaded from the admin, stored as bytes (already resized to WebP) and served
 * at /media/<id>. Referenced from product_images.url as "/media/<id>".
 */
export const media = web.table(
  "media",
  {
    companyId: companyId(),
    id: uuid("id").primaryKey().defaultRandom(),
    data: bytea("data").notNull(),
    contentType: text("content_type").notNull(),
    size: integer("size").notNull(),
    width: integer("width"),
    height: integer("height"),
    filename: text("filename"),
    uploadedBy: text("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("media_created_at_idx").on(t.createdAt)],
);

// ─── Store settings (single row, id = 1) ─────────────────────────────────────

export const storeSettings = web.table(
  "store_settings",
  {
    companyId: companyId(),
    id: integer("id").primaryKey().default(1),
    /** Paisa. */
    deliveryFee: integer("delivery_fee").notNull().default(25000),
    /** Paisa. Orders at or above this subtotal ship free. */
    freeDeliveryThreshold: integer("free_delivery_threshold").notNull().default(500000),
    storeAddress: text("store_address").notNull().default("Nishter Road, Multan, Punjab"),
    phone: text("phone"),
    whatsapp: text("whatsapp"),
    email: text("email"),
    hours: text("hours"),
    bankName: text("bank_name"),
    bankAccountTitle: text("bank_account_title"),
    bankAccountNumber: text("bank_account_number"),
    bankIban: text("bank_iban"),
    updatedAt: updatedAt(),
  },
  (t) => [check("store_settings_singleton", sql`${t.id} = 1`)],
);

// ─── Ask AI log ──────────────────────────────────────────────────────────────

/** Every "Ask AI" question: who asked, the answer, and each tool call (with the SQL it ran). */
export const aiQueries = web.table(
  "ai_queries",
  {
    companyId: companyId(),
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    question: text("question").notNull(),
    answer: text("answer"),
    /** [{ tool, input, rows?, ms, error? }] */
    steps: jsonb("steps")
      .notNull()
      .default(sql`'[]'::jsonb`),
    /** ok | error | limit */
    status: text("status").notNull(),
    error: text("error"),
    model: text("model"),
    tokens: integer("tokens"),
    ms: integer("ms"),
    createdAt: createdAt(),
  },
  (t) => [index("ai_queries_created_at_idx").on(t.createdAt)],
);
