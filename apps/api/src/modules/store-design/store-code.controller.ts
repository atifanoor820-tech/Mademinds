import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpException,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Query,
  Res,
} from "@nestjs/common";
import { and, asc, eq, sql } from "drizzle-orm";
import type { FastifyReply } from "fastify";
import { z } from "zod";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { R2StorageService } from "../../common/r2-storage.service";
import { RedisService } from "../../common/redis.service";
import { DatabaseService } from "../../db";
import { stores } from "../../db/schema";
import { CODE_LIMITS, codeContentType, codePrefix, type CodeUpload, downloadRepo, GITHUB_NAME, GITHUB_REF, isCodePath, readStoreCode, UUID } from "./store-code";

const mb = (bytes: number) => Math.round(bytes / 1024 / 1024);

const FilesSchema = z.object({
  upload: z.string().regex(UUID),
  files: z.array(z.object({ path: z.string(), data: z.string() })).min(1).max(CODE_LIMITS.files),
});
const FinishSchema = z.object({ upload: z.string().regex(UUID), name: z.string().trim().max(120).default("") });
const GithubSchema = z.object({
  owner: z.string().regex(GITHUB_NAME),
  repo: z.string().regex(GITHUB_NAME),
  ref: z.string().regex(GITHUB_REF).default("HEAD"),
});
const LiveSchema = z.object({ upload: z.string().regex(UUID).nullable() });

function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.output<T> {
  const parsed = schema.safeParse(body ?? {});
  if (!parsed.success) throw new BadRequestException("The upload is not valid. Please choose the files again.");
  return parsed.data;
}

/**
 * A merchant's own storefront code. The browser unpacks the zip and sends the files in small batches under an upload
 * id it picked; `finish` checks the result and makes it the latest upload; `live` puts it on the store or takes it off.
 */
@Controller("api/v1")
export class StoreCodeController {
  constructor(
    private readonly r2: R2StorageService,
    private readonly redis: RedisService,
    private readonly dbService: DatabaseService,
  ) {}

  @Post("store-code/files")
  @RequirePermissions("settings:manage")
  async addFiles(@CurrentTenant() tenant: TenantContext, @Body() body: unknown) {
    const input = parse(FilesSchema, body);
    const limit = await this.redis.checkRateLimit("store-code", tenant.workspaceId, 120, 3600);
    if (!limit.allowed) throw new HttpException("Too many uploads in the last hour. Please try again later.", HttpStatus.TOO_MANY_REQUESTS);

    const files = input.files.map((f) => {
      if (!isCodePath(f.path)) throw new BadRequestException(`"${String(f.path).slice(0, 80)}" cannot be uploaded: its name or file type is not allowed.`);
      const body = Buffer.from(f.data, "base64");
      if (body.length > CODE_LIMITS.fileBytes) throw new BadRequestException(`"${f.path}" is larger than ${mb(CODE_LIMITS.fileBytes)} MB.`);
      return { path: f.path, body };
    });
    const store = await this.store(tenant);
    const { latest, live } = readStoreCode(store.settings);
    if ([latest?.id, live?.id].includes(input.upload)) throw new BadRequestException("This upload is already finished. Please start a new one.");

    const prefix = codePrefix(store.id, input.upload);
    for (let i = 0; i < files.length; i += 8) {
      await Promise.all(files.slice(i, i + 8).map((f) => this.r2.putObject(prefix + f.path, f.body, codeContentType(f.path)!)));
    }
    return { success: true, count: files.length };
  }

  /** A public GitHub repository as a zip. The browser picks the website out of it and uploads that like any other zip. */
  @Post("store-code/github")
  @RequirePermissions("settings:manage")
  async github(@CurrentTenant() tenant: TenantContext, @Body() body: unknown, @Res() reply: FastifyReply) {
    const parsed = GithubSchema.safeParse(body ?? {});
    if (!parsed.success) throw new BadRequestException("This is not a link to a GitHub repository.");
    const limit = await this.redis.checkRateLimit("store-code-github", tenant.workspaceId, 30, 3600);
    if (!limit.allowed) throw new HttpException("Too many imports in the last hour. Please try again later.", HttpStatus.TOO_MANY_REQUESTS);
    const { owner, repo, ref } = parsed.data;
    const zip = await downloadRepo(owner, repo, ref);
    return reply.header("Content-Type", "application/zip").header("Cache-Control", "no-store").header("X-Content-Type-Options", "nosniff").send(zip);
  }

  @Post("store-code/finish")
  @RequirePermissions("settings:manage")
  async finish(@CurrentTenant() tenant: TenantContext, @Body() body: unknown) {
    const input = parse(FinishSchema, body);
    const store = await this.store(tenant);
    const prefix = codePrefix(store.id, input.upload);
    const objects = await this.r2.listObjects(prefix);
    const bytes = objects.reduce((sum, o) => sum + o.size, 0);
    const problem = !objects.some((o) => o.key === `${prefix}index.html`)
      ? "There is no index.html in your upload. That file is your home page."
      : objects.length > CODE_LIMITS.files
        ? `An upload can have at most ${CODE_LIMITS.files} files.`
        : bytes > CODE_LIMITS.totalBytes
          ? `An upload can be at most ${mb(CODE_LIMITS.totalBytes)} MB.`
          : "";
    if (problem) {
      await this.r2.deleteObjects(objects.map((o) => o.key));
      throw new BadRequestException(problem);
    }

    const latest: CodeUpload = { id: input.upload, name: input.name, files: objects.length, bytes, uploadedAt: new Date().toISOString() };
    const settings = await this.save(tenant, store.id, (code) => ({ ...code, latest }));

    // Only the live and the latest upload are kept; this also clears uploads that were never finished.
    const keep = [latest.id, readStoreCode(settings).live?.id].filter(Boolean).map((id) => codePrefix(store.id, id));
    const old = (await this.r2.listObjects(codePrefix(store.id))).filter((o) => !keep.some((k) => o.key.startsWith(k)));
    await this.r2.deleteObjects(old.map((o) => o.key));
    return { success: true, settings };
  }

  /** upload: id of the latest upload to put it live, null to go back to the MadeMinds design. */
  @Post("store-code/live")
  @RequirePermissions("settings:manage")
  async setLive(@CurrentTenant() tenant: TenantContext, @Body() body: unknown) {
    const input = parse(LiveSchema, body);
    const store = await this.store(tenant);
    const settings = await this.save(tenant, store.id, (code) => {
      if (input.upload && code.latest?.id !== input.upload) throw new BadRequestException("A newer upload exists. Reload the page and try again.");
      return { ...code, live: input.upload ? code.latest : null };
    });
    return { success: true, settings };
  }

  /** One uploaded file. The web app serves it at /store-code/… and isolates it from the rest of the site. */
  @PublicRoute()
  @Get("public/store-code/:storeId/:upload")
  async file(@Param("storeId") storeId: string, @Param("upload") uploadId: string, @Query("path") path: string, @Res() reply: FastifyReply) {
    const body = UUID.test(storeId) && UUID.test(uploadId) && isCodePath(path) ? await this.r2.getObject(codePrefix(storeId, uploadId) + path) : null;
    if (!body) throw new NotFoundException("File not found.");
    return reply
      .header("Content-Type", codeContentType(path)!)
      .header("Cache-Control", "public, max-age=31536000, immutable")
      .header("X-Content-Type-Options", "nosniff")
      // The public API is reachable on the dashboard's own address too: never let an uploaded page run there.
      .header("Content-Security-Policy", "sandbox; default-src 'none'")
      .send(body);
  }

  /** The store the dashboard is working on, chosen like GET/PATCH settings. */
  private async store(tenant: TenantContext) {
    return this.dbService.withTenant(tenant.workspaceId, async (tx) => {
      const rows = await tx
        .select({ id: stores.id, settings: stores.settings })
        .from(stores)
        .where(and(eq(stores.workspaceId, tenant.workspaceId), tenant.storeId ? eq(stores.id, tenant.storeId) : undefined))
        .orderBy(asc(stores.createdAt));
      const store = rows.find((s) => !tenant.allowedStoreIds || tenant.allowedStoreIds.includes(s.id));
      if (!store) throw new BadRequestException("No accessible active store found.");
      return store;
    });
  }

  /** Changes settings.storeCode only, on the locked row, so other settings saved meanwhile are not lost. */
  private async save(tenant: TenantContext, storeId: string, change: (code: ReturnType<typeof readStoreCode>) => ReturnType<typeof readStoreCode>) {
    return this.dbService.withTenant(tenant.workspaceId, async (tx) => {
      const [row] = await tx.select({ settings: stores.settings }).from(stores).where(eq(stores.id, storeId)).for("update");
      const storeCode = change(readStoreCode(row?.settings));
      const [updated] = await tx
        .update(stores)
        .set({ settings: sql`coalesce(${stores.settings}, '{}'::jsonb) || ${JSON.stringify({ storeCode })}::jsonb` })
        .where(and(eq(stores.id, storeId), eq(stores.workspaceId, tenant.workspaceId)))
        .returning({ settings: stores.settings });
      return updated.settings;
    });
  }
}
