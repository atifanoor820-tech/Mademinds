import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, HttpCode, HttpException, HttpStatus, NotFoundException, Param, Patch, Post, Query } from "@nestjs/common";
import { and, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { RequirePermissions } from "../../common/decorators/permissions.decorator";
import { RedisService } from "../../common/redis.service";
import { DatabaseService } from "../../db";
import { marketplaceInstalls, marketplaceThemes, notifications, stores } from "../../db/schema";
import { assertUuid, resolveActiveStoreId } from "../commerce/commerce-data";
import { MAX_PACKAGE_BYTES, themeLook, themePackage } from "./theme-package";

const MAX_SHARED = 10;
const CATEGORIES = ["fashion", "beauty", "home", "food", "electronics", "kids", "other"] as const;
const SubmitSchema = z.object({
  name: z.string().trim().min(2, "Give the theme a name.").max(60),
  authorName: z.string().trim().min(2, "Write who made it.").max(60),
  description: z.string().trim().min(10, "Describe the theme in a sentence.").max(300),
  category: z.enum(CATEGORIES),
  /** One of the store's unpublished themes; without it the live theme is shared. */
  draftId: z.string().max(80).nullable().default(null),
  rightsConfirmed: z.literal(true, { errorMap: () => ({ message: "Confirm that you may share the pictures and texts." }) }),
});
const ReviewSchema = z.object({ status: z.enum(["approved", "rejected"]), note: z.string().trim().max(500).default("") });
const InstallSchema = z.object({ key: z.string().regex(/^(mm:[a-z0-9-]{2,40}|[0-9a-f-]{36})$/) });

const about = {
  id: marketplaceThemes.id,
  name: marketplaceThemes.name,
  authorName: marketplaceThemes.authorName,
  description: marketplaceThemes.description,
  category: marketplaceThemes.category,
  status: marketplaceThemes.status,
  reviewNote: marketplaceThemes.reviewNote,
  createdAt: marketplaceThemes.createdAt,
  values: marketplaceThemes.values,
};
const withLook = <T extends { values: unknown }>({ values, ...row }: T) => ({ ...row, look: themeLook(values) });

function assertPlatformAdmin(tenant: TenantContext) {
  if (!tenant?.isPlatformSuperAdmin) throw new ForbiddenException("Platform Super-Admin access is required.");
}

/** Free themes merchants share with each other. A person at MadeMinds looks at each one before others can see it. */
@Controller("api/v1")
export class MarketplaceController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  @Get("marketplace/themes")
  @RequirePermissions("settings:read")
  async list(@CurrentTenant() tenant: TenantContext) {
    // Themes come from other workspaces, so this reads across them: only approved ones and the caller's own.
    return this.dbService.withPlatformScope(async (tx) => {
      const [themes, mine, installs] = await Promise.all([
        tx.select(about).from(marketplaceThemes).where(eq(marketplaceThemes.status, "approved")).orderBy(desc(marketplaceThemes.createdAt)).limit(200),
        tx
          .select(about)
          .from(marketplaceThemes)
          .where(and(eq(marketplaceThemes.workspaceId, tenant.workspaceId), ne(marketplaceThemes.status, "withdrawn")))
          .orderBy(desc(marketplaceThemes.createdAt)),
        tx.select({ key: marketplaceInstalls.themeKey, n: sql<number>`count(*)::int` }).from(marketplaceInstalls).groupBy(marketplaceInstalls.themeKey),
      ]);
      return {
        success: true,
        themes: themes.map(({ reviewNote: _note, ...t }) => withLook(t)),
        mine: mine.map(withLook),
        installs: Object.fromEntries(installs.map((i) => [i.key, Number(i.n)])),
      };
    });
  }

  @Get("marketplace/themes/:id")
  @RequirePermissions("settings:read")
  async one(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "theme id");
    const [theme] = await this.dbService.withPlatformScope((tx) =>
      tx
        .select(about)
        .from(marketplaceThemes)
        .where(and(eq(marketplaceThemes.id, id), tenant.isPlatformSuperAdmin ? undefined : or(eq(marketplaceThemes.status, "approved"), eq(marketplaceThemes.workspaceId, tenant.workspaceId))))
        .limit(1),
    );
    if (!theme) throw new NotFoundException("This theme is no longer available.");
    return { success: true, theme };
  }

  @Post("marketplace/themes")
  @RequirePermissions("settings:manage")
  async submit(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const { draftId, rightsConfirmed: _ok, ...input } = SubmitSchema.parse(rawBody);
    const limit = await this.redis.checkRateLimit("theme-submit", tenant.workspaceId, 10, 86_400);
    if (!limit.allowed) throw new HttpException("You shared many themes today. Please try again tomorrow.", HttpStatus.TOO_MANY_REQUESTS);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [store] = await tx.select({ name: stores.name, settings: stores.settings }).from(stores).where(and(eq(stores.id, storeId), eq(stores.workspaceId, tenant.workspaceId))).limit(1);
        const [{ n }] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(marketplaceThemes)
          .where(and(eq(marketplaceThemes.workspaceId, tenant.workspaceId), inArray(marketplaceThemes.status, ["pending", "approved"])));
        if (Number(n) >= MAX_SHARED) throw new BadRequestException(`You can share ${MAX_SHARED} themes. Remove one first.`);
        // Read here and not taken from the request, so only what the editor saved can be shared.
        const settings = (store?.settings || {}) as Record<string, any>;
        const draft = draftId ? (Array.isArray(settings.storeDrafts) ? settings.storeDrafts : []).find((d: any) => d?.id === draftId) : null;
        if (draftId && !draft?.values) throw new NotFoundException("This theme was deleted. Reload the page.");
        const values = themePackage(draft ? draft.values : settings, [store?.name || "", String(settings.branding?.brandName || "")]);
        if (JSON.stringify(values).length > MAX_PACKAGE_BYTES) throw new BadRequestException("This theme is too big to share. Use smaller pictures and try again.");
        const [row] = await tx
          .insert(marketplaceThemes)
          .values({ ...input, values, workspaceId: tenant.workspaceId, storeId, createdBy: tenant.userId })
          .returning(about);
        return { success: true, theme: withLook(row) };
      },
      storeId,
    );
  }

  /** Stores that already use the theme keep it: they have their own copy. */
  @Delete("marketplace/themes/:id")
  @RequirePermissions("settings:manage")
  async withdraw(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "theme id");
    const rows = await this.dbService.withTenant(tenant.workspaceId, (tx) =>
      tx
        .update(marketplaceThemes)
        .set({ status: "withdrawn", values: {} })
        .where(and(eq(marketplaceThemes.id, id), eq(marketplaceThemes.workspaceId, tenant.workspaceId)))
        .returning({ id: marketplaceThemes.id }),
    );
    if (!rows.length) throw new NotFoundException("Theme not found.");
    return { success: true };
  }

  @Post("marketplace/installs")
  @HttpCode(200)
  @RequirePermissions("settings:manage")
  async installed(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const { key } = InstallSchema.parse(rawBody);
    await this.dbService.withPlatformScope(async (tx) => {
      if (!key.startsWith("mm:")) {
        assertUuid(key, "theme id");
        const [theme] = await tx.select({ workspaceId: marketplaceThemes.workspaceId }).from(marketplaceThemes).where(and(eq(marketplaceThemes.id, key), eq(marketplaceThemes.status, "approved"))).limit(1);
        if (!theme || theme.workspaceId === tenant.workspaceId) return; // own use does not count
      }
      await tx.insert(marketplaceInstalls).values({ workspaceId: tenant.workspaceId, themeKey: key }).onConflictDoNothing();
    });
    return { success: true };
  }

  // ------------------------------------------------------------------ MadeMinds staff
  @Get("platform/marketplace-themes")
  async queue(@CurrentTenant() tenant: TenantContext, @Query("status") status = "pending") {
    assertPlatformAdmin(tenant);
    const wanted = (["pending", "approved", "rejected"] as const).find((s) => s === status) || "pending";
    const rows = await this.dbService.withPlatformScope((tx) =>
      tx.select({ ...about, storeName: stores.name }).from(marketplaceThemes).innerJoin(stores, eq(stores.id, marketplaceThemes.storeId)).where(eq(marketplaceThemes.status, wanted)).orderBy(desc(marketplaceThemes.createdAt)).limit(100),
    );
    return { success: true, themes: rows.map((r) => ({ ...withLook(r), values: r.values })) };
  }

  @Patch("platform/marketplace-themes/:id")
  async review(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertPlatformAdmin(tenant);
    assertUuid(id, "theme id");
    const { status, note } = ReviewSchema.parse(rawBody);
    if (status === "rejected" && !note) throw new BadRequestException("Tell the merchant why.");
    return this.dbService.withPlatformScope(async (tx) => {
      const [row] = await tx
        .update(marketplaceThemes)
        .set({ status, reviewNote: note, reviewedAt: new Date() })
        .where(and(eq(marketplaceThemes.id, id), ne(marketplaceThemes.status, "withdrawn")))
        .returning({ workspaceId: marketplaceThemes.workspaceId, name: marketplaceThemes.name });
      if (!row) throw new NotFoundException("The merchant took this theme back.");
      await tx.insert(notifications).values({
        workspaceId: row.workspaceId,
        category: "system",
        severity: status === "approved" ? "success" : "warning",
        title: status === "approved" ? `"${row.name}" is in the theme marketplace` : `"${row.name}" was not accepted`,
        body: status === "approved" ? "Other stores can use your theme now." : note,
        actionUrl: "/online-store",
      });
      return { success: true };
    });
  }
}
