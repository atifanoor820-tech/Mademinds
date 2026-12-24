/** Phase 19 tables. Mirrors drizzle/0019_phase19_shopper_marketing.sql, which holds the comments. */
import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { products, productVariants } from "./catalog";
import { stores, users, workspaces } from "./identity";
import { customerAccounts } from "./storefront-accounts";

const ts = (name: string) => timestamp(name, { withTimezone: true });
const id = () => uuid("id").defaultRandom().primaryKey();
const ws = () => uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" });
const store = () => uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" });
const created = () => ts("created_at").notNull().defaultNow();
const updated = () => ts("updated_at").notNull().defaultNow();

export const wishlistItems = pgTable(
  "wishlist_items",
  {
    id: id(),
    workspaceId: ws(),
    storeId: store(),
    ownerKey: text("owner_key").notNull(),
    accountId: uuid("account_id").references(() => customerAccounts.id, { onDelete: "cascade" }),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    createdAt: created(),
  },
  (t) => [uniqueIndex("wishlist_items_owner_uniq").on(t.storeId, t.ownerKey, t.productId), index("wishlist_items_product_idx").on(t.storeId, t.productId)],
);

export const stockAlerts = pgTable(
  "stock_alerts",
  {
    id: id(),
    workspaceId: ws(),
    storeId: store(),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id").notNull().references(() => productVariants.id, { onDelete: "cascade" }),
    channel: text("channel").$type<"email" | "sms" | "whatsapp">().notNull().default("email"),
    contact: text("contact").notNull(),
    contactKey: text("contact_key").notNull(),
    status: text("status").$type<"waiting" | "sending" | "sent" | "failed">().notNull().default("waiting"),
    attempts: integer("attempts").notNull().default(0),
    note: text("note").notNull().default(""),
    nextTryAt: ts("next_try_at").notNull().defaultNow(),
    notifiedAt: ts("notified_at"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("stock_alerts_store_idx").on(t.workspaceId, t.storeId, t.createdAt)],
);

export type EmailBlock =
  | { type: "heading"; text: string; align?: "left" | "center" }
  | { type: "text"; text: string; align?: "left" | "center" }
  | { type: "image"; url: string; alt?: string; href?: string }
  | { type: "button"; label: string; href: string }
  | { type: "products"; productIds: string[] }
  | { type: "coupon"; code: string; text?: string }
  | { type: "divider" };
export type CampaignAudience = "subscribers" | "customers" | "repeat" | "vip" | "lapsed" | "wishlist";

export const emailCampaigns = pgTable(
  "email_campaigns",
  {
    id: id(),
    workspaceId: ws(),
    storeId: store(),
    name: text("name").notNull(),
    subject: text("subject").notNull().default(""),
    preheader: text("preheader").notNull().default(""),
    blocks: jsonb("blocks").$type<EmailBlock[]>().notNull().default([]),
    audience: text("audience").$type<CampaignAudience>().notNull().default("subscribers"),
    onlySubscribers: boolean("only_subscribers").notNull().default(true),
    status: text("status").$type<"draft" | "scheduled" | "sending" | "sent" | "cancelled">().notNull().default("draft"),
    scheduledAt: ts("scheduled_at"),
    startedAt: ts("started_at"),
    sentAt: ts("sent_at"),
    html: text("html").notNull().default(""),
    links: jsonb("links").$type<string[]>().notNull().default([]),
    note: text("note").notNull().default(""),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("email_campaigns_store_idx").on(t.workspaceId, t.storeId, t.createdAt)],
);

export const emailCampaignRecipients = pgTable(
  "email_campaign_recipients",
  {
    id: id(),
    workspaceId: ws(),
    storeId: store(),
    campaignId: uuid("campaign_id").notNull().references(() => emailCampaigns.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    name: text("name").notNull().default(""),
    token: text("token").notNull(),
    status: text("status").$type<"pending" | "queued" | "sent" | "failed" | "skipped">().notNull().default("pending"),
    note: text("note").notNull().default(""),
    queuedAt: ts("queued_at"),
    sentAt: ts("sent_at"),
    openedAt: ts("opened_at"),
    clickedAt: ts("clicked_at"),
    unsubscribedAt: ts("unsubscribed_at"),
    createdAt: created(),
  },
  (t) => [uniqueIndex("email_campaign_recipients_uniq").on(t.campaignId, t.email), uniqueIndex("email_campaign_recipients_token_uniq").on(t.token)],
);

export const marketplaceThemes = pgTable(
  "marketplace_themes",
  {
    id: id(),
    workspaceId: ws(),
    storeId: store(),
    name: text("name").notNull(),
    authorName: text("author_name").notNull().default(""),
    description: text("description").notNull().default(""),
    category: text("category").notNull().default("fashion"),
    coverUrl: text("cover_url").notNull().default(""),
    values: jsonb("values").$type<Record<string, unknown>>().notNull().default({}),
    status: text("status").$type<"pending" | "approved" | "rejected" | "withdrawn">().notNull().default("pending"),
    reviewNote: text("review_note").notNull().default(""),
    reviewedAt: ts("reviewed_at"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("marketplace_themes_status_idx").on(t.status, t.createdAt), index("marketplace_themes_ws_idx").on(t.workspaceId, t.createdAt)],
);

export const marketplaceInstalls = pgTable(
  "marketplace_installs",
  { workspaceId: ws(), themeKey: text("theme_key").notNull(), createdAt: created() },
  (t) => [primaryKey({ columns: [t.themeKey, t.workspaceId] })],
);
