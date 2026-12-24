import { and, eq, inArray } from "drizzle-orm";
import type { AppDb } from "../../db";
import { storeTranslations } from "../../db/schema";
import { readLanguages, RTL_LANGUAGES } from "./growth-settings";

/** What can be translated, and which of its fields. `ui` holds one phrase list for the whole store. */
export const TRANSLATABLE = {
  product: ["title", "description", "seoTitle", "seoDescription"],
  category: ["name", "description"],
  collection: ["title", "description"],
  page: ["title", "bodyHtml", "seoTitle", "seoDescription"],
  post: ["title", "excerpt", "bodyHtml", "seoTitle", "seoDescription"],
} as const;
export type TranslatableType = keyof typeof TRANSLATABLE;
export const UI_RESOURCE = "store";

export type Translator = {
  lang: string;
  dir: "ltr" | "rtl";
  phrases: Record<string, string>;
  apply: <T extends Record<string, any>>(type: TranslatableType, id: string, row: T) => T;
};

/** The language to answer in: the requested one if the store has it, otherwise the store's own. */
export function pickLanguage(settings: unknown, requested?: string) {
  const languages = readLanguages(settings);
  const lang = languages.enabled.find((l) => l === String(requested || "").toLowerCase()) || languages.default;
  return { languages, lang, translated: lang !== languages.default };
}

export async function loadTranslator(tx: AppDb, store: { id: string; settings: unknown }, requested?: string, types?: TranslatableType[]): Promise<Translator> {
  const { lang, languages } = pickLanguage(store.settings, requested);
  // Phrases can also be reworded in the store's own language; content is simply edited there.
  const wanted = ["ui", ...(lang !== languages.default ? types || (Object.keys(TRANSLATABLE) as TranslatableType[]) : [])];
  const rows = await tx
    .select({ type: storeTranslations.resourceType, id: storeTranslations.resourceId, fields: storeTranslations.fields })
    .from(storeTranslations)
    .where(and(eq(storeTranslations.storeId, store.id), eq(storeTranslations.lang, lang), inArray(storeTranslations.resourceType, wanted)));
  const byKey = new Map(rows.map((r) => [`${r.type}:${r.id}`, r.fields]));
  return {
    lang,
    dir: RTL_LANGUAGES.has(lang) ? "rtl" : "ltr",
    phrases: byKey.get(`ui:${UI_RESOURCE}`) || {},
    apply(type, id, row) {
      const fields = byKey.get(`${type}:${id}`);
      if (!fields) return row;
      const out: Record<string, any> = { ...row };
      for (const name of TRANSLATABLE[type]) if (fields[name]?.trim()) out[name] = fields[name];
      return out as typeof row;
    },
  };
}
