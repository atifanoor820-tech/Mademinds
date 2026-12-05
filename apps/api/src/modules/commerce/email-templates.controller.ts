import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, Put } from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { RequirePermissions } from "../../common/decorators/permissions.decorator";
import { DatabaseService } from "../../db";
import { emailTemplates } from "../../db/schema";
import { EMAIL_EVENTS, getEmailEvent, renderEmailTemplate, sampleEmailVariables } from "./commerce-engine";
import { resolveActiveStoreId } from "./commerce-data";
import { sanitizeRichHtml } from "./content.controller";
import { EmailTemplatesService } from "./email-templates.service";

const SaveSchema = z.object({
  subject: z.string().trim().min(1, "Subject is required.").max(250),
  bodyHtml: z.string().min(1, "Email body is required.").max(100_000),
  isEnabled: z.boolean().default(true),
});

const PreviewSchema = z.object({
  subject: z.string().max(250).optional(),
  bodyHtml: z.string().max(100_000).optional(),
});

@Controller("api/v1")
export class EmailTemplatesController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly emails: EmailTemplatesService,
  ) {}

  private requireEvent(key: string) {
    const def = getEmailEvent(key);
    if (!def) throw new NotFoundException("Unknown email notification.");
    return def;
  }

  @Get("email-templates")
  @RequirePermissions("settings:read")
  async list(@CurrentTenant() tenant: TenantContext) {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const rows = await this.dbService.withTenant(tenant.workspaceId, (tx) => tx.select().from(emailTemplates).where(eq(emailTemplates.storeId, storeId)), storeId);
    const byKey = new Map(rows.map((r) => [r.eventKey, r]));
    return {
      success: true,
      templates: EMAIL_EVENTS.map((e) => {
        const r = byKey.get(e.key);
        return {
          key: e.key,
          label: e.label,
          group: e.group,
          description: e.description,
          isEnabled: r ? r.isEnabled : true,
          isCustomized: Boolean(r && (r.subject || r.bodyHtml)),
          sentCount: r?.sentCount || 0,
          lastSentAt: r?.lastSentAt || null,
          updatedAt: r?.updatedAt || null,
        };
      }),
    };
  }

  @Get("email-templates/:key")
  @RequirePermissions("settings:read")
  async getOne(@CurrentTenant() tenant: TenantContext, @Param("key") key: string) {
    const def = this.requireEvent(key);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const tpl = await this.emails.resolveTemplate(tenant.workspaceId, storeId, key);
    return {
      success: true,
      template: {
        key: def.key,
        label: def.label,
        description: def.description,
        variables: def.variables,
        subject: tpl!.subject,
        bodyHtml: tpl!.bodyHtml,
        isEnabled: tpl!.isEnabled,
        isCustomized: Boolean(tpl!.row && (tpl!.row.subject || tpl!.row.bodyHtml)),
        defaultSubject: def.defaultSubject,
        defaultBody: def.defaultBody,
      },
    };
  }

  @Put("email-templates/:key")
  @RequirePermissions("settings:manage")
  async save(@CurrentTenant() tenant: TenantContext, @Param("key") key: string, @Body() rawBody: unknown) {
    this.requireEvent(key);
    const input = SaveSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const bodyHtml = sanitizeRichHtml(input.bodyHtml);
    const [row] = await this.dbService.withTenant(
      tenant.workspaceId,
      (tx) =>
        tx
          .insert(emailTemplates)
          .values({ workspaceId: tenant.workspaceId, storeId, eventKey: key, subject: input.subject, bodyHtml, isEnabled: input.isEnabled, updatedBy: tenant.userId })
          .onConflictDoUpdate({
            target: [emailTemplates.storeId, emailTemplates.eventKey],
            set: { subject: input.subject, bodyHtml, isEnabled: input.isEnabled, updatedBy: tenant.userId, updatedAt: new Date() },
          })
          .returning(),
      storeId,
    );
    return { success: true, template: row };
  }

  @Put("email-templates/:key/enabled")
  @RequirePermissions("settings:manage")
  async toggle(@CurrentTenant() tenant: TenantContext, @Param("key") key: string, @Body() rawBody: unknown) {
    this.requireEvent(key);
    const { isEnabled } = z.object({ isEnabled: z.boolean() }).parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    await this.dbService.withTenant(
      tenant.workspaceId,
      (tx) =>
        tx
          .insert(emailTemplates)
          .values({ workspaceId: tenant.workspaceId, storeId, eventKey: key, isEnabled, updatedBy: tenant.userId })
          .onConflictDoUpdate({ target: [emailTemplates.storeId, emailTemplates.eventKey], set: { isEnabled, updatedAt: new Date() } }),
      storeId,
    );
    return { success: true, isEnabled };
  }

  /** Back to the built-in wording (keeps on/off state and stats). */
  @Post("email-templates/:key/reset")
  @RequirePermissions("settings:manage")
  async reset(@CurrentTenant() tenant: TenantContext, @Param("key") key: string) {
    this.requireEvent(key);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    await this.dbService.withTenant(
      tenant.workspaceId,
      (tx) =>
        tx
          .update(emailTemplates)
          .set({ subject: "", bodyHtml: "", updatedAt: new Date() })
          .where(and(eq(emailTemplates.storeId, storeId), eq(emailTemplates.eventKey, key))),
      storeId,
    );
    return { success: true };
  }

  @Post("email-templates/:key/preview")
  @RequirePermissions("settings:read")
  async preview(@CurrentTenant() tenant: TenantContext, @Param("key") key: string, @Body() rawBody: unknown) {
    this.requireEvent(key);
    const input = PreviewSchema.parse(rawBody || {});
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const tpl = await this.emails.resolveTemplate(tenant.workspaceId, storeId, key);
    const ctx = await this.emails.storeVariables(tenant.workspaceId, storeId);
    const vars = { ...sampleEmailVariables(ctx?.vars.store_name || "Your Store", ctx?.store.currencyCode || "PKR"), ...(ctx?.vars || {}) };
    return {
      success: true,
      subject: renderEmailTemplate(input.subject ?? tpl!.subject, vars, false),
      html: renderEmailTemplate(sanitizeRichHtml(input.bodyHtml ?? tpl!.bodyHtml), vars),
    };
  }

  /** Sends the (unsaved) template with sample data to the signed-in admin. */
  @Post("email-templates/:key/test")
  @RequirePermissions("settings:manage")
  async test(@CurrentTenant() tenant: TenantContext, @Param("key") key: string, @Body() rawBody: unknown) {
    this.requireEvent(key);
    const input = PreviewSchema.extend({ to: z.string().trim().email().max(160).optional() }).parse(rawBody || {});
    const to = input.to || tenant.email;
    if (!to) throw new BadRequestException("No email address to send the test to.");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const ctx = await this.emails.storeVariables(tenant.workspaceId, storeId);
    const vars = { ...sampleEmailVariables(ctx?.vars.store_name || "Your Store", ctx?.store.currencyCode || "PKR"), ...(ctx?.vars || {}) };
    const res = await this.emails.sendEvent({
      workspaceId: tenant.workspaceId,
      storeId,
      eventKey: key,
      to,
      variables: vars,
      overrideSubject: input.subject ? `[TEST] ${input.subject}` : undefined,
      overrideBodyHtml: input.bodyHtml ? sanitizeRichHtml(input.bodyHtml) : undefined,
      ignoreDisabled: true,
    });
    return { success: res.sent, message: res.sent ? `Test email queued to ${to}.` : res.reason };
  }
}
