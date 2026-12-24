/** Checks the parts of store settings that cost money or change prices before they are saved. */
import { BadRequestException } from "@nestjs/common";
import { z } from "zod";
import { CryptoService } from "../../common/crypto.service";
import { loadEntitlements, planLimitError } from "../../common/plan-limits";
import type { AppDb } from "../../db";
import { CodAdvanceSchema } from "./cod-advance";
import { MARKET_CURRENCIES, ROUNDINGS } from "./pricing-context";

/** Languages with a built-in storefront translation are marked in the web app; any of these can be translated by hand. */
export const STORE_LANGUAGES = ["en", "ur", "ar", "hi", "bn", "fa", "tr", "fr", "de", "es", "pt", "it", "nl", "ru", "id", "ms", "zh", "ja", "ko", "he"] as const;
export const RTL_LANGUAGES = new Set(["ar", "ur", "fa", "he"]);

const MarketsSchema = z.object({
  autoDetect: z.boolean().default(false),
  items: z
    .array(
      z.object({
        id: z.string().trim().regex(/^[A-Za-z0-9_-]{1,40}$/),
        name: z.string().trim().min(1).max(60),
        currency: z.enum(MARKET_CURRENCIES),
        countries: z.array(z.string().trim().length(2).toUpperCase()).max(250).default([]),
        rate: z.coerce.number().positive().max(1_000_000),
        adjustPercent: z.coerce.number().min(-90).max(500).default(0),
        rounding: z.enum(ROUNDINGS).default("none"),
      }),
    )
    .max(60)
    .default([]),
});

const LanguagesSchema = z.object({
  default: z.enum(STORE_LANGUAGES).default("en"),
  enabled: z.array(z.enum(STORE_LANGUAGES)).max(STORE_LANGUAGES.length).default([]),
  autoDetect: z.boolean().default(false),
});
export type LanguageSettings = z.infer<typeof LanguagesSchema>;

export function readLanguages(settings: unknown): LanguageSettings {
  const parsed = LanguagesSchema.safeParse((settings as any)?.languages ?? {});
  const value = parsed.success ? parsed.data : { default: "en" as const, enabled: [], autoDetect: false };
  return { ...value, enabled: [...new Set([value.default, ...value.enabled])] };
}

const SECRETS = ["metaCapiAccessToken", "tiktokAccessToken", "ga4ApiSecret"] as const;
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * `next` is what the merchant wants to save, `current` what is stored. Only parts that changed are checked, so an
 * older workspace over a new limit can still save everything else.
 */
export async function prepareSettings(
  tx: AppDb,
  workspaceId: string,
  baseCurrency: string,
  current: Record<string, any>,
  next: Record<string, any>,
  crypto: CryptoService,
): Promise<Record<string, any>> {
  const out = { ...next };

  if (out.domainSettings && typeof out.domainSettings === "object") {
    const d = { ...out.domainSettings };
    const saved = current.domainSettings || {};
    for (const name of SECRETS) {
      const key = `${name}Encrypted`;
      const typed = typeof d[name] === "string" ? d[name].trim() : "";
      delete d[name];
      if (typed && !typed.startsWith("v1:")) d[key] = crypto.encryptJson({ token: typed });
      // Screens that do not know a key must not remove it; `null` does.
      else if (d[key] === undefined && saved[key]) d[key] = saved[key];
      else if (d[key] === null) delete d[key];
    }
    out.domainSettings = d;
  }

  const codAdvance = out.paymentSettings?.codAdvance;
  const marketsChanged = out.markets !== undefined && !same(out.markets, current.markets);
  const languagesChanged = out.languages !== undefined && !same(out.languages, current.languages);
  const advanceChanged = codAdvance !== undefined && !same(codAdvance, current.paymentSettings?.codAdvance);
  if (!marketsChanged && !languagesChanged && !advanceChanged) return out;

  const { planName, entitlements } = await loadEntitlements(tx, workspaceId);
  if (marketsChanged) {
    const markets = MarketsSchema.parse(out.markets);
    if (new Set(markets.items.map((m) => m.id)).size !== markets.items.length) throw new BadRequestException("Two markets have the same id.");
    const countries = markets.items.flatMap((m) => m.countries);
    const twice = countries.find((c, i) => countries.indexOf(c) !== i);
    if (twice) throw new BadRequestException(`${twice} is in two markets. A country can only be in one.`);
    // The store's own currency counts as one.
    const currencies = new Set([baseCurrency, ...markets.items.map((m) => m.currency)]).size;
    if (currencies > entitlements.maxCurrencies) throw planLimitError(planName, entitlements.maxCurrencies, "currencies");
    if (!entitlements.geoPricing && (markets.autoDetect || markets.items.some((m) => m.countries.length || m.adjustPercent))) {
      throw planLimitError(planName, 0, "prices by country");
    }
    out.markets = markets;
  }
  if (languagesChanged) {
    const languages = readLanguages({ languages: LanguagesSchema.parse(out.languages) });
    if (languages.enabled.length > entitlements.maxLanguages) throw planLimitError(planName, entitlements.maxLanguages, "store languages");
    if (!entitlements.rtl && languages.enabled.some((l) => RTL_LANGUAGES.has(l))) throw planLimitError(planName, 0, "right-to-left languages");
    out.languages = languages;
  }
  if (advanceChanged) {
    const parsed = CodAdvanceSchema.parse(codAdvance);
    if (parsed.enabled && !entitlements.codAdvance) throw planLimitError(planName, 0, "COD advance payments");
    if (parsed.rules.some((r) => r.kind === "percentage" && (r.value < 1 || r.value > 100))) throw new BadRequestException("The advance must be between 1% and 100%.");
    out.paymentSettings = { ...out.paymentSettings, codAdvance: parsed };
  }
  return out;
}
