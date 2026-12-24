/** Phase 17 tables. Mirrors drizzle/0017_phase17_growth_features.sql, which holds the comments. */
import { bigint, boolean, date, index, integer, jsonb, numeric, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { products, productVariants } from "./catalog";
import { stores, users, workspaces } from "./identity";
import { crmAutomationRules } from "./integrations";
import { orders } from "./orders";

const ts = (name: string) => timestamp(name, { withTimezone: true });
const id = () => uuid("id").defaultRandom().primaryKey();
const ws = () => uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" });
const store = () => uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" });
const minor = (name: string) => bigint(name, { mode: "number" });
const created = () => ts("created_at").notNull().defaultNow();
const updated = () => ts("updated_at").notNull().defaultNow();

export const orderLifecycleEvents = pgTable(
  "order_lifecycle_events",
  {
    id: id(),
    workspaceId: ws(),
    storeId: store(),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    event: text("event").notNull(),
    dedupeKey: text("dedupe_key").notNull(),
    createdAt: created(),
    processedAt: ts("processed_at"),
  },
  (t) => [uniqueIndex("order_lifecycle_events_dedupe_uniq").on(t.orderId, t.dedupeKey)],
);

export type AbandonedItem = { productId: string; variantId: string | null; title: string; variantTitle?: string; quantity: number; unitPriceMinor: number; image?: string };

export const abandonedCheckouts = pgTable(
  "abandoned_checkouts",
  {
    id: id(),
    workspaceId: ws(),
    storeId: store(),
    cartToken: text("cart_token").notNull(),
    recoveryToken: text("recovery_token").notNull(),
    customerName: text("customer_name").notNull().default(""),
    phone: text("phone").notNull().default(""),
    email: text("email").notNull().default(""),
    city: text("city").notNull().default(""),
    lang: text("lang").notNull().default(""),
    currencyCode: text("currency_code").notNull().default("USD"),
    subtotalMinor: minor("subtotal_minor").notNull().default(0),
    items: jsonb("items").$type<AbandonedItem[]>().notNull().default([]),
    status: text("status").$type<"open" | "converted" | "recovered" | "expired">().notNull().default("open"),
    remindersSent: integer("reminders_sent").notNull().default(0),
    linkOpenedAt: ts("link_opened_at"),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    convertedAt: ts("converted_at"),
    lastActivityAt: ts("last_activity_at").notNull().defaultNow(),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [
    uniqueIndex("abandoned_checkouts_cart_uniq").on(t.storeId, t.cartToken),
    uniqueIndex("abandoned_checkouts_recovery_uniq").on(t.recoveryToken),
    index("abandoned_checkouts_store_idx").on(t.workspaceId, t.storeId, t.status, t.lastActivityAt),
  ],
);

export const messageJobs = pgTable(
  "message_jobs",
  {
    id: id(),
    workspaceId: ws(),
    storeId: store(),
    ruleId: uuid("rule_id").notNull().references(() => crmAutomationRules.id, { onDelete: "cascade" }),
    triggerEvent: text("trigger_event").notNull(),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "cascade" }),
    abandonedCheckoutId: uuid("abandoned_checkout_id").references(() => abandonedCheckouts.id, { onDelete: "cascade" }),
    dedupeKey: text("dedupe_key").notNull(),
    runAt: ts("run_at").notNull(),
    status: text("status").$type<"pending" | "sending" | "sent" | "skipped" | "failed">().notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    note: text("note").notNull().default(""),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [uniqueIndex("message_jobs_rule_dedupe_uniq").on(t.ruleId, t.dedupeKey)],
);

export const messageOptouts = pgTable(
  "message_optouts",
  { id: id(), workspaceId: ws(), storeId: store(), contact: text("contact").notNull(), createdAt: created() },
  (t) => [uniqueIndex("message_optouts_contact_uniq").on(t.storeId, t.contact)],
);

export const storeTranslations = pgTable(
  "store_translations",
  {
    id: id(),
    workspaceId: ws(),
    storeId: store(),
    lang: text("lang").notNull(),
    resourceType: text("resource_type").notNull(),
    resourceId: text("resource_id").notNull(),
    fields: jsonb("fields").$type<Record<string, string>>().notNull().default({}),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [uniqueIndex("store_translations_uniq").on(t.storeId, t.lang, t.resourceType, t.resourceId)],
);

export const customerGroups = pgTable("customer_groups", {
  id: id(),
  workspaceId: ws(),
  storeId: store(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  createdAt: created(),
  updatedAt: updated(),
});

export const priceLists = pgTable(
  "price_lists",
  {
    id: id(),
    workspaceId: ws(),
    storeId: store(),
    name: text("name").notNull(),
    groupId: uuid("group_id").notNull().references(() => customerGroups.id, { onDelete: "cascade" }),
    percentOff: numeric("percent_off", { precision: 5, scale: 2 }).notNull().default("0"),
    minOrderMinor: minor("min_order_minor").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("price_lists_store_idx").on(t.storeId, t.groupId, t.isActive)],
);

export const priceListItems = pgTable("price_list_items", {
  id: id(),
  workspaceId: ws(),
  priceListId: uuid("price_list_id").notNull().references(() => priceLists.id, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  variantId: uuid("variant_id").references(() => productVariants.id, { onDelete: "cascade" }),
  minQuantity: integer("min_quantity").notNull().default(1),
  priceMinor: minor("price_minor").notNull(),
  createdAt: created(),
});

export type OfferKind = "bundle" | "mix_match" | "cart_upsell";
export type OfferConfig = {
  items?: Array<{ productId: string; variantId?: string | null; quantity: number }>;
  productIds?: string[];
  collectionId?: string | null;
  pick?: number;
  offerProductIds?: string[];
  triggerProductIds?: string[];
};

export const storeOffers = pgTable(
  "store_offers",
  {
    id: id(),
    workspaceId: ws(),
    storeId: store(),
    kind: text("kind").$type<OfferKind>().notNull(),
    title: text("title").notNull(),
    subtitle: text("subtitle").notNull().default(""),
    config: jsonb("config").$type<OfferConfig>().notNull().default({}),
    discountKind: text("discount_kind").$type<"percentage" | "fixed" | "fixed_price" | "none">().notNull().default("percentage"),
    discountValue: minor("discount_value").notNull().default(0),
    position: integer("position").notNull().default(100),
    isActive: boolean("is_active").notNull().default(true),
    startsAt: ts("starts_at"),
    endsAt: ts("ends_at"),
    usedCount: integer("used_count").notNull().default(0),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("store_offers_store_idx").on(t.storeId, t.isActive, t.position)],
);

export const productQuestions = pgTable(
  "product_questions",
  {
    id: id(),
    workspaceId: ws(),
    storeId: store(),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    authorName: text("author_name").notNull().default(""),
    authorEmail: text("author_email").notNull().default(""),
    question: text("question").notNull(),
    answer: text("answer").notNull().default(""),
    status: text("status").$type<"pending" | "published" | "hidden">().notNull().default("pending"),
    answeredAt: ts("answered_at"),
    answeredBy: uuid("answered_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("product_questions_product_idx").on(t.storeId, t.productId, t.status, t.createdAt)],
);

export const giftCardBatches = pgTable("gift_card_batches", {
  id: id(),
  workspaceId: ws(),
  storeId: store(),
  name: text("name").notNull(),
  cardCount: integer("card_count").notNull().default(0),
  totalMinor: minor("total_minor").notNull().default(0),
  currencyCode: text("currency_code").notNull(),
  emailedCount: integer("emailed_count").notNull().default(0),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: created(),
});

export const reportSchedules = pgTable("report_schedules", {
  id: id(),
  workspaceId: ws(),
  storeId: store(),
  name: text("name").notNull(),
  report: text("report").notNull(),
  frequency: text("frequency").$type<"daily" | "weekly" | "monthly">().notNull(),
  dayOfWeek: integer("day_of_week").notNull().default(1),
  dayOfMonth: integer("day_of_month").notNull().default(1),
  hour: integer("hour").notNull().default(8),
  timeZone: text("time_zone").notNull().default("UTC"),
  recipients: jsonb("recipients").$type<string[]>().notNull().default([]),
  isActive: boolean("is_active").notNull().default(true),
  nextRunAt: ts("next_run_at").notNull(),
  lastRunAt: ts("last_run_at"),
  lastError: text("last_error").notNull().default(""),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: created(),
  updatedAt: updated(),
});

export const reportExports = pgTable("report_exports", {
  id: id(),
  workspaceId: ws(),
  storeId: store(),
  scheduleId: uuid("schedule_id").references(() => reportSchedules.id, { onDelete: "set null" }),
  report: text("report").notNull(),
  fileName: text("file_name").notNull(),
  periodFrom: ts("period_from"),
  periodTo: ts("period_to"),
  rowCount: integer("row_count").notNull().default(0),
  content: text("content").notNull(),
  tokenHash: text("token_hash").notNull(),
  tokenExpiresAt: ts("token_expires_at").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: created(),
});

export type ExperimentVariant = { key: string; name: string; weight: number; offerType: "none" | "automatic" | "offer"; offerId: string | null; message: string };

export const offerExperiments = pgTable("offer_experiments", {
  id: id(),
  workspaceId: ws(),
  storeId: store(),
  name: text("name").notNull(),
  status: text("status").$type<"draft" | "running" | "finished">().notNull().default("draft"),
  variants: jsonb("variants").$type<ExperimentVariant[]>().notNull().default([]),
  winnerKey: text("winner_key").notNull().default(""),
  startedAt: ts("started_at"),
  finishedAt: ts("finished_at"),
  createdAt: created(),
  updatedAt: updated(),
});

export const offerExperimentVisitors = pgTable(
  "offer_experiment_visitors",
  {
    id: id(),
    workspaceId: ws(),
    experimentId: uuid("experiment_id").notNull().references(() => offerExperiments.id, { onDelete: "cascade" }),
    visitorId: text("visitor_id").notNull(),
    variantKey: text("variant_key").notNull(),
    ordersCount: integer("orders_count").notNull().default(0),
    revenueMinor: minor("revenue_minor").notNull().default(0),
    discountMinor: minor("discount_minor").notNull().default(0),
    createdAt: created(),
  },
  (t) => [uniqueIndex("offer_experiment_visitors_uniq").on(t.experimentId, t.visitorId)],
);

/** Mirrors drizzle/0018_phase18_store_visits.sql. */
export const storefrontVisits = pgTable(
  "storefront_visits",
  {
    workspaceId: ws(),
    storeId: store(),
    day: date("day").notNull(),
    visitorKey: text("visitor_key").notNull(),
    step: text("step").$type<"visit" | "product" | "cart" | "checkout" | "order">().notNull(),
    productKey: text("product_key").notNull().default(""),
    device: text("device").$type<"mobile" | "desktop">().notNull().default("desktop"),
    createdAt: created(),
  },
  (t) => [
    primaryKey({ columns: [t.storeId, t.day, t.visitorKey, t.step, t.productKey] }),
    index("storefront_visits_created_idx").on(t.workspaceId, t.storeId, t.createdAt),
  ],
);
