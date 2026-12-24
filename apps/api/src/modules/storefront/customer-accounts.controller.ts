/**
 * Phase 14 — storefront customer accounts + shipping zones.
 *
 * Customer accounts are per store: a shopper signs up on a store, gets an opaque
 * session token (sent back as `X-Customer-Token`), and can see their orders and
 * saved addresses. Orders placed while signed in are linked to their CRM customer.
 *
 * Public routes only use GET/POST (the public CORS policy allows nothing else).
 */
import { randomUUID } from "node:crypto";
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Optional,
  Req,
  UnauthorizedException,
} from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { and, asc, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { AuditService } from "../../common/audit.service";
import { CryptoService } from "../../common/crypto.service";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { RedisService } from "../../common/redis.service";
import { assertPlanRoom } from "../../common/plan-limits";
import { convertAmount, loadPricing, PricingQuery, toBaseAmount } from "../growth/pricing-context";
import { DatabaseService } from "../../db";
import { getEnv } from "../../config/env";
import {
  customerAccounts,
  customerAccountTokens,
  customerAccountSessions,
  customers,
  orderItems,
  orders,
  shippingZones,
  stores,
  workspaces,
} from "../../db/schema";
import type { CustomerAddress, ShippingRate } from "../../db/schema/storefront-accounts";
import { assertUuid, resolveActiveStoreId } from "../commerce/commerce-data";
import { CUSTOMER_TOKEN_HEADER, findCustomerSession, quoteStoreShipping } from "./customer-session";
import { getStorePublicSlug, resolvePublicStoreByKey } from "./storefront.controller";
import { EmailTemplatesService } from "../commerce/email-templates.service";

const SESSION_DAYS = 30;
const RESET_TTL_MIN = 60;
const VERIFY_TTL_HOURS = 72;

type StoreRow = typeof stores.$inferSelect;
type WorkspaceRow = typeof workspaces.$inferSelect;
type AccountRow = typeof customerAccounts.$inferSelect;

// --------------------------------------------------------------------------- schemas
const RegisterSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(160),
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
  fullName: z.string().trim().min(2, "Full name is required.").max(120),
  phone: z.string().trim().max(40).optional().default(""),
  marketingOptIn: z.boolean().optional().default(false),
});

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(160),
  password: z.string().min(1, "Password is required.").max(200),
});

const UpdateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  marketingOptIn: z.boolean().optional(),
});

const AddressSchema = z.object({
  id: z.string().trim().max(60).optional(),
  label: z.string().trim().max(40).optional().default(""),
  fullName: z.string().trim().max(120).optional().default(""),
  phone: z.string().trim().max(40).optional().default(""),
  line1: z.string().trim().min(4, "Address line is required.").max(260),
  line2: z.string().trim().max(160).optional().default(""),
  city: z.string().trim().min(2, "City is required.").max(80),
  postalCode: z.string().trim().max(24).optional().default(""),
  countryCode: z.string().trim().toUpperCase().max(2).optional().default(""),
  isDefault: z.boolean().optional().default(false),
});

const AddressesSchema = z.object({ addresses: z.array(AddressSchema).max(10) });

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(8, "New password must be at least 8 characters.").max(200),
});

const ForgotSchema = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(160) });
const TokenSchema = z.object({ token: z.string().trim().min(20).max(200) });
const ResetSchema = TokenSchema.extend({
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
});

const RateSchema = z.object({
  id: z.string().trim().max(60).optional(),
  name: z.string().trim().min(1, "Rate name is required.").max(80),
  type: z.enum(["flat", "weight", "subtotal"]).default("flat"),
  minValue: z.coerce.number().min(0).nullable().optional(),
  maxValue: z.coerce.number().min(0).nullable().optional(),
  priceMinor: z.coerce.number().int().min(0),
  freeAboveMinor: z.coerce.number().int().min(0).nullable().optional(),
  etaLabel: z.string().trim().max(60).optional().default(""),
  codAvailable: z.boolean().optional().default(true),
});

const ZoneSchema = z.object({
  name: z.string().trim().min(1, "Zone name is required.").max(80),
  countries: z.array(z.string().trim().toUpperCase().length(2)).max(250).optional().default([]),
  cities: z.array(z.string().trim().min(1).max(80)).max(500).optional().default([]),
  rates: z.array(RateSchema).min(1, "Add at least one shipping rate.").max(20),
  isActive: z.boolean().optional().default(true),
  position: z.coerce.number().int().min(0).max(10000).optional().default(100),
});

const QuoteSchema = z.object({
  city: z.string().trim().max(80).optional().default(""),
  countryCode: z.string().trim().max(2).optional().default(""),
  marketId: z.string().trim().max(40).optional().default(""),
  subtotalMinor: z.coerce.number().int().min(0).default(0),
  weightGrams: z.coerce.number().int().min(0).optional().default(0),
});

// --------------------------------------------------------------------------- helpers
function publicAccount(a: AccountRow) {
  return {
    id: a.id,
    email: a.email,
    fullName: a.fullName,
    phone: a.phone,
    marketingOptIn: a.marketingOptIn,
    emailVerified: Boolean(a.emailVerifiedAt),
    addresses: (a.addresses || []) as CustomerAddress[],
    createdAt: a.createdAt,
  };
}

function normalizeAddresses(list: z.infer<typeof AddressSchema>[]): CustomerAddress[] {
  const out: CustomerAddress[] = list.map((a) => ({ ...a, id: a.id || randomUUID() }));
  if (out.length && !out.some((a) => a.isDefault)) out[0].isDefault = true;
  let seenDefault = false;
  for (const a of out) {
    if (a.isDefault && !seenDefault) seenDefault = true;
    else a.isDefault = false;
  }
  return out;
}

/** Storefront base for account links: merchant's configured storefront URL → verified domain → hosted store. */
function accountLinkBase(store: StoreRow, workspace: WorkspaceRow): string {
  const settings = (store.settings || {}) as Record<string, any>;
  const configured = String(settings.seo?.storefrontUrl || settings.storefrontUrl || "").trim();
  if (/^https:\/\//i.test(configured) || (/^http:\/\/localhost/i.test(configured))) return configured.replace(/\/+$/, "");
  const verified = settings.branding?.domainVerified === true || settings.branding?.domainVerified === "true";
  if (store.domain && verified) return `https://${String(store.domain).replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  return `${getEnv().APP_BASE_URL.replace(/\/+$/, "")}/store/${encodeURIComponent(getStorePublicSlug(store, workspace))}`;
}

function readCustomerToken(req?: FastifyRequest): string {
  return String(req?.headers?.[CUSTOMER_TOKEN_HEADER] || "").trim();
}

/** Find (or create) the CRM customer row an account belongs to. */
async function linkCrmCustomer(
  tx: any,
  workspace: WorkspaceRow,
  store: StoreRow,
  input: { email: string; fullName: string; phone: string; marketingOptIn?: boolean },
): Promise<string> {
  const [existing] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.storeId, store.id), sql`lower(${customers.email}) = ${input.email}`))
    .limit(1);
  if (existing) return existing.id;
  const [created] = await tx
    .insert(customers)
    .values({
      workspaceId: workspace.id,
      storeId: store.id,
      fullName: input.fullName,
      email: input.email,
      phone: input.phone || null,
      countryCode: store.countryCode || "US",
      currencyCode: store.currencyCode || workspace.defaultCurrency,
      marketingOptIn: Boolean(input.marketingOptIn),
      tags: ["account"],
    })
    .returning({ id: customers.id });
  return created.id;
}

@Controller("api/v1")
export class CustomerAccountsController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly crypto: CryptoService,
    private readonly redis: RedisService,
    private readonly audit: AuditService,
    @Optional() private readonly emailTemplates?: EmailTemplatesService,
  ) {}

  /** Creates a single-use token (older unused ones of the same purpose stop working) and emails the link. */
  private async sendAccountEmail(store: StoreRow, workspace: WorkspaceRow, account: AccountRow, purpose: "password_reset" | "verify_email") {
    const { raw, hash } = this.crypto.generateToken(32);
    const ttlMs = purpose === "password_reset" ? RESET_TTL_MIN * 60 * 1000 : VERIFY_TTL_HOURS * 60 * 60 * 1000;
    await this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        await tx
          .update(customerAccountTokens)
          .set({ usedAt: new Date() })
          .where(
            and(
              eq(customerAccountTokens.accountId, account.id),
              eq(customerAccountTokens.purpose, purpose),
              sql`${customerAccountTokens.usedAt} IS NULL`,
            ),
          );
        await tx.insert(customerAccountTokens).values({
          workspaceId: workspace.id,
          storeId: store.id,
          accountId: account.id,
          purpose,
          tokenHash: hash,
          expiresAt: new Date(Date.now() + ttlMs),
        });
      },
      store.id,
    );
    if (!this.emailTemplates) return;
    const base = accountLinkBase(store, workspace);
    const storeVars = (await this.emailTemplates.storeVariables(workspace.id, store.id))?.vars || {};
    const link = `${base}/account/${purpose === "password_reset" ? "reset" : "verify"}?token=${encodeURIComponent(raw)}`;
    await this.emailTemplates.sendEvent({
      workspaceId: workspace.id,
      storeId: store.id,
      eventKey: purpose === "password_reset" ? "customer_password_reset" : "customer_verify_email",
      to: account.email,
      ignoreDisabled: purpose === "password_reset",
      variables: {
        ...storeVars,
        customer_name: account.fullName || "there",
        ...(purpose === "password_reset" ? { reset_url: link, expires_in: "1 hour" } : { verify_url: link }),
      },
    });
  }

  /** Finds a live token; marks it used in the same transaction. */
  private async consumeToken(tx: any, storeId: string, raw: string, purpose: "password_reset" | "verify_email") {
    const [row] = await tx
      .select()
      .from(customerAccountTokens)
      .where(
        and(
          eq(customerAccountTokens.tokenHash, this.crypto.sha256(raw)),
          eq(customerAccountTokens.storeId, storeId),
          eq(customerAccountTokens.purpose, purpose),
        ),
      )
      .for("update")
      .limit(1);
    if (!row || row.usedAt || new Date(row.expiresAt).getTime() < Date.now()) return null;
    await tx.update(customerAccountTokens).set({ usedAt: new Date() }).where(eq(customerAccountTokens.id, row.id));
    const [account] = await tx.select().from(customerAccounts).where(eq(customerAccounts.id, row.accountId)).limit(1);
    if (!account || account.status !== "active") return null;
    return account as AccountRow;
  }

  private async issueSession(tx: any, account: AccountRow, req: FastifyRequest) {
    const { raw, hash } = this.crypto.generateToken(32);
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    await tx.insert(customerAccountSessions).values({
      workspaceId: account.workspaceId,
      storeId: account.storeId,
      accountId: account.id,
      tokenHash: hash,
      userAgent: String(req.headers["user-agent"] || "").slice(0, 240),
      expiresAt,
    });
    return { token: raw, expiresAt };
  }

  private async requireAccount(storeKey: string, req: FastifyRequest) {
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const token = readCustomerToken(req);
    const account = await this.dbService.withTenant(
      workspace.id,
      (tx) => findCustomerSession(tx, this.crypto, store.id, token),
      store.id,
    );
    if (!account) throw new UnauthorizedException("Please sign in to your account.");
    return { store, workspace, account };
  }

  private async rateLimit(bucket: string, key: string, max: number, windowSeconds: number) {
    const res = await this.redis.checkRateLimit(bucket, key, max, windowSeconds);
    if (!res.allowed) {
      throw new HttpException(
        `Too many attempts. Try again in ${Math.ceil(res.retryAfterSeconds / 60)} minute(s).`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  // ------------------------------------------------------------------ public: accounts
  @Post("public/store/:storeKey/account/register")
  @PublicRoute()
  async register(@Param("storeKey") storeKey: string, @Body() body: unknown, @Req() req: FastifyRequest) {
    await this.rateLimit("customer:register", req.ip || "unknown", 10, 3600);
    const input = RegisterSchema.parse(body);
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const passwordHash = await this.crypto.hashPasswordAsync(input.password);

    const result = await this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const [taken] = await tx
          .select({ id: customerAccounts.id })
          .from(customerAccounts)
          .where(and(eq(customerAccounts.storeId, store.id), sql`lower(${customerAccounts.email}) = ${input.email}`))
          .limit(1);
        if (taken) throw new ConflictException("An account with this email already exists. Please sign in.");

        const customerId = await linkCrmCustomer(tx, workspace, store, input);
        const [account] = await tx
          .insert(customerAccounts)
          .values({
            workspaceId: workspace.id,
            storeId: store.id,
            customerId,
            email: input.email,
            passwordHash,
            fullName: input.fullName,
            phone: input.phone,
            marketingOptIn: input.marketingOptIn,
            lastLoginAt: new Date(),
          })
          .returning();
        const session = await this.issueSession(tx, account, req);
        return { success: true, ...session, account: publicAccount(account), _row: account };
      },
      store.id,
    );
    const { _row, ...response } = result;
    void this.sendAccountEmail(store, workspace, _row, "verify_email").catch(() => {});
    return response;
  }

  // ------------------------------------------------------------------ public: password reset & email verification
  /** Always answers the same way, so it can't be used to discover which emails have accounts. */
  @Post("public/store/:storeKey/account/forgot-password")
  @PublicRoute()
  async forgotPassword(@Param("storeKey") storeKey: string, @Body() body: unknown, @Req() req: FastifyRequest) {
    const input = ForgotSchema.parse(body);
    await this.rateLimit("customer:forgot:ip", req.ip || "unknown", 10, 3600);
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const limit = await this.redis.checkRateLimit("customer:forgot:email", `${store.id}:${input.email}`, 3, 3600);
    if (limit.allowed) {
      const account = await this.dbService.withTenant(
        workspace.id,
        async (tx) =>
          (await tx
            .select()
            .from(customerAccounts)
            .where(and(eq(customerAccounts.storeId, store.id), sql`lower(${customerAccounts.email}) = ${input.email}`))
            .limit(1))[0] as AccountRow | undefined,
        store.id,
      );
      if (account && account.status === "active") {
        await this.sendAccountEmail(store, workspace, account, "password_reset").catch(() => {});
      }
    }
    return { success: true, message: "If an account exists for this email, we've sent a reset link. It expires in 1 hour." };
  }

  @Post("public/store/:storeKey/account/reset-password")
  @PublicRoute()
  async resetPassword(@Param("storeKey") storeKey: string, @Body() body: unknown, @Req() req: FastifyRequest) {
    const input = ResetSchema.parse(body);
    await this.rateLimit("customer:reset:ip", req.ip || "unknown", 20, 3600);
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const passwordHash = await this.crypto.hashPasswordAsync(input.password);
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const account = await this.consumeToken(tx, store.id, input.token, "password_reset");
        if (!account) throw new BadRequestException("This reset link is invalid or has expired. Please request a new one.");
        const now = new Date();
        const [saved] = await tx
          .update(customerAccounts)
          .set({ passwordHash, emailVerifiedAt: account.emailVerifiedAt || now, lastLoginAt: now, updatedAt: now })
          .where(eq(customerAccounts.id, account.id))
          .returning();
        // Sign out everywhere (someone else may know the old password), then sign in here.
        await tx.delete(customerAccountSessions).where(eq(customerAccountSessions.accountId, account.id));
        const session = await this.issueSession(tx, saved, req);
        return { success: true, ...session, account: publicAccount(saved) };
      },
      store.id,
    );
  }

  @Post("public/store/:storeKey/account/verify-email")
  @PublicRoute()
  async verifyEmail(@Param("storeKey") storeKey: string, @Body() body: unknown, @Req() req: FastifyRequest) {
    const input = TokenSchema.parse(body);
    await this.rateLimit("customer:verify:ip", req.ip || "unknown", 30, 3600);
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const account = await this.consumeToken(tx, store.id, input.token, "verify_email");
        if (!account) throw new BadRequestException("This confirmation link is invalid or has expired.");
        const [saved] = await tx
          .update(customerAccounts)
          .set({ emailVerifiedAt: account.emailVerifiedAt || new Date(), updatedAt: new Date() })
          .where(eq(customerAccounts.id, account.id))
          .returning();
        return { success: true, account: publicAccount(saved) };
      },
      store.id,
    );
  }

  @Post("public/store/:storeKey/account/resend-verification")
  @PublicRoute()
  async resendVerification(@Param("storeKey") storeKey: string, @Req() req: FastifyRequest) {
    const { store, workspace, account } = await this.requireAccount(storeKey, req);
    if (account.emailVerifiedAt) return { success: true, alreadyVerified: true };
    await this.rateLimit("customer:verify:resend", account.id, 3, 3600);
    await this.sendAccountEmail(store, workspace, account, "verify_email");
    return { success: true };
  }

  @Post("public/store/:storeKey/account/login")
  @PublicRoute()
  async login(@Param("storeKey") storeKey: string, @Body() body: unknown, @Req() req: FastifyRequest) {
    const input = LoginSchema.parse(body);
    await this.rateLimit("customer:login:ip", req.ip || "unknown", 20, 900);
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    await this.rateLimit("customer:login:email", `${store.id}:${input.email}`, 10, 900);

    const account = await this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const [row] = await tx
          .select()
          .from(customerAccounts)
          .where(and(eq(customerAccounts.storeId, store.id), sql`lower(${customerAccounts.email}) = ${input.email}`))
          .limit(1);
        return row as AccountRow | undefined;
      },
      store.id,
    );
    // Same message for unknown email and wrong password (no account enumeration).
    const ok = account && account.status === "active" && (await this.crypto.verifyPasswordAsync(input.password, account.passwordHash));
    if (!account || !ok) throw new UnauthorizedException("Incorrect email or password.");

    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        await tx.update(customerAccounts).set({ lastLoginAt: new Date() }).where(eq(customerAccounts.id, account.id));
        const session = await this.issueSession(tx, account, req);
        return { success: true, ...session, account: publicAccount(account) };
      },
      store.id,
    );
  }

  @Post("public/store/:storeKey/account/logout")
  @PublicRoute()
  async logout(@Param("storeKey") storeKey: string, @Req() req: FastifyRequest) {
    const token = readCustomerToken(req);
    if (!token) return { success: true };
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    await this.dbService.withTenant(
      workspace.id,
      (tx) =>
        tx
          .delete(customerAccountSessions)
          .where(
            and(
              eq(customerAccountSessions.storeId, store.id),
              eq(customerAccountSessions.tokenHash, this.crypto.sha256(token)),
            ),
          ),
      store.id,
    );
    return { success: true };
  }

  @Get("public/store/:storeKey/account/me")
  @PublicRoute()
  async me(@Param("storeKey") storeKey: string, @Req() req: FastifyRequest) {
    const { account } = await this.requireAccount(storeKey, req);
    return { success: true, account: publicAccount(account) };
  }

  @Post("public/store/:storeKey/account/profile")
  @PublicRoute()
  async updateProfile(@Param("storeKey") storeKey: string, @Body() body: unknown, @Req() req: FastifyRequest) {
    const input = UpdateProfileSchema.parse(body);
    const { store, workspace, account } = await this.requireAccount(storeKey, req);
    const [saved] = await this.dbService.withTenant(
      workspace.id,
      (tx) =>
        tx
          .update(customerAccounts)
          .set({ ...input, updatedAt: new Date() })
          .where(eq(customerAccounts.id, account.id))
          .returning(),
      store.id,
    );
    return { success: true, account: publicAccount(saved) };
  }

  @Post("public/store/:storeKey/account/password")
  @PublicRoute()
  async changePassword(@Param("storeKey") storeKey: string, @Body() body: unknown, @Req() req: FastifyRequest) {
    const input = ChangePasswordSchema.parse(body);
    const { store, workspace, account } = await this.requireAccount(storeKey, req);
    if (!(await this.crypto.verifyPasswordAsync(input.currentPassword, account.passwordHash))) {
      throw new BadRequestException("Current password is incorrect.");
    }
    const passwordHash = await this.crypto.hashPasswordAsync(input.newPassword);
    const keepHash = this.crypto.sha256(readCustomerToken(req));
    await this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        await tx
          .update(customerAccounts)
          .set({ passwordHash, updatedAt: new Date() })
          .where(eq(customerAccounts.id, account.id));
        // Sign out every other device.
        await tx
          .delete(customerAccountSessions)
          .where(
            and(
              eq(customerAccountSessions.accountId, account.id),
              sql`${customerAccountSessions.tokenHash} <> ${keepHash}`,
            ),
          );
      },
      store.id,
    );
    return { success: true };
  }

  @Post("public/store/:storeKey/account/addresses")
  @PublicRoute()
  async saveAddresses(@Param("storeKey") storeKey: string, @Body() body: unknown, @Req() req: FastifyRequest) {
    const input = AddressesSchema.parse(body);
    const { store, workspace, account } = await this.requireAccount(storeKey, req);
    const addresses = normalizeAddresses(input.addresses);
    const [saved] = await this.dbService.withTenant(
      workspace.id,
      (tx) =>
        tx
          .update(customerAccounts)
          .set({ addresses, updatedAt: new Date() })
          .where(eq(customerAccounts.id, account.id))
          .returning(),
      store.id,
    );
    return { success: true, account: publicAccount(saved) };
  }

  @Get("public/store/:storeKey/account/orders")
  @PublicRoute()
  async myOrders(@Param("storeKey") storeKey: string, @Req() req: FastifyRequest) {
    const { store, workspace, account } = await this.requireAccount(storeKey, req);
    if (!account.customerId) return { success: true, orders: [] };
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const rows = await tx
          .select()
          .from(orders)
          .where(and(eq(orders.storeId, store.id), eq(orders.customerId, account.customerId!)))
          .orderBy(desc(orders.createdAt))
          .limit(100);
        const ids = rows.map((o) => o.id);
        const items = ids.length
          ? await tx
              .select({
                orderId: orderItems.orderId,
                title: orderItems.title,
                variantLabel: orderItems.variantLabel,
                quantity: orderItems.quantity,
                unitPriceMinor: orderItems.unitPriceMinor,
              })
              .from(orderItems)
              .where(inArray(orderItems.orderId, ids))
          : [];
        return {
          success: true,
          orders: rows.map((o) => ({
            id: o.id,
            orderNumber: o.orderNumber,
            createdAt: o.createdAt,
            status: o.orderStatus,
            paymentStatus: o.paymentStatus,
            paymentMethod: o.paymentMethod,
            currencyCode: o.currencyCode,
            subtotalMinor: Number(o.subtotalMinor),
            shippingMinor: Number(o.shippingMinor),
            discountMinor: Number(o.discountMinor),
            totalMinor: Number(o.totalMinor),
            shippingRateName: o.shippingRateName,
            trackingNumber: o.courierTrackingNumber || null,
            items: items.filter((i) => i.orderId === o.id).map(({ orderId, ...rest }) => ({
              ...rest,
              unitPriceMinor: Number(rest.unitPriceMinor),
            })),
          })),
        };
      },
      store.id,
    );
  }

  // ------------------------------------------------------------------ public: shipping quote
  @Post("public/store/:storeKey/shipping-rates")
  @PublicRoute()
  async publicShippingRates(@Param("storeKey") storeKey: string, @Body() body: unknown) {
    const input = QuoteSchema.parse(body);
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    // Amounts come and go in the currency the shopper sees; zones are kept in the store's own.
    const { quote, pricing } = await this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const pricing = await loadPricing(tx, { store, workspace, query: PricingQuery.parse(input), shipping: true });
        const quote = await quoteStoreShipping(tx, store.id, {
          countryCode: input.countryCode || store.countryCode || "",
          city: input.city,
          subtotalMinor: toBaseAmount(pricing, input.subtotalMinor),
          weightGrams: input.weightGrams,
        });
        return { quote, pricing };
      },
      store.id,
    );
    return {
      success: true,
      currencyCode: pricing.currency,
      source: quote.configured ? "zones" : "flat",
      deliverable: !quote.configured || quote.options.length > 0,
      zone: quote.configured ? quote.zone : null,
      options: quote.configured ? quote.options.map((o) => ({ ...o, priceMinor: convertAmount(pricing, o.priceMinor) })) : [],
    };
  }

  // ------------------------------------------------------------------ admin: shipping zones
  @Get("shipping-zones")
  @RequirePermissions("settings:read")
  async listZones(@CurrentTenant() tenant: TenantContext) {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const zones = await tx
          .select()
          .from(shippingZones)
          .where(eq(shippingZones.storeId, storeId))
          .orderBy(asc(shippingZones.position), asc(shippingZones.createdAt));
        const [store] = await tx.select().from(stores).where(eq(stores.id, storeId)).limit(1);
        return {
          success: true,
          currencyCode: store?.currencyCode || "USD",
          countryCode: store?.countryCode || "",
          zones,
        };
      },
      storeId,
    );
  }

  @Post("shipping-zones")
  @RequirePermissions("settings:manage")
  async createZone(@CurrentTenant() tenant: TenantContext, @Body() body: unknown) {
    const input = ZoneSchema.parse(body);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const rates: ShippingRate[] = input.rates.map((r) => ({ ...r, id: r.id || randomUUID() }));
    const [zone] = await this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        await assertPlanRoom(tx, tenant.workspaceId, "maxShippingZones", { table: shippingZones, label: "shipping zones" });
        return tx
          .insert(shippingZones)
          .values({ ...input, rates, workspaceId: tenant.workspaceId, storeId })
          .returning();
      },
      storeId,
    );
    await this.audit.log({
      workspaceId: tenant.workspaceId,
      storeId,
      actorId: tenant.userId,
      actorRole: tenant.roleSlug,
      action: "shipping_zone.created",
      entityType: "shipping_zone",
      entityId: zone.id,
      newValue: { name: zone.name },
    });
    return { success: true, zone };
  }

  @Patch("shipping-zones/:id")
  @RequirePermissions("settings:manage")
  async updateZone(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() body: unknown) {
    assertUuid(id, "shipping zone id");
    const input = ZoneSchema.partial().parse(body);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const patch: Record<string, unknown> = { ...input, updatedAt: new Date() };
    if (input.rates) patch.rates = input.rates.map((r) => ({ ...r, id: r.id || randomUUID() }));
    const [zone] = await this.dbService.withTenant(
      tenant.workspaceId,
      (tx) =>
        tx
          .update(shippingZones)
          .set(patch)
          .where(and(eq(shippingZones.id, id), eq(shippingZones.storeId, storeId)))
          .returning(),
      storeId,
    );
    if (!zone) throw new NotFoundException("Shipping zone not found.");
    return { success: true, zone };
  }

  @Delete("shipping-zones/:id")
  @RequirePermissions("settings:manage")
  async deleteZone(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "shipping zone id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const deleted = await this.dbService.withTenant(
      tenant.workspaceId,
      (tx) =>
        tx
          .delete(shippingZones)
          .where(and(eq(shippingZones.id, id), eq(shippingZones.storeId, storeId)))
          .returning({ id: shippingZones.id }),
      storeId,
    );
    if (!deleted.length) throw new NotFoundException("Shipping zone not found.");
    return { success: true };
  }

  /** Admin preview: which option would a customer in this city get? */
  @Post("shipping-zones/preview")
  @RequirePermissions("settings:read")
  async previewZones(@CurrentTenant() tenant: TenantContext, @Body() body: unknown) {
    const input = QuoteSchema.parse(body);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const quote = await this.dbService.withTenant(
      tenant.workspaceId,
      (tx) => quoteStoreShipping(tx, storeId, input),
      storeId,
    );
    return { success: true, quote };
  }
}
