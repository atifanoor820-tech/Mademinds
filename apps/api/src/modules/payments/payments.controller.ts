import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { AuditService } from "../../common/audit.service";
import { CryptoService } from "../../common/crypto.service";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { RedisService } from "../../common/redis.service";
import { assertPlanRoom } from "../../common/plan-limits";
import { DatabaseService } from "../../db";
import { storePaymentGateways, stores } from "../../db/schema";
import type { PaymentProvider } from "../../db/schema/payments";
import { assertUuid, resolveActiveStoreId } from "../commerce/commerce-data";
import { autoSubmitHtml, Creds, credentialHints, GATEWAYS, gatewayCatalog, PROVIDERS, supportsCurrency } from "./gateway-adapters";
import { paymentPageUrl, PaymentsService, paymentWebhookUrl } from "./payments.service";
import { readLanguages } from "../growth/growth-settings";
import { publicPixels } from "../growth/tracking.service";
import { storeTimeoutMinutes } from "./order-expiry.service";

const ProviderEnum = z.enum(PROVIDERS as [PaymentProvider, ...PaymentProvider[]]);
const Credentials = z.record(z.string().max(80), z.string().trim().max(2000));

const ConnectSchema = z.object({
  provider: ProviderEnum,
  mode: z.enum(["test", "live"]).default("test"),
  credentials: Credentials,
  displayName: z.string().trim().max(60).optional().default(""),
  alertEmail: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().email().max(160).optional()),
  isActive: z.boolean().optional().default(true),
  position: z.number().int().min(0).max(1000).optional().default(100),
});

const UpdateSchema = z.object({
  mode: z.enum(["test", "live"]).optional(),
  credentials: Credentials.optional(),
  displayName: z.string().trim().max(60).optional(),
  alertEmail: z.preprocess((v) => (v === "" ? null : v), z.string().trim().email().max(160).nullable().optional()),
  isActive: z.boolean().optional(),
  position: z.number().int().min(0).max(1000).optional(),
});

const publicView = (g: typeof storePaymentGateways.$inferSelect) => ({
  id: g.id,
  provider: g.provider,
  label: GATEWAYS[g.provider]?.label || g.provider,
  mode: g.mode,
  displayName: g.displayName,
  credentialHints: g.credentialHints,
  alertEmail: g.alertEmail,
  isActive: g.isActive,
  position: g.position,
  lastPaymentAt: g.lastPaymentAt,
  webhookUrl: GATEWAYS[g.provider]?.verifyWebhook ? paymentWebhookUrl(g.id) : null,
  createdAt: g.createdAt,
});

@Controller("api/v1")
export class PaymentsController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
    private readonly redis: RedisService,
    private readonly payments: PaymentsService,
  ) {}

  // ================================================================ admin
  @Get("payment-gateways")
  @RequirePermissions("settings:read")
  async list(@CurrentTenant() tenant: TenantContext) {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const { gateways, store } = await this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => ({
        gateways: await tx
          .select()
          .from(storePaymentGateways)
          .where(eq(storePaymentGateways.storeId, storeId))
          .orderBy(asc(storePaymentGateways.position), asc(storePaymentGateways.createdAt)),
        store: (await tx.select().from(stores).where(eq(stores.id, storeId)).limit(1))[0],
      }),
      storeId,
    );
    const currencyCode = store?.currencyCode || "USD";
    return {
      success: true,
      currencyCode,
      catalog: gatewayCatalog().map((c) => ({ ...c, supportsStoreCurrency: supportsCurrency(c.provider, currencyCode) })),
      gateways: gateways.map(publicView),
      unpaidTimeoutMinutes: storeTimeoutMinutes(store?.settings),
      recent: await this.payments.recentSessions(tenant.workspaceId, storeId),
    };
  }

  @Post("payment-gateways")
  @RequirePermissions("settings:manage")
  async connect(@CurrentTenant() tenant: TenantContext, @Body() body: unknown) {
    const input = ConnectSchema.parse(body);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const adapter = GATEWAYS[input.provider];

    const existing = await this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) =>
        (await tx
          .select()
          .from(storePaymentGateways)
          .where(and(eq(storePaymentGateways.storeId, storeId), eq(storePaymentGateways.provider, input.provider)))
          .limit(1))[0],
      storeId,
    );
    // Blank fields keep the saved value, so merchants can rotate one key at a time.
    const previous = existing ? this.crypto.decryptJson<Creds>(existing.credentialsEncrypted) : {};
    const creds = this.mergeCreds(input.provider, previous, input.credentials);
    await this.checkCredentials(input.provider, creds, input.mode);

    const values = {
      mode: input.mode,
      displayName: input.displayName || adapter.label,
      credentialsEncrypted: this.crypto.encryptJson(creds),
      credentialHints: credentialHints(input.provider, creds),
      alertEmail: input.alertEmail || "",
      isActive: input.isActive,
      position: input.position,
      updatedAt: new Date(),
    };
    const [gateway] = await this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        if (!existing) await assertPlanRoom(tx, tenant.workspaceId, "maxGateways", { table: storePaymentGateways, label: "online payment gateways" });
        return existing
          ? tx.update(storePaymentGateways).set(values).where(eq(storePaymentGateways.id, existing.id)).returning()
          : tx
              .insert(storePaymentGateways)
              .values({ ...values, workspaceId: tenant.workspaceId, storeId, provider: input.provider })
              .returning();
      },
      storeId,
    );
    await this.audit.log({
      workspaceId: tenant.workspaceId,
      storeId,
      actorId: tenant.userId,
      actorRole: tenant.roleSlug,
      action: existing ? "payment_gateway.updated" : "payment_gateway.connected",
      entityType: "payment_gateway",
      entityId: gateway.id,
      newValue: { provider: gateway.provider, mode: gateway.mode, isActive: gateway.isActive },
    });
    return { success: true, gateway: publicView(gateway) };
  }

  /** How long a shopper has to finish an online payment before the order is cancelled and stock released. */
  @Post("payment-gateways/settings")
  @RequirePermissions("settings:manage")
  async saveSettings(@CurrentTenant() tenant: TenantContext, @Body() body: unknown) {
    const input = z.object({ unpaidTimeoutMinutes: z.number().int().min(15).max(7 * 24 * 60) }).parse(body);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    await this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [store] = await tx.select().from(stores).where(eq(stores.id, storeId)).for("update").limit(1);
        const settings = { ...((store?.settings || {}) as Record<string, any>) };
        settings.paymentSettings = { ...(settings.paymentSettings || {}), onlinePaymentTimeoutMinutes: input.unpaidTimeoutMinutes };
        await tx.update(stores).set({ settings, updatedAt: new Date() }).where(eq(stores.id, storeId));
      },
      storeId,
    );
    await this.audit.log({
      workspaceId: tenant.workspaceId,
      storeId,
      actorId: tenant.userId,
      actorRole: tenant.roleSlug,
      action: "payment_settings.updated",
      entityType: "store",
      entityId: storeId,
      newValue: { onlinePaymentTimeoutMinutes: input.unpaidTimeoutMinutes },
    });
    return { success: true, unpaidTimeoutMinutes: input.unpaidTimeoutMinutes };
  }

  @Patch("payment-gateways/:id")
  @RequirePermissions("settings:manage")
  async update(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() body: unknown) {
    assertUuid(id, "gateway id");
    const input = UpdateSchema.parse(body);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const existing = await this.findGateway(tenant, storeId, id);
    const patch: Partial<typeof storePaymentGateways.$inferInsert> = { updatedAt: new Date() };
    if (input.mode) patch.mode = input.mode;
    if (input.displayName !== undefined) patch.displayName = input.displayName;
    if (input.alertEmail !== undefined) patch.alertEmail = input.alertEmail || "";
    if (input.isActive !== undefined) patch.isActive = input.isActive;
    if (input.position !== undefined) patch.position = input.position;
    if (input.credentials || input.mode) {
      const creds = this.mergeCreds(existing.provider, this.crypto.decryptJson<Creds>(existing.credentialsEncrypted), input.credentials || {});
      await this.checkCredentials(existing.provider, creds, input.mode || existing.mode);
      patch.credentialsEncrypted = this.crypto.encryptJson(creds);
      patch.credentialHints = credentialHints(existing.provider, creds);
    }
    const [gateway] = await this.dbService.withTenant(
      tenant.workspaceId,
      (tx) => tx.update(storePaymentGateways).set(patch).where(eq(storePaymentGateways.id, id)).returning(),
      storeId,
    );
    await this.audit.log({
      workspaceId: tenant.workspaceId,
      storeId,
      actorId: tenant.userId,
      actorRole: tenant.roleSlug,
      action: "payment_gateway.updated",
      entityType: "payment_gateway",
      entityId: id,
      newValue: { mode: gateway.mode, isActive: gateway.isActive, credentialsChanged: Boolean(input.credentials) },
    });
    return { success: true, gateway: publicView(gateway) };
  }

  @Delete("payment-gateways/:id")
  @RequirePermissions("settings:manage")
  async remove(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "gateway id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const existing = await this.findGateway(tenant, storeId, id);
    await this.dbService.withTenant(
      tenant.workspaceId,
      (tx) => tx.delete(storePaymentGateways).where(eq(storePaymentGateways.id, id)),
      storeId,
    );
    await this.audit.log({
      workspaceId: tenant.workspaceId,
      storeId,
      actorId: tenant.userId,
      actorRole: tenant.roleSlug,
      action: "payment_gateway.disconnected",
      entityType: "payment_gateway",
      entityId: id,
      previousValue: { provider: existing.provider },
    });
    return { success: true };
  }

  // ================================================================ public (shopper)
  @Get("public/payments/:sessionId")
  @PublicRoute()
  async status(@Param("sessionId") sessionId: string) {
    assertUuid(sessionId, "payment id");
    const row = await this.payments.loadSessionPublic(sessionId);
    if (!row) throw new NotFoundException("Payment not found.");
    const { session, order, store } = row;
    const settings = (store.settings || {}) as Record<string, any>;
    return {
      success: true,
      payment: {
        id: session.id,
        status: session.status,
        provider: session.provider,
        providerLabel: GATEWAYS[session.provider]?.label || session.provider,
        testMode: session.mode === "test",
        amountMinor: session.amountMinor,
        purpose: session.purpose,
        codDueMinor: session.purpose === "cod_advance" ? (session.status === "paid" ? order.codDueMinor : Math.max(0, order.codDueMinor - session.amountMinor)) : 0,
        currencyCode: session.currencyCode,
        failureReason: session.failureReason,
        action: session.status === "pending" && session.action && "kind" in session.action ? session.action : null,
      },
      order: {
        id: order.id,
        totalMinor: order.totalMinor,
        orderNumber: order.orderNumber,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        trackingUrl: `/track/${encodeURIComponent(order.orderNumber)}`,
      },
      store: {
        name: store.name,
        slug: store.slug,
        logoUrl: store.logoUrl || null,
        brandName: String(settings.branding?.brandName || store.name),
        trackingPixels: publicPixels(settings),
        language: readLanguages(settings).default,
      },
    };
  }

  /** Gateways send the shopper (and, for some, a server callback) back here. */
  @Get("public/payments/:sessionId/return")
  @PublicRoute()
  async returnGet(@Param("sessionId") sessionId: string, @Query() query: Record<string, string>, @Res() reply: FastifyReply) {
    return this.finishReturn(sessionId, query || {}, reply);
  }

  @Post("public/payments/:sessionId/return")
  @PublicRoute()
  async returnPost(
    @Param("sessionId") sessionId: string,
    @Query() query: Record<string, string>,
    @Body() body: unknown,
    @Res() reply: FastifyReply,
  ) {
    const fields: Record<string, string> = {};
    for (const [k, v] of Object.entries({ ...(query || {}), ...((body && typeof body === "object" ? body : {}) as Record<string, unknown>) })) {
      if (v !== undefined && v !== null && typeof v !== "object") fields[k] = String(v);
    }
    return this.finishReturn(sessionId, fields, reply);
  }

  /** Start again (e.g. the shopper closed the gateway page or the card was declined). */
  @Post("public/payments/:sessionId/retry")
  @PublicRoute()
  async retry(@Param("sessionId") sessionId: string, @Req() req: FastifyRequest) {
    assertUuid(sessionId, "payment id");
    const ip = String(req.ip || "unknown");
    const limit = await this.redis.checkRateLimit("payment-retry", `${ip}:${sessionId}`, 8, 600).catch(() => null);
    if (limit && !limit.allowed) throw new BadRequestException("Too many attempts. Please wait a few minutes.");
    const row = await this.payments.loadSessionPublic(sessionId);
    if (!row) throw new NotFoundException("Payment not found.");
    if (row.order.paymentStatus === "paid" || row.order.paymentStatus === "partially_paid") return { success: true, alreadyPaid: true, payUrl: paymentPageUrl(sessionId) };
    const handoff = await this.payments.startForOrder({
      workspaceId: row.session.workspaceId,
      storeId: row.session.storeId,
      orderId: row.session.orderId,
      provider: row.session.provider,
    });
    return { success: !handoff.error, payment: handoff, error: handoff.error };
  }

  @Post("public/payments/webhook/:gatewayId")
  @PublicRoute()
  async webhook(@Param("gatewayId") gatewayId: string, @Req() req: FastifyRequest & { rawBody?: Buffer }) {
    assertUuid(gatewayId, "gateway id");
    const raw = req.rawBody ? req.rawBody.toString("utf8") : JSON.stringify(req.body || {});
    const headers: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(req.headers)) headers[k.toLowerCase()] = Array.isArray(v) ? v[0] : (v as string | undefined);
    return this.payments.handleWebhook(gatewayId, raw, headers);
  }

  // ================================================================ helpers
  private async finishReturn(sessionId: string, params: Record<string, string>, reply: FastifyReply) {
    assertUuid(sessionId, "payment id");
    const result = await this.payments.handleReturn(sessionId, params);
    // Server-to-server notifications (PayFast IPN) only need an acknowledgement.
    if (params.ipn) return reply.status(200).send({ received: true, status: result.status });
    if (result.status === "continue") {
      return reply.status(200).header("Cache-Control", "no-store").type("text/html; charset=utf-8").send(autoSubmitHtml(result.action, "Confirming your payment…"));
    }
    return reply.header("Cache-Control", "no-store").redirect(paymentPageUrl(sessionId), 303);
  }

  private async findGateway(tenant: TenantContext, storeId: string, id: string) {
    const [g] = await this.dbService.withTenant(
      tenant.workspaceId,
      (tx) =>
        tx
          .select()
          .from(storePaymentGateways)
          .where(and(eq(storePaymentGateways.id, id), eq(storePaymentGateways.storeId, storeId)))
          .limit(1),
      storeId,
    );
    if (!g) throw new NotFoundException("Payment method not found.");
    return g;
  }

  private mergeCreds(provider: PaymentProvider, previous: Creds, incoming: Record<string, string>): Creds {
    const out: Creds = {};
    for (const f of GATEWAYS[provider].fields) {
      const v = String(incoming[f.key] ?? "").trim();
      out[f.key] = v || String(previous[f.key] || "");
    }
    return out;
  }

  private async checkCredentials(provider: PaymentProvider, creds: Creds, mode: "test" | "live") {
    const adapter = GATEWAYS[provider];
    const missing = adapter.fields.filter((f) => f.required && !creds[f.key]).map((f) => f.label);
    if (missing.length) throw new BadRequestException(`Missing: ${missing.join(", ")}.`);
    if (provider === "stripe") {
      const key = creds.secretKey;
      if (!/^(sk|rk)_(test|live)_/.test(key)) throw new BadRequestException("Stripe secret key should start with sk_test_ or sk_live_.");
      if ((mode === "live") !== /_live_/.test(key)) {
        throw new BadRequestException(mode === "live" ? "Live mode needs a sk_live_ key." : "Test mode needs a sk_test_ key.");
      }
    }
    if (provider === "easypaisa" && Buffer.from(creds.hashKey || "", "utf8").length !== 16) {
      throw new BadRequestException("Easypaisa hash key must be exactly 16 characters.");
    }
    if (adapter.testConnection) {
      try {
        await adapter.testConnection(creds, mode, this.payments.fetchImpl);
      } catch (err) {
        throw new BadRequestException(`Could not connect: ${err instanceof Error ? err.message : "the gateway rejected these keys"}.`);
      }
    }
  }
}
