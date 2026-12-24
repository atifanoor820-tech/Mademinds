import { BadRequestException, Body, Controller, Get, NotFoundException, Put, Query } from "@nestjs/common";
import { and, asc, eq, ilike, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { RequirePermissions } from "../../common/decorators/permissions.decorator";
import { DatabaseService } from "../../db";
import { blogPosts, categories, collections, products, storePages, stores, storeTranslations } from "../../db/schema";
import { resolveActiveStoreId } from "../commerce/commerce-data";
import { sanitizeRichHtml } from "../commerce/content.controller";
import { readLanguages, STORE_LANGUAGES } from "./growth-settings";
import { TRANSLATABLE, type TranslatableType, UI_RESOURCE } from "./translations";

const TABLES = { product: products, category: categories, collection: collections, page: storePages, post: blogPosts } as const;
const TypeSchema = z.enum(Object.keys(TRANSLATABLE) as [TranslatableType, ...TranslatableType[]]);
const SaveSchema = z.object({
  lang: z.enum(STORE_LANGUAGES),
  type: z.union([TypeSchema, z.literal("ui")]),
  id: z.string().trim().max(60).default(""),
  fields: z.record(z.string().max(500), z.string().max(60_000)),
});

@Controller("api/v1/translations")
export class TranslationsController {
  constructor(private readonly dbService: DatabaseService) {}

  @Get()
  @RequirePermissions("settings:read")
  async list(@CurrentTenant() tenant: TenantContext, @Query("lang") langRaw = "", @Query("type") typeRaw = "product", @Query("q") q = "", @Query("page") page = "1") {
    const lang = z.enum(STORE_LANGUAGES).parse(langRaw);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const scope = and(eq(storeTranslations.storeId, storeId), eq(storeTranslations.lang, lang));
        const counts = await tx.select({ type: storeTranslations.resourceType, count: sql<number>`count(*)::int` }).from(storeTranslations).where(scope).groupBy(storeTranslations.resourceType);
        const done = Object.fromEntries(counts.map((c) => [c.type, c.count]));
        if (typeRaw === "ui") {
          const [row] = await tx.select().from(storeTranslations).where(and(scope, eq(storeTranslations.resourceType, "ui"))).limit(1);
          const [store] = await tx.select({ settings: stores.settings }).from(stores).where(eq(stores.id, storeId)).limit(1);
          return { success: true, phrases: row?.fields || {}, storePhrases: storePhrases(store?.settings), themeId: String((store?.settings as any)?.storeTheme?.id || ""), done };
        }
        const type = TypeSchema.parse(typeRaw);
        const table = TABLES[type] as any;
        const names = TRANSLATABLE[type];
        const nameColumn = type === "category" ? table.name : table.title;
        const term = q.trim().replace(/[%_]/g, "").slice(0, 80);
        const pg = Math.max(1, Number(page) || 1);
        const rows: any[] = await tx
          .select()
          .from(table)
          .where(and(eq(table.storeId, storeId), term ? ilike(nameColumn, `%${term}%`) : undefined))
          .orderBy(asc(nameColumn))
          .limit(26)
          .offset((pg - 1) * 25);
        const visible = rows.slice(0, 25);
        const saved = visible.length
          ? await tx.select().from(storeTranslations).where(and(scope, eq(storeTranslations.resourceType, type), inArray(storeTranslations.resourceId, visible.map((r) => r.id))))
          : [];
        return {
          success: true,
          fields: names,
          done,
          hasMore: rows.length > 25,
          items: visible.map((r) => ({
            id: r.id,
            source: Object.fromEntries(names.map((n) => [n, String(r[n] || "")])),
            translated: saved.find((s) => s.resourceId === r.id)?.fields || {},
          })),
        };
      },
      storeId,
    );
  }

  @Put()
  @RequirePermissions("settings:manage")
  async save(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = SaveSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [store] = await tx.select({ settings: stores.settings }).from(stores).where(eq(stores.id, storeId)).limit(1);
        const languages = readLanguages(store?.settings);
        if (!languages.enabled.includes(input.lang)) throw new BadRequestException("Add this language to your store first.");
        let fields: Record<string, string>;
        let resourceId = UI_RESOURCE;
        if (input.type === "ui") {
          fields = Object.fromEntries(Object.entries(input.fields).slice(0, 1500).map(([k, v]) => [k, v.trim().slice(0, 1000)]).filter(([, v]) => v));
        } else {
          if (input.lang === languages.default) throw new BadRequestException("Edit the original text to change your store's main language.");
          const table = TABLES[input.type] as any;
          resourceId = z.string().uuid().parse(input.id);
          const [own] = await tx.select({ id: table.id }).from(table).where(and(eq(table.id, resourceId), eq(table.storeId, storeId))).limit(1);
          if (!own) throw new NotFoundException("This item does not exist any more.");
          fields = {};
          for (const name of TRANSLATABLE[input.type]) {
            const value = input.fields[name]?.trim();
            if (value) fields[name] = name === "bodyHtml" ? sanitizeRichHtml(value) : value;
          }
        }
        const key = and(eq(storeTranslations.storeId, storeId), eq(storeTranslations.lang, input.lang), eq(storeTranslations.resourceType, input.type), eq(storeTranslations.resourceId, resourceId));
        if (!Object.keys(fields).length) await tx.delete(storeTranslations).where(key);
        else {
          await tx
            .insert(storeTranslations)
            .values({ workspaceId: tenant.workspaceId, storeId, lang: input.lang, resourceType: input.type, resourceId, fields })
            .onConflictDoUpdate({ target: [storeTranslations.storeId, storeTranslations.lang, storeTranslations.resourceType, storeTranslations.resourceId], set: { fields } });
        }
        return { success: true, fields };
      },
      storeId,
    );
  }
}

/** Texts the merchant wrote in settings that shoppers see, so they can be translated next to the built-in ones. */
export function storePhrases(settings: unknown): string[] {
  const s = (settings || {}) as Record<string, any>;
  const out = new Set<string>();
  const add = (v: unknown) => {
    const text = String(v ?? "").trim();
    if (text && text.length <= 500) out.add(text);
  };
  for (const link of [...(s.storeMenu?.header || []), ...(s.storeMenu?.footer || [])]) add(link?.label);
  if (s.announcementEnabled) for (const a of s.announcements || []) add(typeof a === "string" ? a : a?.text);
  add(s.branding?.tagline);
  if (s.heroEnabled !== false) for (const k of ["heroEyebrow", "heroHeading", "heroSupportingText", "heroPrimaryButtonText", "heroSecondaryButtonText"]) add(s[k]);
  const p = s.paymentSettings || {};
  for (const k of ["codHeading", "codInstructions", "advanceHeading", "instructions"]) add(p[k]);
  add(s.deliverySettings?.estimatedDeliveryWindow);
  // Texts of the store editor: only what a shopper reads, not links, pictures, colours or switches.
  const texts = (value: unknown, key = "") => {
    if (Array.isArray(value)) value.forEach((v) => texts(v, key));
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) texts(v, k);
    else if (typeof value === "string" && /\p{L}{2}/u.test(value) && TEXT_KEY.test(key)) add(value);
  };
  texts((s.homepageSections || []).filter((x: any) => x && x.visible !== false));
  for (const page of Object.values(s.storePages || {})) texts(page);
  for (const text of Object.values(s.themeContent?.[s.storeTheme?.id]?.texts || {})) add(text);
  return [...out];
}
/** Names of the text fields of sections and pages, see themes/mm-components.js and apps/web/lib/storePages.js. */
const TEXT_KEY = /^(q|a|name|quote|author|role|caption|note|.*(text|title|heading|label|body|eyebrow|subtitle|button))$/i;
