import { and, eq, or, sql } from "drizzle-orm";
import type { AppDb } from "../../db";
import { abandonedCheckouts, messageOptouts } from "../../db/schema";
import { normalizePhoneLast10 } from "../messaging/messaging.service";

/** How an opt-out is stored and looked up: lower-case email, or the last 10 digits of a phone number. */
export function optoutContact(raw?: string | null): string {
  const value = String(raw || "").trim().toLowerCase();
  return value.includes("@") ? value : normalizePhoneLast10(value);
}

export async function addOptouts(tx: AppDb, workspaceId: string, storeId: string, contacts: Array<string | null | undefined>) {
  const clean = [...new Set(contacts.map(optoutContact).filter(Boolean))];
  if (clean.length) await tx.insert(messageOptouts).values(clean.map((contact) => ({ workspaceId, storeId, contact }))).onConflictDoNothing();
}

/**
 * Called when an order is placed: closes this shopper's open carts so they get no reminder. A cart whose
 * reminder went out first counts as recovered.
 */
export async function closeAbandonedCarts(
  tx: AppDb,
  params: { storeId: string; orderId: string; cartToken?: string | null; phone?: string | null; email?: string | null },
) {
  const phone = optoutContact(params.phone);
  const email = optoutContact(params.email);
  const match = [
    params.cartToken ? eq(abandonedCheckouts.cartToken, params.cartToken) : undefined,
    phone.length >= 7 ? sql`right(regexp_replace(${abandonedCheckouts.phone}, '[^0-9]', '', 'g'), 10) = ${phone}` : undefined,
    email ? eq(abandonedCheckouts.email, email) : undefined,
  ].filter((c) => c !== undefined);
  if (!match.length) return;
  await tx
    .update(abandonedCheckouts)
    .set({
      status: sql`CASE WHEN ${abandonedCheckouts.remindersSent} > 0 THEN 'recovered' ELSE 'converted' END`,
      orderId: params.orderId,
      convertedAt: new Date(),
    })
    .where(and(eq(abandonedCheckouts.storeId, params.storeId), eq(abandonedCheckouts.status, "open"), or(...match)));
}
