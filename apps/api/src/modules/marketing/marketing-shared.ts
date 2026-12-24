/** Used by the storefront and the hourly clean-up too, so this file imports nothing from them. */
import { and, eq } from "drizzle-orm";
import type { AppDb } from "../../db";
import { messagingAccounts } from "../../db/schema";

/** Lists of guests who did not come back for this long are deleted. */
export const GUEST_WISHLIST_DAYS = 180;

/**
 * The account that can text someone who has not written first. WhatsApp Cloud is left out: it only accepts free text within
 * a day of the shopper's own message, so an alert weeks later would be refused.
 */
export async function alertPhoneAccount(tx: AppDb, workspaceId: string) {
  const rows = await tx
    .select({ id: messagingAccounts.id, provider: messagingAccounts.provider })
    .from(messagingAccounts)
    .where(and(eq(messagingAccounts.workspaceId, workspaceId), eq(messagingAccounts.status, "active")));
  const pick = (p: string) => rows.find((r) => r.provider === p);
  const account = pick("twilio_sms") || pick("wati") || pick("custom_webhook");
  return account ? { id: account.id, channel: account.provider === "twilio_sms" ? ("sms" as const) : ("whatsapp" as const) } : null;
}
