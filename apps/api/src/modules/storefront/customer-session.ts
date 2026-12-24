/**
 * Phase 14 — helpers shared by checkout and the customer-accounts controller
 * (kept apart so the two controllers do not import each other).
 */
import { and, asc, eq, gt } from "drizzle-orm";
import { CryptoService } from "../../common/crypto.service";
import { customerAccounts, customerAccountSessions, shippingZones } from "../../db/schema";
import { quoteShipping, ShippingQuote, ZoneLike } from "./shipping-engine";

export const CUSTOMER_TOKEN_HEADER = "x-customer-token";

type AccountRow = typeof customerAccounts.$inferSelect;

/** Loads the signed-in account for a token, or null. Used by checkout too. */
export async function findCustomerSession(
  tx: any,
  crypto: CryptoService,
  storeId: string,
  rawToken: string,
): Promise<AccountRow | null> {
  if (!rawToken || rawToken.length < 20) return null;
  const tokenHash = crypto.sha256(rawToken);
  const [row] = await tx
    .select({ account: customerAccounts, sessionId: customerAccountSessions.id })
    .from(customerAccountSessions)
    .innerJoin(customerAccounts, eq(customerAccountSessions.accountId, customerAccounts.id))
    .where(
      and(
        eq(customerAccountSessions.tokenHash, tokenHash),
        eq(customerAccountSessions.storeId, storeId),
        gt(customerAccountSessions.expiresAt, new Date()),
        eq(customerAccounts.status, "active"),
      ),
    )
    .limit(1);
  if (!row) return null;
  await tx
    .update(customerAccountSessions)
    .set({ lastUsedAt: new Date() })
    .where(eq(customerAccountSessions.id, row.sessionId));
  return row.account as AccountRow;
}

/** Loads a store's zones and quotes a destination (no zones → { configured: false }). */
export async function quoteStoreShipping(
  tx: any,
  storeId: string,
  ctx: { countryCode?: string; city?: string; subtotalMinor: number; weightGrams?: number },
): Promise<ShippingQuote> {
  return quoteShipping(await loadZones(tx, storeId), ctx);
}

export async function loadZones(tx: any, storeId: string): Promise<ZoneLike[]> {
  return tx
    .select()
    .from(shippingZones)
    .where(and(eq(shippingZones.storeId, storeId), eq(shippingZones.isActive, true)))
    .orderBy(asc(shippingZones.position));
}

