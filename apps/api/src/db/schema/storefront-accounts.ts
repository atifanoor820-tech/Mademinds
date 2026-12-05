/**
 * Phase 14 — storefront customer accounts and shipping zones
 * (see drizzle/0014_phase14_accounts_domains_shipping.sql).
 */
import { pgTable, uuid, text, integer, boolean, timestamp, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { workspaces, stores } from "./identity";
import { customers } from "./orders";

const ts = (name: string) => timestamp(name, { withTimezone: true });

export type CustomerAddress = {
  id: string;
  label?: string;
  fullName?: string;
  phone?: string;
  line1: string;
  line2?: string;
  city: string;
  postalCode?: string;
  countryCode?: string;
  isDefault?: boolean;
};

export const customerAccounts = pgTable(
  "customer_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id").references(() => customers.id, { onDelete: "set null" }),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    fullName: text("full_name").notNull().default(""),
    phone: text("phone").notNull().default(""),
    addresses: jsonb("addresses").$type<CustomerAddress[]>().notNull().default([]),
    marketingOptIn: boolean("marketing_opt_in").notNull().default(false),
    status: text("status").notNull().default("active"),
    emailVerifiedAt: ts("email_verified_at"),
    lastLoginAt: ts("last_login_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("customer_accounts_store_email_uniq").on(t.storeId, sql`lower(${t.email})`),
    index("customer_accounts_customer_idx").on(t.customerId),
  ],
);

export const customerAccountSessions = pgTable(
  "customer_account_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    accountId: uuid("account_id").notNull().references(() => customerAccounts.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    userAgent: text("user_agent").notNull().default(""),
    expiresAt: ts("expires_at").notNull(),
    lastUsedAt: ts("last_used_at").notNull().defaultNow(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("customer_account_sessions_token_uniq").on(t.tokenHash),
    index("customer_account_sessions_account_idx").on(t.accountId, t.expiresAt),
  ],
);

export type ShippingRate = {
  id: string;
  name: string;
  /** flat = always; weight = by cart grams; subtotal = by cart value (minor units) */
  type: "flat" | "weight" | "subtotal";
  minValue?: number | null;
  maxValue?: number | null;
  priceMinor: number;
  /** Rate becomes free when the cart subtotal reaches this amount (minor units). */
  freeAboveMinor?: number | null;
  etaLabel?: string;
  codAvailable?: boolean;
};

export const shippingZones = pgTable(
  "shipping_zones",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    countries: jsonb("countries").$type<string[]>().notNull().default([]),
    cities: jsonb("cities").$type<string[]>().notNull().default([]),
    rates: jsonb("rates").$type<ShippingRate[]>().notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    position: integer("position").notNull().default(100),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("shipping_zones_store_idx").on(t.workspaceId, t.storeId, t.isActive, t.position)],
);

/** Single-use password-reset / email-verification tokens (stored hashed). See drizzle/0016. */
export const customerAccountTokens = pgTable(
  "customer_account_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    accountId: uuid("account_id").notNull().references(() => customerAccounts.id, { onDelete: "cascade" }),
    purpose: text("purpose").$type<"password_reset" | "verify_email">().notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: ts("expires_at").notNull(),
    usedAt: ts("used_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("customer_account_tokens_hash_uniq").on(t.tokenHash),
    index("customer_account_tokens_account_idx").on(t.accountId, t.purpose),
  ],
);
