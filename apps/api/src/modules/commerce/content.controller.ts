import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from "@nestjs/common";
import { and, desc, eq, sql } from "drizzle-orm";
import type { FastifyReply } from "fastify";
import { z } from "zod";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { assertPlanRoom } from "../../common/plan-limits";
import { DatabaseService } from "../../db";
import { loadTranslator } from "../growth/translations";
import { blogPosts, categories, collections, products, storePages, stores, urlRedirects } from "../../db/schema";
import { publicStorePages } from "../store-design/store-content";
import { resolveMediaUrl, resolvePublicStoreByKey } from "../storefront/storefront.controller";
import { buildRobotsTxt, buildSitemapXml, normalizeRedirectPath, toHandle } from "./commerce-engine";
import { assertUuid, publicSlugFor, resolveActiveStoreId, storefrontBaseUrl } from "./commerce-data";

/**
 * Very small allow-list sanitizer for merchant-authored HTML: drops script/style/iframe
 * blocks, inline event handlers and javascript: URLs. Storefront themes should still
 * render this inside a sandboxed container.
 */
export function sanitizeRichHtml(html: string): string {
  return String(html || "")
    .replace(/<\s*(script|style|iframe|object|embed|form|link|meta)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed|form|link|meta)[^>]*\/?>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*("|')\s*(javascript|vbscript|data):[^"']*\2/gi, '$1="#"')
    .slice(0, 200_000);
}

const SeoFields = {
  seoTitle: z.string().trim().max(160).optional().default(""),
  seoDescription: z.string().trim().max(320).optional().default(""),
};

const BlogSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(200),
  handle: z.string().trim().max(120).optional(),
  excerpt: z.string().trim().max(1000).optional().default(""),
  bodyHtml: z.string().max(200_000).optional().default(""),
  coverImageUrl: z.string().trim().max(1000).optional().default(""),
  authorName: z.string().trim().max(120).optional().default(""),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).optional().default([]),
  status: z.enum(["draft", "published"]).default("draft"),
  publishedAt: z.string().datetime().nullable().optional(),
  ...SeoFields,
});

const PageSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(200),
  handle: z.string().trim().max(120).optional(),
  bodyHtml: z.string().max(200_000).optional().default(""),
  status: z.enum(["draft", "published"]).default("draft"),
  ...SeoFields,
});

const RedirectSchema = z.object({
  fromPath: z.string().trim().min(1).max(500),
  toPath: z.string().trim().min(1).max(1000),
  statusCode: z.coerce.number().int().refine((n) => n === 301 || n === 302).default(301),
});

const SeoSettingsSchema = z.object({
  homeTitle: z.string().trim().max(160).default(""),
  homeDescription: z.string().trim().max(320).default(""),
  ogImageUrl: z.string().trim().max(1000).default(""),
  storefrontUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => !v || /^https?:\/\/[^\s]+$/i.test(v), "Storefront URL must start with http:// or https://")
    .default(""),
  allowIndexing: z.boolean().default(true),
  robotsExtra: z.string().max(3000).default(""),
  titleSuffix: z.string().trim().max(80).default(""),
  googleSiteVerification: z.string().trim().max(200).default(""),
});

type Kind = "blog" | "page";

@Controller("api/v1")
export class ContentController {
  constructor(private readonly dbService: DatabaseService) {}

  private table(kind: Kind) {
    return kind === "blog" ? blogPosts : storePages;
  }

  private async uniqueHandle(tx: any, kind: Kind, storeId: string, base: string, ignoreId?: string) {
    const t = this.table(kind);
    let handle = base;
    for (let i = 2; i < 200; i += 1) {
      const [hit] = await tx.select({ id: t.id }).from(t).where(and(eq(t.storeId, storeId), eq(t.handle, handle))).limit(1);
      if (!hit || hit.id === ignoreId) return handle;
      handle = `${base}-${i}`;
    }
    throw new ConflictException("Could not find a free URL handle; choose a different one.");
  }

  // ---------------------------------------------------------- blog & pages
  @Get("content/:kind")
  @RequirePermissions("settings:read")
  async list(@CurrentTenant() tenant: TenantContext, @Param("kind") kindRaw: string) {
    const kind = this.parseKind(kindRaw);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const t = this.table(kind);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => ({
        success: true,
        items: await tx.select().from(t).where(eq(t.storeId, storeId)).orderBy(desc(t.updatedAt)).limit(500),
      }),
      storeId,
    );
  }

  @Post("content/:kind")
  @RequirePermissions("settings:manage")
  async create(@CurrentTenant() tenant: TenantContext, @Param("kind") kindRaw: string, @Body() rawBody: unknown) {
    const kind = this.parseKind(kindRaw);
    const input = (kind === "blog" ? BlogSchema : PageSchema).parse(rawBody) as z.infer<typeof BlogSchema>;
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const t = this.table(kind) as any;
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        if (kind === "page") await assertPlanRoom(tx, tenant.workspaceId, "maxPages", { table: storePages, label: "pages" });
        const handle = await this.uniqueHandle(tx, kind, storeId, toHandle(input.handle || input.title, kind));
        const values: Record<string, unknown> = {
          workspaceId: tenant.workspaceId,
          storeId,
          title: input.title,
          handle,
          bodyHtml: sanitizeRichHtml(input.bodyHtml),
          status: input.status,
          seoTitle: input.seoTitle,
          seoDescription: input.seoDescription,
        };
        if (kind === "blog") {
          Object.assign(values, {
            excerpt: input.excerpt,
            coverImageUrl: input.coverImageUrl,
            authorName: input.authorName || tenant.name || "",
            tags: input.tags,
            publishedAt: input.status === "published" ? (input.publishedAt ? new Date(input.publishedAt) : new Date()) : null,
          });
        }
        const [created] = await tx.insert(t).values(values).returning();
        return { success: true, item: created };
      },
      storeId,
    );
  }

  @Patch("content/:kind/:id")
  @RequirePermissions("settings:manage")
  async update(@CurrentTenant() tenant: TenantContext, @Param("kind") kindRaw: string, @Param("id") id: string, @Body() rawBody: unknown) {
    const kind = this.parseKind(kindRaw);
    assertUuid(id);
    const input = (kind === "blog" ? BlogSchema : PageSchema).partial().parse(rawBody) as Partial<z.infer<typeof BlogSchema>>;
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const t = this.table(kind) as any;
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [existing] = await tx.select().from(t).where(and(eq(t.id, id), eq(t.storeId, storeId))).limit(1);
        if (!existing) throw new NotFoundException("Content not found.");
        const patch: Record<string, unknown> = { updatedAt: new Date() };
        for (const k of ["title", "status", "seoTitle", "seoDescription"] as const) if (input[k] !== undefined) patch[k] = input[k];
        if (input.bodyHtml !== undefined) patch.bodyHtml = sanitizeRichHtml(input.bodyHtml);
        if (input.handle !== undefined && input.handle.trim()) {
          patch.handle = await this.uniqueHandle(tx, kind, storeId, toHandle(input.handle, existing.handle), id);
        }
        if (kind === "blog") {
          for (const k of ["excerpt", "coverImageUrl", "authorName", "tags"] as const) if (input[k] !== undefined) patch[k] = input[k];
          if (input.publishedAt !== undefined) patch.publishedAt = input.publishedAt ? new Date(input.publishedAt) : null;
          if (input.status === "published" && !existing.publishedAt && input.publishedAt === undefined) patch.publishedAt = new Date();
        }
        const [updated] = await tx.update(t).set(patch).where(eq(t.id, id)).returning();
        return { success: true, item: updated };
      },
      storeId,
    );
  }

  @Delete("content/:kind/:id")
  @RequirePermissions("settings:manage")
  async remove(@CurrentTenant() tenant: TenantContext, @Param("kind") kindRaw: string, @Param("id") id: string) {
    const kind = this.parseKind(kindRaw);
    assertUuid(id);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const t = this.table(kind) as any;
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const del = await tx.delete(t).where(and(eq(t.id, id), eq(t.storeId, storeId))).returning({ id: t.id });
        if (!del.length) throw new NotFoundException("Content not found.");
        return { success: true };
      },
      storeId,
    );
  }

  private parseKind(raw: string): Kind {
    if (raw === "blog" || raw === "pages") return raw === "blog" ? "blog" : "page";
    throw new NotFoundException("Unknown content type.");
  }

  // ---------------------------------------------------------- redirects
  @Get("seo/redirects")
  @RequirePermissions("settings:read")
  async listRedirects(@CurrentTenant() tenant: TenantContext) {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => ({
        success: true,
        redirects: await tx.select().from(urlRedirects).where(eq(urlRedirects.storeId, storeId)).orderBy(desc(urlRedirects.createdAt)).limit(2000),
      }),
      storeId,
    );
  }

  @Post("seo/redirects")
  @RequirePermissions("settings:manage")
  async createRedirects(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    // Accepts one redirect or {redirects:[...]} for CSV bulk import.
    const parsed = z.union([RedirectSchema, z.object({ redirects: z.array(RedirectSchema).min(1).max(2000) })]).parse(rawBody);
    const list = "redirects" in parsed ? parsed.redirects : [parsed];
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const clean = list.map((r) => {
      const fromPath = normalizeRedirectPath(r.fromPath);
      const toPath = /^https?:\/\//i.test(r.toPath) ? r.toPath.trim() : normalizeRedirectPath(r.toPath);
      if (!fromPath || fromPath === "/") throw new BadRequestException(`Invalid "from" path: ${r.fromPath}`);
      if (!toPath) throw new BadRequestException(`Invalid target for ${r.fromPath}`);
      if (fromPath === toPath) throw new BadRequestException(`${r.fromPath} cannot redirect to itself.`);
      return { fromPath, toPath, statusCode: r.statusCode };
    });
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        let saved = 0;
        for (const r of clean) {
          await tx
            .insert(urlRedirects)
            .values({ workspaceId: tenant.workspaceId, storeId, ...r })
            .onConflictDoUpdate({
              target: [urlRedirects.storeId, urlRedirects.fromPath],
              set: { toPath: r.toPath, statusCode: r.statusCode, updatedAt: new Date() },
            });
          saved += 1;
        }
        return { success: true, saved };
      },
      storeId,
    );
  }

  @Delete("seo/redirects/:id")
  @RequirePermissions("settings:manage")
  async deleteRedirect(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const del = await tx.delete(urlRedirects).where(and(eq(urlRedirects.id, id), eq(urlRedirects.storeId, storeId))).returning({ id: urlRedirects.id });
        if (!del.length) throw new NotFoundException("Redirect not found.");
        return { success: true };
      },
      storeId,
    );
  }

  // ---------------------------------------------------------- SEO settings & audit
  @Get("seo/settings")
  @RequirePermissions("settings:read")
  async getSeo(@CurrentTenant() tenant: TenantContext) {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [store] = await tx.select().from(stores).where(eq(stores.id, storeId)).limit(1);
        if (!store) throw new NotFoundException("Store not found.");
        const seo = SeoSettingsSchema.parse(((store.settings || {}) as Record<string, any>).seo || {});
        const [prodRows, colRows, catRows] = await Promise.all([
          tx
            .select({ id: products.id, title: products.title, seoTitle: products.seoTitle, seoDescription: products.seoDescription, description: products.description, mediaUrls: products.mediaUrls })
            .from(products)
            .where(and(eq(products.storeId, storeId), eq(products.status, "active"))),
          tx.select({ id: collections.id, title: collections.title, seoDescription: collections.seoDescription }).from(collections).where(and(eq(collections.storeId, storeId), eq(collections.status, "active"))),
          tx.select({ id: categories.id }).from(categories).where(eq(categories.storeId, storeId)),
        ]);
        const issues = [
          ...prodRows.filter((p) => !p.seoDescription && !p.description).map((p) => ({ type: "product", id: p.id, title: p.title, issue: "No meta description or product description" })),
          ...prodRows.filter((p) => (p.seoTitle || p.title).length > 70).map((p) => ({ type: "product", id: p.id, title: p.title, issue: "Title longer than 70 characters (may be cut off in Google)" })),
          ...prodRows.filter((p) => !(p.mediaUrls || []).length).map((p) => ({ type: "product", id: p.id, title: p.title, issue: "No product image" })),
          ...colRows.filter((c) => !c.seoDescription).map((c) => ({ type: "collection", id: c.id, title: c.title, issue: "No meta description" })),
        ];
        if (!seo.homeTitle) issues.unshift({ type: "store", id: storeId, title: "Homepage", issue: "Homepage title is empty" });
        if (!seo.homeDescription) issues.unshift({ type: "store", id: storeId, title: "Homepage", issue: "Homepage meta description is empty" });
        return {
          success: true,
          settings: seo,
          baseUrl: storefrontBaseUrl(store, publicSlugFor(store, { slug: tenant.workspaceSlug })),
          counts: { products: prodRows.length, collections: colRows.length, categories: catRows.length },
          issues: issues.slice(0, 200),
        };
      },
      storeId,
    );
  }

  @Patch("seo/settings")
  @RequirePermissions("settings:manage")
  async updateSeo(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = SeoSettingsSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    await this.dbService.withTenant(
      tenant.workspaceId,
      (tx) =>
        tx
          .update(stores)
          .set({ settings: sql`jsonb_set(coalesce(${stores.settings}, '{}'::jsonb), '{seo}', ${JSON.stringify(input)}::jsonb, true)`, updatedAt: new Date() })
          .where(eq(stores.id, storeId)),
      storeId,
    );
    return { success: true, settings: input };
  }

  // ---------------------------------------------------------- public
  @Get("public/store/:storeKey/blog")
  @PublicRoute()
  async publicBlog(@Param("storeKey") storeKey: string, @Query("tag") tag = "", @Query("page") page = "1", @Query("lang") lang = "") {
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const pg = Math.max(1, Number(page) || 1);
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const conds = [eq(blogPosts.storeId, store.id), eq(blogPosts.status, "published"), sql`${blogPosts.publishedAt} <= now()`];
        if (tag.trim()) conds.push(sql`${blogPosts.tags} @> ${JSON.stringify([tag.trim()])}::jsonb`);
        const rows = await tx
          .select({
            id: blogPosts.id,
            title: blogPosts.title,
            handle: blogPosts.handle,
            excerpt: blogPosts.excerpt,
            coverImageUrl: blogPosts.coverImageUrl,
            authorName: blogPosts.authorName,
            tags: blogPosts.tags,
            publishedAt: blogPosts.publishedAt,
          })
          .from(blogPosts)
          .where(and(...conds))
          .orderBy(desc(blogPosts.publishedAt))
          .limit(12)
          .offset((pg - 1) * 12);
        const translator = await loadTranslator(tx, store, lang, ["post"]);
        return { success: true, page: pg, posts: rows.map((r) => translator.apply("post", r.id, r)) };
      },
      store.id,
    );
  }

  @Get("public/store/:storeKey/blog/:handle")
  @PublicRoute()
  async publicBlogPost(@Param("storeKey") storeKey: string, @Param("handle") handle: string, @Query("lang") lang = "") {
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const post = await this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const [row] = await tx
          .select()
          .from(blogPosts)
          .where(and(eq(blogPosts.storeId, store.id), eq(blogPosts.handle, toHandle(handle)), eq(blogPosts.status, "published"), sql`${blogPosts.publishedAt} <= now()`))
          .limit(1);
        return row && (await loadTranslator(tx, store, lang, ["post"])).apply("post", row.id, row);
      },
      store.id,
    );
    if (!post) throw new NotFoundException("Post not found.");
    const { workspaceId: _w, storeId: _s, ...rest } = post;
    return { success: true, post: { ...rest, seoTitle: post.seoTitle || post.title, seoDescription: post.seoDescription || post.excerpt } };
  }

  @Get("public/store/:storeKey/pages/:handle")
  @PublicRoute()
  async publicPage(@Param("storeKey") storeKey: string, @Param("handle") handle: string, @Query("lang") lang = "") {
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const page = await this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const [row] = await tx
          .select()
          .from(storePages)
          .where(and(eq(storePages.storeId, store.id), eq(storePages.handle, toHandle(handle)), eq(storePages.status, "published")))
          .limit(1);
        return row && (await loadTranslator(tx, store, lang, ["page"])).apply("page", row.id, row);
      },
      store.id,
    );
    if (!page) throw new NotFoundException("Page not found.");
    return {
      success: true,
      page: { id: page.id, title: page.title, handle: page.handle, bodyHtml: page.bodyHtml, seoTitle: page.seoTitle || page.title, seoDescription: page.seoDescription, updatedAt: page.updatedAt },
    };
  }

  /** Storefronts call this on a 404 to see if the path was moved. */
  @Get("public/store/:storeKey/redirect")
  @PublicRoute()
  async publicRedirect(@Param("storeKey") storeKey: string, @Query("path") path = "") {
    const from = normalizeRedirectPath(path);
    if (!from) return { success: true, redirect: null };
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const hit = await this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const [row] = await tx.select().from(urlRedirects).where(and(eq(urlRedirects.storeId, store.id), eq(urlRedirects.fromPath, from))).limit(1);
        if (row) await tx.update(urlRedirects).set({ hitCount: sql`${urlRedirects.hitCount} + 1` }).where(eq(urlRedirects.id, row.id));
        return row || null;
      },
      store.id,
    );
    return { success: true, redirect: hit ? { to: hit.toPath, statusCode: hit.statusCode } : null };
  }

  @Get("public/store/:storeKey/seo")
  @PublicRoute()
  async publicSeo(@Param("storeKey") storeKey: string) {
    const { store, publicSlug } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const settings = (store.settings || {}) as Record<string, any>;
    const seo = SeoSettingsSchema.parse(settings.seo || {});
    return {
      success: true,
      seo: {
        brandName: String(settings.branding?.brandName || store.name),
        logoUrl: resolveMediaUrl(store.logoUrl),
        faviconUrl: resolveMediaUrl(settings.branding?.faviconUrl),
        homeTitle: seo.homeTitle || String(settings.domainSettings?.seoTitle || "") || store.name,
        homeDescription: seo.homeDescription,
        ogImageUrl: resolveMediaUrl(seo.ogImageUrl),
        titleSuffix: seo.titleSuffix,
        allowIndexing: seo.allowIndexing,
        googleSiteVerification: seo.googleSiteVerification,
        canonicalBaseUrl: storefrontBaseUrl(store, publicSlug),
        storePages: publicStorePages(settings.storePages),
      },
    };
  }

  @Get("public/store/:storeKey/sitemap.xml")
  @PublicRoute()
  async sitemap(@Param("storeKey") storeKey: string, @Res({ passthrough: true }) reply: FastifyReply) {
    const { store, workspace, publicSlug } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const base = storefrontBaseUrl(store, publicSlug);
    const entries = await this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const [prods, cols, posts, pages] = await Promise.all([
          tx.select({ slug: products.slug, updatedAt: products.updatedAt }).from(products).where(and(eq(products.storeId, store.id), eq(products.status, "active"))),
          tx.select({ handle: collections.handle, updatedAt: collections.updatedAt }).from(collections).where(and(eq(collections.storeId, store.id), eq(collections.status, "active"))),
          tx
            .select({ handle: blogPosts.handle, updatedAt: blogPosts.updatedAt })
            .from(blogPosts)
            .where(and(eq(blogPosts.storeId, store.id), eq(blogPosts.status, "published"), sql`${blogPosts.publishedAt} <= now()`)),
          tx.select({ handle: storePages.handle, updatedAt: storePages.updatedAt }).from(storePages).where(and(eq(storePages.storeId, store.id), eq(storePages.status, "published"))),
        ]);
        return [
          { loc: base, priority: 1.0, lastmod: new Date() },
          ...(prods.length ? [{ loc: `${base}/products`, priority: 0.8 }] : []),
          ...cols.map((c) => ({ loc: `${base}/collections/${c.handle}`, lastmod: c.updatedAt, priority: 0.8 })),
          ...prods.map((p) => ({ loc: `${base}/products/${p.slug}`, lastmod: p.updatedAt, priority: 0.7 })),
          ...(posts.length ? [{ loc: `${base}/blog`, priority: 0.5 }] : []),
          ...posts.map((p) => ({ loc: `${base}/blog/${p.handle}`, lastmod: p.updatedAt, priority: 0.5 })),
          ...pages.map((p) => ({ loc: `${base}/pages/${p.handle}`, lastmod: p.updatedAt, priority: 0.4 })),
        ];
      },
      store.id,
    );
    reply.header("Content-Type", "application/xml; charset=utf-8");
    reply.header("Cache-Control", "public, max-age=3600");
    return buildSitemapXml(entries.slice(0, 50000));
  }

  @Get("public/store/:storeKey/robots.txt")
  @PublicRoute()
  async robots(@Param("storeKey") storeKey: string, @Res({ passthrough: true }) reply: FastifyReply) {
    const { store, publicSlug } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const seo = SeoSettingsSchema.parse(((store.settings || {}) as Record<string, any>).seo || {});
    reply.header("Content-Type", "text/plain; charset=utf-8");
    reply.header("Cache-Control", "public, max-age=3600");
    return buildRobotsTxt(storefrontBaseUrl(store, publicSlug), seo.robotsExtra, seo.allowIndexing);
  }
}
