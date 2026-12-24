/**
 * Phase 13 — Shopify parity tables (see drizzle/0013_phase13_shopify_parity.sql).
 */
import {
  pgTable,
  uuid,
  text,
  integer,
  bigint,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { workspaces, stores, users } from "./identity";
import { products } from "./catalog";
import { customers, orders, checkoutLinks } from "./orders";

const ts = (name: string) => timestamp(name, { withTimezone: true });

export const productReviews = pgTable(
  "product_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id").references(() => customers.id, { onDelete: "set null" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull().default(""),
    authorEmail: text("author_email").notNull().default(""),
    rating: integer("rating").notNull(),
    title: text("title").notNull().default(""),
    body: text("body").notNull().default(""),
    mediaUrls: jsonb("media_urls").$type<string[]>().notNull().default([]),
    status: text("status").notNull().default("pending"), // pending | approved | rejected | spam
    isVerifiedPurchase: boolean("is_verified_purchase").notNull().default(false),
    isFeatured: boolean("is_featured").notNull().default(false),
    merchantReply: text("merchant_reply").notNull().default(""),
    repliedAt: ts("replied_at"),
    helpfulCount: integer("helpful_count").notNull().default(0),
    source: text("source").notNull().default("storefront"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("product_reviews_store_product_idx").on(t.storeId, t.productId, t.status, t.createdAt),
    index("product_reviews_ws_status_idx").on(t.workspaceId, t.storeId, t.status, t.createdAt),
  ],
);

export type CollectionRule = {
  field: "title" | "tag" | "brand" | "category" | "price" | "compare_at_price" | "product_type" | "inventory_stock" | "is_new" | "is_bestseller";
  operator: "equals" | "not_equals" | "contains" | "not_contains" | "starts_with" | "ends_with" | "greater_than" | "less_than";
  value: string;
};

export const collections = pgTable(
  "collections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    handle: text("handle").notNull(),
    description: text("description").notNull().default(""),
    imageUrl: text("image_url").notNull().default(""),
    collectionType: text("collection_type").notNull().default("manual"), // manual | smart
    matchType: text("match_type").notNull().default("all"), // all | any
    rules: jsonb("rules").$type<CollectionRule[]>().notNull().default([]),
    sortOrder: text("sort_order").notNull().default("manual"),
    status: text("status").notNull().default("active"),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    position: integer("position").notNull().default(100),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("collections_store_handle_uniq").on(t.storeId, t.handle),
    index("collections_ws_store_idx").on(t.workspaceId, t.storeId, t.status),
  ],
);

export const collectionProducts = pgTable(
  "collection_products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    collectionId: uuid("collection_id").notNull().references(() => collections.id, { onDelete: "cascade" }),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("collection_products_uniq").on(t.collectionId, t.productId),
    index("collection_products_product_idx").on(t.productId),
  ],
);

export const giftCards = pgTable(
  "gift_cards",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    lastFour: text("last_four").notNull().default(""),
    initialValueMinor: bigint("initial_value_minor", { mode: "number" }).notNull(),
    balanceMinor: bigint("balance_minor", { mode: "number" }).notNull(),
    currencyCode: text("currency_code").notNull().default("USD"),
    customerId: uuid("customer_id").references(() => customers.id, { onDelete: "set null" }),
    recipientName: text("recipient_name").notNull().default(""),
    recipientEmail: text("recipient_email").notNull().default(""),
    note: text("note").notNull().default(""),
    status: text("status").notNull().default("active"), // active | disabled
    source: text("source").notNull().default("manual"),
    sourceOrderId: uuid("source_order_id").references(() => orders.id, { onDelete: "set null" }),
    expiresAt: ts("expires_at"),
    lastUsedAt: ts("last_used_at"),
    batchId: uuid("batch_id"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("gift_cards_store_code_uniq").on(t.storeId, t.code),
    index("gift_cards_ws_store_idx").on(t.workspaceId, t.storeId, t.status),
  ],
);

export const giftCardTransactions = pgTable(
  "gift_card_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    giftCardId: uuid("gift_card_id").notNull().references(() => giftCards.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    kind: text("kind").notNull().default("redeem"), // issue | redeem | adjust | refund
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull().default(0),
    balanceAfterMinor: bigint("balance_after_minor", { mode: "number" }).notNull().default(0),
    note: text("note").notNull().default(""),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("gift_card_tx_card_idx").on(t.giftCardId, t.createdAt)],
);

export const automaticDiscounts = pgTable(
  "automatic_discounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    discountKind: text("discount_kind").notNull().default("percentage"), // percentage | fixed | buy_x_get_y | free_shipping
    value: bigint("value", { mode: "number" }).notNull().default(0),
    appliesTo: text("applies_to").notNull().default("all"), // all | collections | products
    targetIds: jsonb("target_ids").$type<string[]>().notNull().default([]),
    minSubtotalMinor: bigint("min_subtotal_minor", { mode: "number" }).notNull().default(0),
    minQuantity: integer("min_quantity").notNull().default(0),
    buyQuantity: integer("buy_quantity").notNull().default(0),
    getQuantity: integer("get_quantity").notNull().default(0),
    getDiscountPercent: integer("get_discount_percent").notNull().default(100),
    maxUsesPerOrder: integer("max_uses_per_order"),
    combinesWithCoupons: boolean("combines_with_coupons").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    startsAt: ts("starts_at"),
    endsAt: ts("ends_at"),
    usedCount: integer("used_count").notNull().default(0),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("automatic_discounts_store_idx").on(t.storeId, t.isActive)],
);

export const blogPosts = pgTable(
  "blog_posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    handle: text("handle").notNull(),
    excerpt: text("excerpt").notNull().default(""),
    bodyHtml: text("body_html").notNull().default(""),
    coverImageUrl: text("cover_image_url").notNull().default(""),
    authorName: text("author_name").notNull().default(""),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    status: text("status").notNull().default("draft"),
    publishedAt: ts("published_at"),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("blog_posts_store_handle_uniq").on(t.storeId, t.handle),
    index("blog_posts_store_status_idx").on(t.storeId, t.status, t.publishedAt),
  ],
);

export const storePages = pgTable(
  "store_pages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    handle: text("handle").notNull(),
    bodyHtml: text("body_html").notNull().default(""),
    status: text("status").notNull().default("draft"),
    seoTitle: text("seo_title").notNull().default(""),
    seoDescription: text("seo_description").notNull().default(""),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("store_pages_store_handle_uniq").on(t.storeId, t.handle)],
);

export const urlRedirects = pgTable(
  "url_redirects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    fromPath: text("from_path").notNull(),
    toPath: text("to_path").notNull(),
    statusCode: integer("status_code").notNull().default(301),
    hitCount: integer("hit_count").notNull().default(0),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("url_redirects_store_from_uniq").on(t.storeId, t.fromPath)],
);

export type DraftOrderItem = {
  productId?: string | null;
  variantId?: string | null;
  title: string;
  sku?: string;
  variantLabel?: string;
  quantity: number;
  unitPriceMinor: number;
  imageUrl?: string | null;
  isCustom?: boolean;
};

export const draftOrders = pgTable(
  "draft_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    draftNumber: text("draft_number").notNull(),
    status: text("status").notNull().default("open"), // open | invoice_sent | completed | cancelled
    customerId: uuid("customer_id").references(() => customers.id, { onDelete: "set null" }),
    customerName: text("customer_name").notNull().default(""),
    customerPhone: text("customer_phone").notNull().default(""),
    customerEmail: text("customer_email").notNull().default(""),
    shippingAddress: jsonb("shipping_address")
      .$type<{ line1?: string; line2?: string; city?: string; postalCode?: string }>()
      .notNull()
      .default({}),
    items: jsonb("items").$type<DraftOrderItem[]>().notNull().default([]),
    currencyCode: text("currency_code").notNull().default("USD"),
    subtotalMinor: bigint("subtotal_minor", { mode: "number" }).notNull().default(0),
    discountType: text("discount_type").notNull().default("none"),
    discountValue: bigint("discount_value", { mode: "number" }).notNull().default(0),
    discountReason: text("discount_reason").notNull().default(""),
    discountMinor: bigint("discount_minor", { mode: "number" }).notNull().default(0),
    shippingMinor: bigint("shipping_minor", { mode: "number" }).notNull().default(0),
    taxMinor: bigint("tax_minor", { mode: "number" }).notNull().default(0),
    totalMinor: bigint("total_minor", { mode: "number" }).notNull().default(0),
    notes: text("notes").notNull().default(""),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    checkoutLinkId: uuid("checkout_link_id").references(() => checkoutLinks.id, { onDelete: "set null" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    invoiceSentAt: ts("invoice_sent_at"),
    completedAt: ts("completed_at"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("draft_orders_store_number_uniq").on(t.storeId, t.draftNumber),
    index("draft_orders_ws_store_idx").on(t.workspaceId, t.storeId, t.status, t.createdAt),
  ],
);

export const metafieldDefinitions = pgTable(
  "metafield_definitions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    ownerType: text("owner_type").notNull(),
    namespace: text("namespace").notNull().default("custom"),
    key: text("key").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    valueType: text("value_type").notNull().default("single_line_text"),
    validations: jsonb("validations").$type<Record<string, unknown>>().notNull().default({}),
    visibleInStorefront: boolean("visible_in_storefront").notNull().default(false),
    pinned: boolean("pinned").notNull().default(true),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("metafield_definitions_uniq").on(t.storeId, t.ownerType, t.namespace, t.key)],
);

export const metafields = pgTable(
  "metafields",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    definitionId: uuid("definition_id").references(() => metafieldDefinitions.id, { onDelete: "cascade" }),
    ownerType: text("owner_type").notNull(),
    ownerId: uuid("owner_id").notNull(),
    namespace: text("namespace").notNull().default("custom"),
    key: text("key").notNull(),
    valueType: text("value_type").notNull().default("single_line_text"),
    value: jsonb("value").$type<unknown>(),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("metafields_owner_key_uniq").on(t.storeId, t.ownerType, t.ownerId, t.namespace, t.key),
    index("metafields_owner_idx").on(t.ownerType, t.ownerId),
  ],
);

export const emailTemplates = pgTable(
  "email_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    eventKey: text("event_key").notNull(),
    subject: text("subject").notNull().default(""),
    bodyHtml: text("body_html").notNull().default(""),
    isEnabled: boolean("is_enabled").notNull().default(true),
    sentCount: integer("sent_count").notNull().default(0),
    lastSentAt: ts("last_sent_at"),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("email_templates_store_event_uniq").on(t.storeId, t.eventKey)],
);
