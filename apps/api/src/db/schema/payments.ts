/**
 * Phase 15 — merchant payment gateways and online payment sessions
 * (see drizzle/0015_phase15_payment_gateways.sql).
 */
import { pgTable, uuid, text, integer, boolean, timestamp, jsonb, bigint, index, uniqueIndex } from "drizzle-orm/pg-core";
import { workspaces, stores } from "./identity";
import { orders } from "./orders";

const ts = (name: string) => timestamp(name, { withTimezone: true });

export type PaymentProvider = "stripe" | "safepay" | "jazzcash" | "easypaisa" | "payfast";

/** How the shopper's browser starts a payment: follow a link, or auto-submit a form. */
export type PaymentAction =
  | { kind: "redirect"; url: string }
  | { kind: "form"; url: string; method: "POST" | "GET"; fields: Record<string, string> };

export const storePaymentGateways = pgTable(
  "store_payment_gateways",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    provider: text("provider").$type<PaymentProvider>().notNull(),
    mode: text("mode").$type<"test" | "live">().notNull().default("test"),
    displayName: text("display_name").notNull().default(""),
    credentialsEncrypted: text("credentials_encrypted").notNull(),
    credentialHints: jsonb("credential_hints").$type<Record<string, string>>().notNull().default({}),
    alertEmail: text("alert_email").notNull().default(""),
    isActive: boolean("is_active").notNull().default(true),
    position: integer("position").notNull().default(100),
    lastPaymentAt: ts("last_payment_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => ({
    storeProviderUniq: uniqueIndex("store_payment_gateways_store_provider_uniq").on(t.storeId, t.provider),
    workspaceIdx: index("store_payment_gateways_workspace_idx").on(t.workspaceId),
  }),
);

export const paymentSessions = pgTable(
  "payment_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    gatewayId: uuid("gateway_id").references(() => storePaymentGateways.id, { onDelete: "set null" }),
    provider: text("provider").$type<PaymentProvider>().notNull(),
    mode: text("mode").$type<"test" | "live">().notNull().default("test"),
    purpose: text("purpose").$type<"order" | "cod_advance">().notNull().default("order"),
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
    currencyCode: text("currency_code").notNull(),
    status: text("status").$type<"pending" | "paid" | "failed" | "cancelled">().notNull().default("pending"),
    providerRef: text("provider_ref"),
    providerPaymentId: text("provider_payment_id"),
    action: jsonb("action").$type<PaymentAction | Record<string, never>>().notNull().default({}),
    failureReason: text("failure_reason").notNull().default(""),
    rawResult: jsonb("raw_result").$type<Record<string, unknown>>().notNull().default({}),
    paidAt: ts("paid_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => ({
    orderIdx: index("payment_sessions_order_idx").on(t.orderId),
    storeIdx: index("payment_sessions_store_idx").on(t.storeId, t.createdAt),
  }),
);
