import { z } from "zod";

const money = z.coerce.number().int().min(0).max(1_000_000_000_000);
/** Saved in store settings under paymentSettings.codAdvance. Amounts are in the store's currency. */
export const CodAdvanceSchema = z.object({
  enabled: z.boolean().default(false),
  /** The first rule that fits an order is used. */
  rules: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        /** Empty = every city. */
        cities: z.array(z.string().trim().min(1).max(80)).max(300).default([]),
        minTotalMinor: money.default(0),
        kind: z.enum(["percentage", "fixed"]),
        /** 1..100, or minor units. */
        value: money,
      }),
    )
    .max(20)
    .default([]),
});
export type CodAdvanceSettings = z.infer<typeof CodAdvanceSchema>;

export function readCodAdvance(settings: unknown): CodAdvanceSettings {
  const parsed = CodAdvanceSchema.safeParse((settings as any)?.paymentSettings?.codAdvance ?? {});
  return parsed.success ? parsed.data : { enabled: false, rules: [] };
}

/** How much of a COD order must be paid first. `convert` turns store currency into the order's currency. */
export function codAdvanceMinor(
  config: CodAdvanceSettings,
  order: { city: string; dueMinor: number },
  convert: (minor: number) => number = (n) => n,
): number {
  if (!config.enabled || order.dueMinor <= 0) return 0;
  const city = order.city.trim().toLowerCase();
  const rule = config.rules.find(
    (r) => (!r.cities.length || r.cities.some((c) => c.toLowerCase() === city)) && order.dueMinor >= convert(r.minTotalMinor),
  );
  if (!rule) return 0;
  // Whole currency units, so the courier never has to collect small change.
  const raw = rule.kind === "percentage" ? Math.ceil((order.dueMinor * Math.min(100, rule.value)) / 10000) * 100 : convert(rule.value);
  const amount = Math.min(order.dueMinor, raw);
  // Gateways refuse tiny charges; the whole amount up front is not a COD order any more, but it is still valid.
  return amount < 100 ? 0 : amount;
}
