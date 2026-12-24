import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Post, Put, Res } from "@nestjs/common";
import { and, desc, eq, sql } from "drizzle-orm";
import type { FastifyReply } from "fastify";
import { z } from "zod";
import { AuditService } from "../../common/audit.service";
import { CryptoService } from "../../common/crypto.service";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { assertPlanFeature } from "../../common/plan-limits";
import { DatabaseService } from "../../db";
import { reportExports, reportSchedules } from "../../db/schema";
import { assertUuid, resolveActiveStoreId } from "../commerce/commerce-data";
import { ExportsService, isTimeZone, nextRun, REPORTS } from "./exports.service";

const ScheduleSchema = z.object({
  name: z.string().trim().min(1).max(100),
  report: z.enum(Object.keys(REPORTS) as [string, ...string[]]),
  frequency: z.enum(["daily", "weekly", "monthly"]),
  dayOfWeek: z.coerce.number().int().min(0).max(6).default(1),
  dayOfMonth: z.coerce.number().int().min(1).max(31).default(1),
  hour: z.coerce.number().int().min(0).max(23).default(8),
  timeZone: z.string().trim().max(60).refine(isTimeZone, "Unknown time zone.").default("UTC"),
  recipients: z.array(z.string().trim().toLowerCase().email().max(160)).max(10).default([]),
  isActive: z.boolean().default(true),
});

const sendCsv = (reply: FastifyReply, file: { fileName: string; content: string }) =>
  reply
    .header("Content-Type", "text/csv; charset=utf-8")
    .header("Content-Disposition", `attachment; filename="${file.fileName.replace(/[^\w.-]/g, "_")}"`)
    .header("Cache-Control", "no-store")
    .header("X-Robots-Tag", "noindex")
    .send(file.content);

@Controller("api/v1")
export class ExportsController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
    private readonly exportsService: ExportsService,
  ) {}

  @Get("report-exports")
  @RequirePermissions("orders:export")
  async list(@CurrentTenant() tenant: TenantContext) {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [schedules, files] = await Promise.all([
          tx.select().from(reportSchedules).where(eq(reportSchedules.storeId, storeId)).orderBy(desc(reportSchedules.createdAt)),
          tx
            .select({ id: reportExports.id, scheduleId: reportExports.scheduleId, report: reportExports.report, fileName: reportExports.fileName, rowCount: reportExports.rowCount, createdAt: reportExports.createdAt, expiresAt: reportExports.expiresAt })
            .from(reportExports)
            .where(and(eq(reportExports.storeId, storeId), sql`${reportExports.expiresAt} > now()`))
            .orderBy(desc(reportExports.createdAt))
            .limit(50),
        ]);
        return { success: true, reports: Object.entries(REPORTS).map(([key, r]) => ({ key, label: r.label, period: r.period })), schedules, files };
      },
      storeId,
    );
  }

  @Post("report-exports/schedules")
  @RequirePermissions("orders:export")
  create(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    return this.save(tenant, rawBody);
  }

  @Put("report-exports/schedules/:id")
  @RequirePermissions("orders:export")
  update(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "schedule id");
    return this.save(tenant, rawBody, id);
  }

  private async save(tenant: TenantContext, rawBody: unknown, id?: string) {
    const input = ScheduleSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        await assertPlanFeature(tx, tenant.workspaceId, "scheduledExports", "scheduled exports");
        if (!id) {
          const [{ count }] = await tx.select({ count: sql<number>`count(*)::int` }).from(reportSchedules).where(eq(reportSchedules.storeId, storeId));
          if (count >= 20) throw new BadRequestException("A store can have up to 20 schedules.");
        }
        const values = { ...input, nextRunAt: nextRun(input, new Date()), lastError: "" };
        const [schedule] = id
          ? await tx.update(reportSchedules).set(values).where(and(eq(reportSchedules.id, id), eq(reportSchedules.storeId, storeId))).returning()
          : await tx.insert(reportSchedules).values({ ...values, workspaceId: tenant.workspaceId, storeId, createdBy: tenant.userId }).returning();
        if (!schedule) throw new NotFoundException("Schedule not found.");
        await this.audit.log(
          { workspaceId: tenant.workspaceId, storeId, actorId: tenant.userId, actorRole: tenant.roleSlug, action: id ? "report_schedule.updated" : "report_schedule.created", entityType: "report_schedule", entityId: schedule.id, newValue: { report: input.report, frequency: input.frequency, recipients: input.recipients.length }, requestId: tenant.requestId, ipAddress: tenant.ipAddress },
          tx,
        );
        return { success: true, schedule };
      },
      storeId,
    );
  }

  @Delete("report-exports/schedules/:id")
  @RequirePermissions("orders:export")
  async remove(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "schedule id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const gone = await tx.delete(reportSchedules).where(and(eq(reportSchedules.id, id), eq(reportSchedules.storeId, storeId))).returning({ id: reportSchedules.id });
        if (!gone.length) throw new NotFoundException("Schedule not found.");
        return { success: true };
      },
      storeId,
    );
  }

  @Post("report-exports/schedules/:id/run")
  @RequirePermissions("orders:export")
  async runNow(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "schedule id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const [schedule] = await this.dbService.withTenant(
      tenant.workspaceId,
      (tx) => tx.select().from(reportSchedules).where(and(eq(reportSchedules.id, id), eq(reportSchedules.storeId, storeId))).limit(1),
      storeId,
    );
    if (!schedule) throw new NotFoundException("Schedule not found.");
    try {
      await this.exportsService.run(schedule);
      return { success: true, emailed: schedule.recipients.length > 0 };
    } catch (err: any) {
      throw new BadRequestException(err?.message || "The report could not be made.");
    }
  }

  @Get("report-exports/files/:id")
  @RequirePermissions("orders:export")
  async download(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Res() reply: FastifyReply) {
    assertUuid(id, "file id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const [file] = await this.dbService.withTenant(
      tenant.workspaceId,
      (tx) => tx.select().from(reportExports).where(and(eq(reportExports.id, id), eq(reportExports.storeId, storeId))).limit(1),
      storeId,
    );
    if (!file) throw new NotFoundException("This file does not exist any more.");
    return sendCsv(reply, file);
  }

  /** The link in the report email. */
  @Get("public/exports/:token")
  @PublicRoute()
  async publicDownload(@Param("token") token: string, @Res() reply: FastifyReply) {
    if (!/^[A-Za-z0-9_-]{40,64}$/.test(token)) throw new NotFoundException("This link is not valid.");
    const [file] = await this.dbService.withPlatformScope((tx) =>
      tx.select().from(reportExports).where(and(eq(reportExports.tokenHash, this.crypto.sha256(token)), sql`${reportExports.tokenExpiresAt} > now()`)).limit(1),
    );
    if (!file) throw new NotFoundException("This link has expired. Ask the store team for a new one.");
    return sendCsv(reply, file);
  }
}
