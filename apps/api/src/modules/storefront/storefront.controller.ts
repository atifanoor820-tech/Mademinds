import { randomBytes } from "node:crypto";
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Optional,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { and, asc, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { fromMinorUnits } from "@commerce-os/shared";
import { getEnv } from "../../config/env";
import { AuditService } from "../../common/audit.service";
import { CryptoService } from "../../common/crypto.service";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { RedisService } from "../../common/redis.service";
import { assertStoreAllowed } from "../../common/tenant-scope";
import { assertPlanRoom, loadEntitlements } from "../../common/plan-limits";
import { DatabaseService } from "../../db";
import { MessagingService } from "../messaging/messaging.service";
import { CodRiskShieldService } from "../orders/cod-risk-shield.service";
import {
  commitGiftCardRedemptions,
  computeCartAutomaticDiscounts,
  countDiscountUse,
  localizeCoupon,
  EMPTY_AUTOMATIC_RESULT,
  lockAndAllocateGiftCards,
} from "../commerce/checkout-extensions";
import { productMatchesSmartCollection, SmartRule } from "../commerce/commerce-engine";
import { EmailTemplatesService } from "../commerce/email-templates.service";
import { closeAbandonedCarts } from "../growth/cart-recovery";
import { codAdvanceMinor as computeCodAdvance, readCodAdvance } from "../growth/cod-advance";
import { recordExperimentOrder, VISITOR_ID_RX } from "../growth/experiments";
import { readLanguages } from "../growth/growth-settings";
import { basePricing, convertAmount, convertPrice, customerTokenOf, listPrice, loadPricing, priceLines, PricingContext, PricingQuery, type PricingQueryInput, readMarkets, toBaseAmount } from "../growth/pricing-context";
import { loadTranslator } from "../growth/translations";
import { publicPixels, readTrackingContext, TrackingContextSchema, TrackingService, type TrackingContext } from "../growth/tracking.service";
import { recordVisit } from "../growth/store-funnel";
import { alertPhoneAccount } from "../marketing/marketing-shared";
import { loadZones, quoteStoreShipping } from "./customer-session";
import { deliveryHints, pickShippingOption } from "./shipping-engine";
import { ONLINE_METHODS, PaymentHandoff, PaymentsService } from "../payments/payments.service";
import { GATEWAYS, PROVIDERS, supportsCurrency } from "../payments/gateway-adapters";
import { publicStoreCard, publicStoreDesign, publicStoreMenu, publicStorePages, publicThemeContent } from "../store-design/store-content";
import { publicStoreCode } from "../store-design/store-code";
import { storePaymentGateways } from "../../db/schema/payments";
import {
  automaticDiscounts,
  categories,
  checkoutLinks,
  codVerifications,
  collectionProducts,
  collections,
  customers,
  discountCoupons,
  draftOrders,
  inventoryLevels,
  inventoryLocations,
  inventoryMovements,
  metafieldDefinitions,
  metafields,
  notifications,
  orderItems,
  orders,
  productReviews,
  products,
  productVariants,
  shipmentEvents,
  storePages,
  stores,
  workspaces,
} from "../../db/schema";

const UUID_RX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const STOREFRONT_KEY_PREFIX = "cos_sfk_";

export function generateStorefrontAccessKey(): string {
  return `${STOREFRONT_KEY_PREFIX}${randomBytes(18).toString("base64url")}`;
}

export function extractStorefrontKeyFromRequest(
  req?: FastifyRequest,
  queryKey = "",
): string {
  const headerKey = String(req?.headers?.["x-storefront-key"] || "").trim();
  if (headerKey) return headerKey;

  const authHeader = String(req?.headers?.authorization || "").trim();
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }

  const qKey = String(queryKey || "").trim();
  if (qKey) return qKey;

  throw new BadRequestException(
    "Missing Storefront Key. Pass X-Storefront-Key header (cos_sfk_...) or ?key= query parameter.",
  );
}

const CreateCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Coupon code must be at least 2 characters.")
    .max(40)
    .transform((v) => v.toUpperCase().replace(/[^A-Z0-9_-]/g, "")),
  title: z.string().trim().max(120).optional().default(""),
  discountType: z.enum(["percentage", "fixed"]).default("percentage"),
  discountValue: z.coerce.number().int().min(1, "Discount value must be greater than zero."),
  minOrderMinor: z.coerce.number().int().min(0).optional().default(0),
  maxDiscountMinor: z.coerce.number().int().min(1).nullable().optional(),
  usageLimit: z.coerce.number().int().min(1).nullable().optional(),
  isActive: z.boolean().optional().default(true),
  expiresAt: z.string().datetime().nullable().optional(),
});

const UpdateCouponSchema = z.object({
  title: z.string().trim().max(120).optional(),
  isActive: z.boolean().optional(),
  usageLimit: z.coerce.number().int().min(1).nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

const CreateCheckoutLinkSchema = z.object({
  title: z.string().trim().min(2).max(120).default("Express Order Link"),
  items: z
    .array(
      z.object({
        productId: z.string().uuid().optional(),
        variantId: z.string().uuid().optional(),
        title: z.string().trim().min(1).max(160),
        sku: z.string().trim().max(80).optional().default(""),
        variantLabel: z.string().trim().max(80).optional().default(""),
        quantity: z.coerce.number().int().min(1).max(500).default(1),
        unitPriceMinor: z.coerce.number().int().min(0),
        imageUrl: z.string().trim().max(500).nullable().optional(),
      }),
    )
    .min(1, "At least one item is required for a checkout link.")
    .max(50),
  couponCode: z.string().trim().max(40).nullable().optional(),
  shippingMinor: z.coerce.number().int().min(0).optional().default(0),
  paymentMethods: z
    .array(z.enum(["cod", "bank_transfer", "card"]))
    .min(1)
    .optional()
    .default(["cod", "bank_transfer", "card"]),
  customerName: z.string().trim().max(120).optional().default(""),
  customerPhone: z.string().trim().max(40).optional().default(""),
  customerEmail: z.string().trim().max(160).optional().default(""),
  customerCity: z.string().trim().max(80).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
  maxUses: z.coerce.number().int().min(1).max(1000).optional().default(1),
  expiresInDays: z.coerce.number().int().min(1).max(365).optional(),
});

const ValidateCouponSchema = z.object({
  code: z.string().trim().min(1).max(40),
  subtotalMinor: z.coerce.number().int().min(0),
});

const PublicCheckoutSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid().optional(),
        variantId: z.string().uuid().optional(),
        sku: z.string().trim().max(120).optional(),
        slug: z.string().trim().max(160).optional(),
        size: z.string().trim().max(60).optional(),
        color: z.string().trim().max(60).optional(),
        quantity: z.coerce.number().int().min(1).max(200),
      }),
    )
    .min(1, "Cart cannot be empty.")
    .max(50),
  customerName: z.string().trim().min(2, "Full name is required.").max(120),
  customerPhone: z.string().trim().min(6, "Valid phone number is required.").max(40),
  customerEmail: z
    .preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
      z.string().trim().email("Invalid email address.").max(160).optional(),
    ),
  addressLine1: z.string().trim().min(4, "Delivery address is required.").max(260),
  addressLine2: z.string().trim().max(160).optional().default(""),
  city: z.string().trim().min(2, "City is required.").max(80),
  postalCode: z.string().trim().max(24).optional().default(""),
  /** ISO country of the delivery address (defaults to the store's country). */
  countryCode: z.string().trim().max(2).optional(),
  /** Shipping rate picked from /shipping-rates (defaults to the cheapest). */
  shippingRateId: z.string().trim().max(60).optional(),
  paymentMethod: z.enum(["cod", "bank_transfer", "card", "online"]).default("cod"),
  /** Gateway for card/online payments (stripe, safepay, jazzcash, easypaisa, payfast). Defaults to the first connected one. */
  paymentProvider: z.enum(PROVIDERS as [string, ...string[]]).optional(),
  paymentReference: z.string().trim().max(120).optional(),
  couponCode: z.string().trim().max(40).optional(),
  giftCardCodes: z.array(z.string().trim().min(4).max(40)).max(5).optional(),
  notes: z.string().trim().max(400).optional().default(""),
  idempotencyKey: z.string().trim().max(120).optional(),
  sourceChannel: z.string().trim().max(60).optional(),
  landingPageUrl: z.string().trim().max(500).optional(),
  utm: z
    .object({
      source: z.string().trim().max(100).optional(),
      medium: z.string().trim().max(100).optional(),
      campaign: z.string().trim().max(160).optional(),
      content: z.string().trim().max(160).optional(),
      term: z.string().trim().max(120).optional(),
      fbclid: z.string().trim().max(260).optional(),
    })
    .optional(),
  marketId: PricingQuery.shape.marketId,
  /** Anonymous ids made by the shopper's browser: for offer tests and for closing the abandoned cart. */
  visitorId: z.string().trim().max(64).optional(),
  cartToken: z.string().trim().max(64).optional(),
  tracking: TrackingContextSchema.optional(),
});

const CompleteCheckoutLinkSchema = z.object({
  customerName: z.string().trim().min(2, "Full name is required.").max(120),
  customerPhone: z.string().trim().min(6, "Valid phone number is required.").max(40),
  customerEmail: z
    .preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
      z.string().trim().email("Invalid email address.").max(160).optional(),
    ),
  addressLine1: z.string().trim().min(4, "Delivery address is required.").max(260),
  addressLine2: z.string().trim().max(160).optional().default(""),
  city: z.string().trim().min(2, "City is required.").max(80),
  postalCode: z.string().trim().max(24).optional().default(""),
  paymentMethod: z.enum(["cod", "bank_transfer", "card", "online"]).default("cod"),
  /** Gateway for card/online payments (stripe, safepay, jazzcash, easypaisa, payfast). Defaults to the first connected one. */
  paymentProvider: z.enum(PROVIDERS as [string, ...string[]]).optional(),
  paymentReference: z.string().trim().max(120).optional(),
  couponCode: z.string().trim().max(40).optional(),
  giftCardCodes: z.array(z.string().trim().min(4).max(40)).max(5).optional(),
  notes: z.string().trim().max(400).optional().default(""),
});

export interface CouponCandidate {
  code: string;
  title?: string;
  discountType: string;
  discountValue: number;
  minOrderMinor: number;
  maxDiscountMinor?: number | null;
  usageLimit?: number | null;
  usedCount: number;
  isActive: boolean;
  startsAt?: Date | null;
  expiresAt?: Date | null;
}

export function calculateCouponDiscount(
  coupon: CouponCandidate,
  subtotalMinor: number,
  now = new Date(),
): { valid: true; discountMinor: number; label: string } | { valid: false; reason: string } {
  if (!coupon.isActive) return { valid: false, reason: "This coupon is no longer active." };
  if (coupon.startsAt && coupon.startsAt.getTime() > now.getTime()) {
    return { valid: false, reason: "This coupon is not active yet." };
  }
  if (coupon.expiresAt && coupon.expiresAt.getTime() < now.getTime()) {
    return { valid: false, reason: "This coupon has expired." };
  }
  if (coupon.usageLimit !== null && coupon.usageLimit !== undefined && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, reason: "This coupon has reached its redemption limit." };
  }
  const safeSubtotal = Math.max(0, Math.floor(Number(subtotalMinor || 0)));
  if (safeSubtotal < Number(coupon.minOrderMinor || 0)) {
    return { valid: false, reason: "Order subtotal does not meet the minimum amount for this coupon." };
  }

  let discountMinor = 0;
  let label = coupon.code;
  if (coupon.discountType === "percentage") {
    const pct = Math.min(100, Math.max(0, Number(coupon.discountValue || 0)));
    discountMinor = Math.round((safeSubtotal * pct) / 100);
    if (coupon.maxDiscountMinor && discountMinor > coupon.maxDiscountMinor) {
      discountMinor = coupon.maxDiscountMinor;
    }
    label = `${coupon.code} (${pct}% off)`;
  } else {
    discountMinor = Math.min(safeSubtotal, Math.max(0, Number(coupon.discountValue || 0)));
    label = `${coupon.code} (Fixed discount)`;
  }
  discountMinor = Math.min(safeSubtotal, Math.max(0, discountMinor));
  return { valid: true, discountMinor, label };
}

function normalizeStoreKey(raw: string): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
}

const AMBIGUOUS_STORE_KEYS = new Set(["", "primary-store", "default", "store"]);

export function isAmbiguousPublicStoreKey(rawKey: string): boolean {
  return AMBIGUOUS_STORE_KEYS.has(normalizeStoreKey(rawKey));
}

export function getStorePublicSlug(store: { slug: string }, workspace: { slug: string }): string {
  return store.slug === "primary-store" ? workspace.slug : store.slug;
}

/** The dashboard saves "Uncategorized" for a product without a category; shoppers never see that as a category. */
function realCategory(value: unknown): string {
  const name = String(value || "").trim();
  return name.toLowerCase() === "uncategorized" ? "" : name;
}

function maskCustomerFirstName(fullName?: string | null): string {
  const first = String(fullName || "Customer").trim().split(/\s+/)[0] || "Customer";
  return first.length <= 2 ? first : `${first.slice(0, 2)}${"•".repeat(Math.min(6, first.length - 2))}`;
}

export async function resolvePublicStoreByKey(dbService: DatabaseService, rawKey: string) {
  const exactTrimmed = String(rawKey || "").trim();

  // 1. Direct Publishable Storefront Key (cos_sfk_...) — case-sensitive base64url token
  if (exactTrimmed.startsWith(STOREFRONT_KEY_PREFIX)) {
    if (exactTrimmed.length < STOREFRONT_KEY_PREFIX.length + 12) {
      throw new NotFoundException("Invalid Storefront Access Key.");
    }
    return dbService.withPlatformScope(async (tx) => {
      const [byToken] = await tx
        .select({ store: stores, workspace: workspaces })
        .from(stores)
        .innerJoin(workspaces, eq(stores.workspaceId, workspaces.id))
        .where(
          and(
            eq(stores.status, "active"),
            eq(workspaces.status, "active"),
            sql`(${stores.settings}->>'storefrontAccessKey') = ${exactTrimmed}`,
          ),
        )
        .limit(1);

      if (!byToken) {
        throw new NotFoundException("Storefront Access Key is invalid, rotated, or belongs to a paused store.");
      }

      return {
        ...byToken,
        publicSlug: getStorePublicSlug(byToken.store, byToken.workspace),
      };
    });
  }

  const cleanKey = normalizeStoreKey(rawKey);
  if (!cleanKey || isAmbiguousPublicStoreKey(cleanKey)) {
    throw new NotFoundException(
      "Storefront key is missing or ambiguous. Use your Storefront Access Key (cos_sfk_...), unique Store Key, or Store UUID.",
    );
  }

  return dbService.withPlatformScope(async (tx) => {
    if (UUID_RX.test(cleanKey)) {
      const [byId] = await tx
        .select({ store: stores, workspace: workspaces })
        .from(stores)
        .innerJoin(workspaces, eq(stores.workspaceId, workspaces.id))
        .where(
          and(
            eq(stores.id, cleanKey),
            eq(stores.status, "active"),
            eq(workspaces.status, "active"),
          ),
        )
        .limit(1);
      if (byId) return { ...byId, publicSlug: getStorePublicSlug(byId.store, byId.workspace) };
    }

    // Match custom domain, non-generic store slug, or workspace slug (for legacy primary stores)
    const [byDomainOrSlug] = await tx
      .select({ store: stores, workspace: workspaces })
      .from(stores)
      .innerJoin(workspaces, eq(stores.workspaceId, workspaces.id))
      .where(
        and(
          eq(stores.status, "active"),
          eq(workspaces.status, "active"),
          or(
            // Custom domains only resolve once DNS is verified (stops one store claiming another's domain).
            and(
              sql`lower(${stores.domain}) IN (${cleanKey}, ${cleanKey.startsWith("www.") ? cleanKey.slice(4) : `www.${cleanKey}`})`,
              sql`(${stores.settings}->'branding'->>'domainVerified') = 'true'`,
            ),
            and(
              sql`lower(${stores.slug}) = ${cleanKey}`,
              sql`lower(${stores.slug}) <> 'primary-store'`,
            ),
            sql`lower(${workspaces.slug}) = ${cleanKey}`,
          ),
        ),
      )
      .orderBy(asc(stores.createdAt))
      .limit(1);

    if (!byDomainOrSlug) {
      throw new NotFoundException(`Storefront "${rawKey}" was not found or is currently paused.`);
    }

    return {
      ...byDomainOrSlug,
      publicSlug: getStorePublicSlug(byDomainOrSlug.store, byDomainOrSlug.workspace),
    };
  });
}

/** Who is looking: their language, market and, when signed in, their account. */
type Visitor = { pricing?: PricingQueryInput; lang?: string; customerToken?: string };
function readVisitor(req?: FastifyRequest): Visitor {
  const query = (req?.query || {}) as Record<string, string>;
  const pricing = PricingQuery.safeParse({ marketId: query.market, countryCode: query.country });
  return { pricing: pricing.success ? pricing.data : {}, lang: query.lang, customerToken: customerTokenOf(req?.headers) || undefined };
}

const HEX_COLOR_RX = /^#[0-9a-fA-F]{6}$/;

/** Theme picked in Online store → Themes; only well-formed hex colours reach the storefront. */
function publicStoreTheme(raw: unknown): { id: string; colors: Record<string, string> } | null {
  if (!raw || typeof raw !== "object") return null;
  const t = raw as Record<string, any>;
  const id = String(t.id || "").replace(/[^a-z0-9_-]/gi, "").slice(0, 40);
  if (!id) return null;
  const colors: Record<string, string> = {};
  for (const key of ["background", "text", "accent"]) {
    const value = String(t.colors?.[key] || "");
    if (HEX_COLOR_RX.test(value)) colors[key] = value.toLowerCase();
  }
  return { id, colors };
}

const INTERNAL_PRODUCT_ATTRIBUTE_KEYS = new Set([
  "cost_breakdown",
  "costTotal",
  "costTotalPkr",
  "costMinor",
]);

export function resolveMediaUrl(rawUrl?: string | null): string {
  const val = String(rawUrl || "").trim();
  if (!val) return "";
  if (/^(https?:\/\/|data:)/i.test(val)) return val;
  if (val === "/brand-mark.svg") return val;
  const base = getEnv().APP_BASE_URL.replace(/\/+$/, "");
  return `${base}${val.startsWith("/") ? "" : "/"}${val}`;
}

function sanitizePublicProductAttributes(rawAttrs: unknown): Record<string, unknown> {
  if (!rawAttrs || typeof rawAttrs !== "object") return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawAttrs as Record<string, unknown>)) {
    if (INTERNAL_PRODUCT_ATTRIBUTE_KEYS.has(k)) continue;
    out[k] = v;
  }
  return out;
}

@Controller("api/v1")
export class StorefrontController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly audit: AuditService,
    private readonly redis: RedisService,
    private readonly messagingService: MessagingService,
    @Optional() private readonly codShield?: CodRiskShieldService,
    @Optional() private readonly emailTemplates?: EmailTemplatesService,
    @Optional() private readonly crypto?: CryptoService,
    @Optional() private readonly payments?: PaymentsService,
    @Optional() private readonly tracking?: TrackingService,
  ) {}

  /** "card" on a checkout link means "pay online": only offered once the store has a gateway for its currency. */
  private async linkPaymentMethods(tx: any, store: typeof stores.$inferSelect, methods: string[]) {
    if (!methods.includes("card")) return methods;
    const gateways = await tx
      .select({ provider: storePaymentGateways.provider })
      .from(storePaymentGateways)
      .where(and(eq(storePaymentGateways.storeId, store.id), eq(storePaymentGateways.isActive, true)));
    const ok = gateways.some((g: { provider: string }) => GATEWAYS[g.provider as keyof typeof GATEWAYS] && supportsCurrency(g.provider as any, store.currencyCode || ""));
    const out = ok ? methods : methods.filter((m) => m !== "card");
    return out.length ? out : ["cod"];
  }

  private async resolveActiveStoreId(tenant: TenantContext): Promise<string> {
    if (tenant.storeId) {
      assertStoreAllowed(tenant, tenant.storeId);
      return tenant.storeId;
    }
    return this.dbService.withTenant(tenant.workspaceId, async (tx) => {
      const wsStores = await tx
        .select({ id: stores.id })
        .from(stores)
        .where(and(eq(stores.workspaceId, tenant.workspaceId), eq(stores.status, "active")))
        .orderBy(asc(stores.createdAt));
      const allowed = tenant.allowedStoreIds
        ? wsStores.find((s) => tenant.allowedStoreIds!.includes(s.id))
        : wsStores[0];
      if (!allowed) throw new BadRequestException("Please select an active store first.");
      return allowed.id;
    });
  }

  private async resolvePublicStore(rawKey: string) {
    return resolvePublicStoreByKey(this.dbService, rawKey);
  }

  private resolveStoreShippingMinor(store: typeof stores.$inferSelect, subtotalMinor: number): number {
    const settings = (store.settings || {}) as Record<string, any>;
    const delivery = settings.deliverySettings || settings.delivery || {};
    const freeThresholdMajor = Number(delivery.freeDeliveryThreshold ?? delivery.freeShippingThreshold ?? 0);
    const flatFeeMajor = Number(
      delivery.standardDeliveryFee ?? delivery.standardShippingFee ?? delivery.defaultDeliveryFee ?? 0,
    );
    if (freeThresholdMajor > 0 && subtotalMinor >= Math.round(freeThresholdMajor * 100)) {
      return 0;
    }
    return flatFeeMajor > 0 ? Math.round(flatFeeMajor * 100) : 0;
  }

  /** Shared order-creation path (storefront, checkout links, draft orders). */
  async createPublicOrderAtomic(params: {
    workspace: typeof workspaces.$inferSelect;
    store: typeof stores.$inferSelect;
    publicSlug: string;
    resolvedItems: Array<{
      productId: string | null;
      variantId: string | null;
      title: string;
      sku: string;
      variantLabel: string;
      quantity: number;
      unitPriceMinor: number;
      unitCostMinor: number;
    }>;
    shippingMinor: number;
    /** Name of the picked shipping rate (shipping zones). */
    shippingRateName?: string;
    /** CRM customer of the signed-in storefront account, if any. */
    accountCustomerId?: string | null;
    couponCode?: string | null;
    giftCardCodes?: string[];
    /** Merchant-entered discount (draft orders); applied on top of coupons. */
    manualDiscountMinor?: number;
    skipAutomaticDiscounts?: boolean;
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    postalCode?: string;
    paymentMethod: "cod" | "bank_transfer" | "card" | "online";
    /** Gateway for card/online payments. */
    paymentProvider?: string | null;
    /** Merchant-created orders: "card" means the merchant already collected it. */
    trustedPayment?: boolean;
    paymentReference?: string;
    notes?: string;
    idempotencyKey?: string;
    sourceTag: string;
    utm?: Record<string, string | undefined>;
    /** Prices above are already in pricing.currency. Defaults to the store's own currency. */
    pricing?: PricingContext;
    countryCode?: string;
    visitorId?: string | null;
    cartToken?: string | null;
    /** Storefront orders follow the store's COD advance rules; merchant-made links and invoices do not. */
    applyCodAdvance?: boolean;
    tracking?: TrackingContext | null;
    onOrderCreatedInTx?: (tx: any, orderId: string) => Promise<void>;
  }) {
    const { workspace, store } = params;
    const pricing = params.pricing || basePricing(store.currencyCode || workspace.defaultCurrency);
    const currencyCode = pricing.currency;
    const countryCode = params.countryCode || store.countryCode || "US";
    // Card / online orders must go through a real gateway the store has connected.
    const wantsOnline = ONLINE_METHODS.has(params.paymentMethod) && !params.trustedPayment;
    if (wantsOnline) {
      if (!this.payments) throw new BadRequestException("Online payment is not available right now.");
      await this.payments.assertCanChargeOnline(
        workspace.id,
        store.id,
        currencyCode,
        params.paymentProvider || null,
      );
    }

    // A COD advance needs a way to pay it: a connected gateway, or else the store's bank details.
    const paymentSettings = ((store.settings || {}) as Record<string, any>).paymentSettings || {};
    const advanceRules = params.applyCodAdvance && params.paymentMethod === "cod" ? readCodAdvance(store.settings) : null;
    let advanceBy: "online" | "bank_transfer" | null = null;
    if (advanceRules?.enabled) {
      const gateways = this.payments ? await this.payments.activeGateways(workspace.id, store.id, currencyCode) : [];
      advanceBy = gateways.length ? "online" : paymentSettings.manualTransferEnabled ? "bank_transfer" : null;
    }

    const result = await this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        // Idempotency replay guard
        if (params.idempotencyKey) {
          const [existing] = await tx
            .select()
            .from(orders)
            .where(
              and(
                eq(orders.storeId, store.id),
                eq(orders.idempotencyKey, params.idempotencyKey),
              ),
            )
            .limit(1);
          if (existing) {
            return {
              order: existing,
              replayed: true,
            };
          }
        }

        // Resolve default warehouse for stock reservation
        let [defaultLoc] = await tx
          .select()
          .from(inventoryLocations)
          .where(and(eq(inventoryLocations.storeId, store.id), eq(inventoryLocations.isDefault, true)))
          .limit(1);
        if (!defaultLoc) {
          [defaultLoc] = await tx
            .select()
            .from(inventoryLocations)
            .where(eq(inventoryLocations.storeId, store.id))
            .limit(1);
        }
        if (!defaultLoc) {
          [defaultLoc] = await tx
            .insert(inventoryLocations)
            .values({
              workspaceId: workspace.id,
              storeId: store.id,
              name: "Primary Warehouse",
              code: "MAIN",
              isDefault: true,
            })
            .returning();
        }

        // Lock variant inventory rows in deterministic order (prevents deadlocks!)
        const itemsWithVariants = params.resolvedItems
          .filter((it) => Boolean(it.variantId))
          .sort((a, b) => String(a.variantId).localeCompare(String(b.variantId)));

        const lockedLevels = new Map<
          string,
          { id: string; onHand: number; reserved: number }
        >();

        for (const it of itemsWithVariants) {
          const locked = await tx.execute(
            sql`SELECT id, on_hand, reserved FROM inventory_levels WHERE variant_id = ${it.variantId} AND location_id = ${defaultLoc.id} FOR UPDATE`,
          );
          const lv = locked[0] as { id: string; on_hand: number; reserved: number } | undefined;
          if (lv) {
            const onHand = Number(lv.on_hand);
            const reserved = Number(lv.reserved);
            const avail = onHand - reserved;
            if (avail < it.quantity) {
              throw new ConflictException(
                `Insufficient stock for "${it.title}": only ${Math.max(0, avail)} left.`,
              );
            }
            lockedLevels.set(it.variantId!, { id: lv.id, onHand, reserved });
          }
        }

        const subtotalMinor = params.resolvedItems.reduce(
          (sum, it) => sum + it.unitPriceMinor * it.quantity,
          0,
        );

        // Automatic (code-less) discounts: best monetary rule + optional free shipping
        const autoResult = params.skipAutomaticDiscounts
          ? { ...EMPTY_AUTOMATIC_RESULT, experiment: null }
          : await computeCartAutomaticDiscounts(tx, store.id, params.resolvedItems, { pricing, visitorId: params.visitorId });
        let automaticDiscountMinor = autoResult.discountMinor;

        // Coupon validation & atomic usage increment
        let discountMinor = 0;
        let appliedCouponCode: string | null = null;
        if (params.couponCode && params.couponCode.trim()) {
          const normalizedCode = params.couponCode.trim().toUpperCase();
          const [coupon] = await tx
            .select()
            .from(discountCoupons)
            .where(
              and(eq(discountCoupons.storeId, store.id), eq(discountCoupons.code, normalizedCode)),
            )
            .limit(1);
          if (!coupon) {
            throw new BadRequestException(`Coupon code "${normalizedCode}" is invalid.`);
          }
          const evalRes = calculateCouponDiscount(localizeCoupon(coupon, pricing), subtotalMinor);
          if (!evalRes.valid) {
            throw new BadRequestException(evalRes.reason);
          }
          // A non-combinable automatic discount and a coupon: keep whichever saves more.
          const useCoupon =
            autoResult.combinesWithCoupons || evalRes.discountMinor > automaticDiscountMinor;
          if (useCoupon) {
            if (!autoResult.combinesWithCoupons) automaticDiscountMinor = 0;
            discountMinor = evalRes.discountMinor;
            appliedCouponCode = coupon.code;
            await tx
              .update(discountCoupons)
              .set({ usedCount: sql`${discountCoupons.usedCount} + 1`, updatedAt: new Date() })
              .where(eq(discountCoupons.id, coupon.id));
          }
        }
        discountMinor = Math.min(
          subtotalMinor,
          discountMinor + automaticDiscountMinor + Math.max(0, Math.floor(params.manualDiscountMinor || 0)),
        );
        automaticDiscountMinor = Math.min(automaticDiscountMinor, discountMinor);
        const appliedAutomatic = autoResult.applied.filter(
          (a) => a.kind === "free_shipping" || automaticDiscountMinor > 0,
        );
        await countDiscountUse(tx, appliedAutomatic.map((a) => a.id));

        const shippingMinor = autoResult.freeShipping ? 0 : Math.max(0, Math.floor(params.shippingMinor));
        const totalMinor = Math.max(0, subtotalMinor - discountMinor + shippingMinor);

        // Gift cards are a payment (they reduce the amount due, not the order total).
        const giftRedemption = await lockAndAllocateGiftCards(
          tx,
          store.id,
          params.giftCardCodes || [],
          totalMinor,
          currencyCode,
        );
        const giftCardAppliedMinor = giftRedemption.appliedMinor;
        const remainingDueMinor = Math.max(0, totalMinor - giftCardAppliedMinor);
        const fullyPaidByGiftCard = giftCardAppliedMinor > 0 && remainingDueMinor === 0;

        const isCod = params.paymentMethod === "cod" && !fullyPaidByGiftCard;
        // Online payments stay unpaid until the gateway confirms them (see PaymentsService.markPaid).
        const isCardPaid = (params.trustedPayment && params.paymentMethod === "card") || fullyPaidByGiftCard;
        const awaitingOnline = wantsOnline && !isCardPaid;
        const advancePaidMinor = isCardPaid ? totalMinor : giftCardAppliedMinor;
        const codDueMinor = isCardPaid ? 0 : remainingDueMinor;
        const codAdvanceMinor =
          isCod && advanceRules && advanceBy
            ? computeCodAdvance(advanceRules, { city: params.city, dueMinor: remainingDueMinor }, (n) => convertAmount(pricing, n))
            : 0;
        const advanceOnline = codAdvanceMinor > 0 && advanceBy === "online";

        // Upsert customer strictly within this store
        const cleanPhone = params.customerPhone.trim();
        const cleanEmail = params.customerEmail?.trim().toLowerCase() || null;
        let customer: typeof customers.$inferSelect | undefined;
        if (params.accountCustomerId) {
          [customer] = await tx
            .select()
            .from(customers)
            .where(and(eq(customers.id, params.accountCustomerId), eq(customers.storeId, store.id)))
            .limit(1);
        }
        if (!customer) [customer] = await tx
          .select()
          .from(customers)
          .where(
            and(
              eq(customers.storeId, store.id),
              cleanEmail
                ? or(eq(customers.phone, cleanPhone), eq(customers.email, cleanEmail))
                : eq(customers.phone, cleanPhone),
            ),
          )
          .limit(1);

        if (customer) {
          [customer] = await tx
            .update(customers)
            .set({
              fullName: params.customerName,
              city: params.city,
              ...(cleanEmail && !customer.email ? { email: cleanEmail } : {}),
              ordersCount: sql`${customers.ordersCount} + 1`,
              updatedAt: new Date(),
            })
            .where(eq(customers.id, customer.id))
            .returning();
        } else {
          [customer] = await tx
            .insert(customers)
            .values({
              workspaceId: workspace.id,
              storeId: store.id,
              fullName: params.customerName,
              phone: cleanPhone,
              email: cleanEmail,
              city: params.city,
              countryCode,
              currencyCode: store.currencyCode || workspace.defaultCurrency,
              ordersCount: 1,
            })
            .returning();
        }

        const orderNumber = `ORD-${Date.now().toString(36).slice(-5).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

        const [order] = await tx
          .insert(orders)
          .values({
            workspaceId: workspace.id,
            storeId: store.id,
            customerId: customer.id,
            orderNumber,
            sourcePlatform: "native",
            currencyCode,
            baseCurrencyCode: pricing.baseCurrency,
            exchangeRate: String(pricing.rate),
            marketId: pricing.market?.id || "",
            subtotalMinor,
            shippingMinor,
            shippingRateName: params.shippingRateName || "",
            discountMinor,
            automaticDiscountMinor,
            giftCardAppliedMinor,
            taxMinor: 0,
            totalMinor,
            advancePaidMinor,
            codDueMinor,
            codAdvanceMinor,
            idempotencyKey: params.idempotencyKey || null,
            orderStatus: advanceOnline ? "pending" : isCod ? "awaiting_confirmation" : awaitingOnline ? "pending" : "confirmed",
            codConfirmationStatus: isCod ? "pending" : "not_required",
            paymentMethod: params.paymentMethod,
            paymentStatus: isCardPaid
              ? "paid"
              : params.paymentMethod === "bank_transfer" || (codAdvanceMinor > 0 && !advanceOnline)
                ? "awaiting_verification"
                : "awaiting_payment",
            paymentProofStatus: isCardPaid ? "verified" : "awaiting_payment",
            paymentReference: params.paymentReference || null,
            fulfillmentStatus: "unfulfilled",
            shippingSnapshot: {
              fullName: params.customerName,
              phone: cleanPhone,
              email: cleanEmail || undefined,
              line1: params.addressLine1,
              line2: params.addressLine2 || "",
              city: params.city,
              postalCode: params.postalCode || "",
              countryCode,
            },
            paymentSnapshot: {
              method: params.paymentMethod,
              couponCode: appliedCouponCode,
              ...(appliedAutomatic.length
                ? { automaticDiscounts: appliedAutomatic.map((a) => ({ id: a.id, title: a.title, kind: a.kind })) }
                : {}),
              ...(giftRedemption.allocations.length
                ? {
                    giftCards: giftRedemption.allocations.map((a) => ({
                      lastFour: a.code.slice(-4),
                      amountMinor: a.amountMinor,
                    })),
                  }
                : {}),
              source: params.sourceTag,
              ...(params.utm && Object.keys(params.utm).length > 0 ? { utm: params.utm } : {}),
              ...(pricing.priceList ? { priceList: { id: pricing.priceList.id, name: pricing.priceList.name } } : {}),
              // Removed again once the purchase was reported (see TrackingService).
              ...(params.tracking ? { tracking: params.tracking } : {}),
            },
            tags: [
              params.sourceTag,
              ...(appliedCouponCode ? [`coupon:${appliedCouponCode}`] : []),
              ...(automaticDiscountMinor > 0 ? ["auto-discount"] : []),
              ...(giftCardAppliedMinor > 0 ? ["gift-card"] : []),
              ...(codAdvanceMinor > 0 ? ["cod-advance"] : []),
              ...(pricing.priceList ? ["wholesale"] : []),
              ...(params.utm?.fbclid || /meta|fb|facebook|ig|instagram/i.test(String(params.utm?.source || ""))
                ? ["meta-ads"]
                : []),
            ],
            internalNotes: params.notes || "",
          })
          .returning();

        // Insert order items & reserve stock
        for (const it of params.resolvedItems) {
          const lv = it.variantId ? lockedLevels.get(it.variantId) : undefined;
          let qtyReserved = 0;
          if (lv && it.variantId) {
            const nextReserved = lv.reserved + it.quantity;
            await tx
              .update(inventoryLevels)
              .set({ reserved: nextReserved, updatedAt: new Date() })
              .where(eq(inventoryLevels.id, lv.id));
            await tx.insert(inventoryMovements).values({
              workspaceId: workspace.id,
              storeId: store.id,
              productId: it.productId,
              variantId: it.variantId,
              locationId: defaultLoc.id,
              quantityChange: -it.quantity,
              stockBefore: Math.max(0, lv.onHand - lv.reserved),
              stockAfter: Math.max(0, lv.onHand - nextReserved),
              reason: `Reserved for ${params.sourceTag} Order ${orderNumber}`,
              referenceType: "order_reservation",
              referenceId: order.id,
            });
            lv.reserved = nextReserved;
            qtyReserved = it.quantity;
          }

          await tx.insert(orderItems).values({
            workspaceId: workspace.id,
            orderId: order.id,
            productId: it.productId,
            variantId: it.variantId,
            title: it.title,
            sku: it.sku,
            variantLabel: it.variantLabel,
            quantity: it.quantity,
            qtyReserved,
            unitPriceMinor: it.unitPriceMinor,
            unitCostMinor: it.unitCostMinor,
            lineTotalMinor: it.unitPriceMinor * it.quantity,
          });
        }

        if (giftRedemption.allocations.length > 0) {
          await commitGiftCardRedemptions(tx, workspace.id, order.id, orderNumber, giftRedemption.allocations);
        }

        // Paying the advance online confirms the order, so there is nothing to call about.
        if (isCod && !advanceOnline) {
          await tx.insert(codVerifications).values({
            workspaceId: workspace.id,
            storeId: store.id,
            orderId: order.id,
            customerId: customer.id,
            status: "pending",
            riskScore: customer.riskScore || 15,
            riskReasons: ["Storefront COD order"],
          });
        }

        await tx.insert(shipmentEvents).values({
          workspaceId: workspace.id,
          orderId: order.id,
          status: "placed",
          rawStatus: "Order Placed",
          location: params.city,
          description: `Order placed via ${store.name} (${params.paymentMethod.toUpperCase()}).`,
        });

        await tx.insert(notifications).values({
          workspaceId: workspace.id,
          storeId: store.id,
          category: "order",
          severity: "info",
          title: `New Storefront Order ${orderNumber}`,
          body: `${params.customerName} (${params.city}) placed a ${params.paymentMethod.toUpperCase()} order.`,
          actionUrl: "/orders",
        });

        await closeAbandonedCarts(tx, { storeId: store.id, orderId: order.id, cartToken: params.cartToken, phone: cleanPhone, email: cleanEmail });
        if (autoResult.experiment && params.visitorId) {
          await recordExperimentOrder(tx, workspace.id, autoResult.experiment, params.visitorId, {
            revenueMinor: toBaseAmount(pricing, totalMinor),
            discountMinor: toBaseAmount(pricing, discountMinor),
          });
        }

        if (params.onOrderCreatedInTx) {
          await params.onOrderCreatedInTx(tx, order.id);
        }

        return { order, replayed: false };
      },
      store.id,
    );

    let payment: PaymentHandoff | null = null;
    const advanceMinor = Number(result.order.codAdvanceMinor || 0);
    const payNow = wantsOnline || (advanceMinor > 0 && result.order.paymentStatus === "awaiting_payment");
    if (payNow && this.payments && result.order.paymentStatus !== "paid") {
      try {
        payment = await this.payments.startForOrder({
          workspaceId: workspace.id,
          storeId: store.id,
          orderId: result.order.id,
          provider: params.paymentProvider || null,
        });
      } catch (err) {
        payment = null;
      }
    }

    if (!result.replayed) {
      if ((params.paymentMethod === "cod" || Number(result.order.codDueMinor || 0) > 0) && this.codShield) {
        void this.codShield.scanAndPersistOrder(workspace.id, result.order.id).catch(() => {});
      }
      await this.redis
        .publishTenantEvent({
          id: result.order.id,
          type: "order.created",
          workspaceId: workspace.id,
          storeId: store.id,
          payload: {
            orderId: result.order.id,
            orderNumber: result.order.orderNumber,
            totalMinor: result.order.totalMinor,
          },
          occurredAt: new Date().toISOString(),
        })
        .catch(() => {});

      if (params.customerEmail && this.emailTemplates && !(payNow && result.order.paymentStatus !== "paid")) {
        void this.emailTemplates
          .sendOrderEmail(workspace.id, store.id, "order_confirmation", result.order.id)
          .catch(() => {});
      }

      // Orders that still have to be paid online are reported when the money arrives.
      if (this.tracking && !(payNow && result.order.paymentStatus !== "paid")) {
        void this.tracking.reportPurchase(workspace.id, store.id, result.order.id).catch(() => {});
      }

      if (params.paymentMethod === "cod" && !(payNow && advanceMinor > 0)) {
        await this.messagingService
          .triggerLifecycleAutomations({
            workspaceId: workspace.id,
            storeId: store.id,
            triggerEvent: "order_placed_cod",
            customerId: result.order.customerId,
            orderId: result.order.id,
            customerPhone: params.customerPhone,
            customerEmail: params.customerEmail,
            variables: {
              customer_name: params.customerName,
              store_name: store.name,
              order_number: result.order.orderNumber,
              total: `${result.order.currencyCode} ${(Number(result.order.totalMinor || 0) / 100).toFixed(2)}`,
              tracking_url: `${getEnv().APP_BASE_URL.replace(/\/+$/, "")}/track/${encodeURIComponent(result.order.orderNumber)}`,
            },
          })
          .catch(() => {});
      }
    }

    return {
      success: true,
      replayed: result.replayed,
      order: {
        id: result.order.id,
        orderNumber: result.order.orderNumber,
        status: result.order.orderStatus,
        paymentMethod: result.order.paymentMethod,
        paymentStatus: result.order.paymentStatus,
        subtotalMinor: result.order.subtotalMinor,
        discountMinor: result.order.discountMinor,
        shippingMinor: result.order.shippingMinor,
        totalMinor: result.order.totalMinor,
        codAdvanceMinor: advanceMinor,
        codDueMinor: Math.max(0, Number(result.order.codDueMinor || 0) - advanceMinor),
        currencyCode: result.order.currencyCode,
        trackingUrl: `/track/${encodeURIComponent(result.order.orderNumber)}`,
      },
      ...(payment ? { payment } : {}),
    };
  }

  // =========================================================================
  // A. PUBLIC HOSTED STOREFRONT, 1-KEY CONNECT, CATALOG, CHECKOUT & TRACKING
  // =========================================================================

  private buildPublicStoreProfile(
    store: typeof stores.$inferSelect,
    workspace: typeof workspaces.$inferSelect,
    publicSlug: string,
  ) {
    const settings = (store.settings || {}) as Record<string, any>;
    const delivery = settings.deliverySettings || settings.delivery || {};
    const payment = settings.paymentSettings || {};
    const checkoutCfg = settings.checkoutSettings || {};
    const domainCfg = settings.domainSettings || {};
    const seoCfg = settings.seo || {};
    const brandingCfg = (settings.branding || {}) as Record<string, unknown>;

    const currencyCode = store.currencyCode || workspace.defaultCurrency;
    const standardFeeMajor = Number(
      delivery.standardDeliveryFee ?? delivery.standardShippingFee ?? delivery.defaultDeliveryFee ?? 0,
    );
    const freeThresholdMajor = Number(
      delivery.freeDeliveryThreshold ?? delivery.freeShippingThreshold ?? 0,
    );
    const standardShippingMinor = Math.max(0, Math.round(standardFeeMajor * 100));
    const freeShippingThresholdMinor = Math.max(0, Math.round(freeThresholdMajor * 100));

    const codEnabled = payment.codEnabled !== false;
    const manualTransferEnabled = Boolean(payment.manualTransferEnabled);
    const cardEnabled = Boolean(payment.cardEnabled);
    const enabledPaymentMethods: Array<"cod" | "bank_transfer" | "card"> = [
      ...(codEnabled ? (["cod"] as const) : []),
      ...(manualTransferEnabled ? (["bank_transfer"] as const) : []),
      ...(cardEnabled ? (["card"] as const) : []),
    ];
    if (enabledPaymentMethods.length === 0) enabledPaymentMethods.push("cod");

    const logoRaw = store.logoUrl || workspace.logoUrl || "/brand-mark.svg";

    return {
      id: store.id,
      name: store.name,
      workspaceName: workspace.name,
      slug: store.slug,
      publicSlug,
      domain: store.domain,
      logoUrl: resolveMediaUrl(logoRaw) || "/brand-mark.svg",
      /** Where uploaded photos are. The store page asks for smaller copies of these (web/lib/storeImage.js). */
      mediaBases: [getEnv().APP_BASE_URL, getEnv().R2_PUBLIC_BASE_URL].map((u) => u.replace(/\/+$/, "")).filter(Boolean),
      currencyCode,
      countryCode: store.countryCode || "US",
      standardShippingMinor,
      freeShippingThresholdMinor,
      supportPhone: String(settings.supportPhone || settings.contactPhone || payment.whatsappNumber || ""),
      supportEmail: String(settings.supportEmail || settings.contactEmail || ""),
      branding: {
        brandName: String(brandingCfg.brandName || store.name),
        tagline: String(brandingCfg.tagline || ""),
        accentColor: String(brandingCfg.accentColor || "#2447C5"),
        faviconUrl: resolveMediaUrl(String(brandingCfg.faviconUrl || "")),
        hidePoweredBy: Boolean(brandingCfg.hidePoweredBy),
      },
      theme: publicStoreTheme(settings.storeTheme),
      code: publicStoreCode(settings),
      homeAuto: settings.homeAuto !== false,
      design: publicStoreDesign(settings.storeDesign),
      card: publicStoreCard(settings.storeCard, resolveMediaUrl),
      menu: publicStoreMenu(settings.storeMenu),
      storePages: publicStorePages(settings.storePages),
      themeContent: publicThemeContent(settings.themeContent, publicStoreTheme(settings.storeTheme)?.id, resolveMediaUrl),
      shipping: {
        standardShippingMinor,
        standardShipping: fromMinorUnits(standardShippingMinor, currencyCode),
        freeShippingThresholdMinor,
        freeShippingThreshold: fromMinorUnits(freeShippingThresholdMinor, currencyCode),
        estimatedDeliveryWindow: String(delivery.estimatedDeliveryWindow || "3–5 business days"),
        shippingZones: Array.isArray(settings.shippingZones) ? settings.shippingZones : [],
      },
      payment: {
        enabledMethods: enabledPaymentMethods,
        cod: {
          enabled: codEnabled,
          heading: String(payment.codHeading || "Cash on Delivery"),
          instructions: String(payment.codInstructions || ""),
          minOrderMajor: Number(payment.codMinOrderPkr || 0),
          maxOrderMajor: Number(payment.codMaxOrderPkr || 0),
          extraChargeMajor: Number(payment.codDeliveryChargePkr || 0),
        },
        bankTransfer: {
          enabled: manualTransferEnabled,
          heading: String(payment.advanceHeading || "Prepaid / Bank Transfer"),
          bankName: String(payment.bankName || ""),
          bankTitle: String(payment.bankTitle || ""),
          accountNumber: String(payment.bankAccountNumber || ""),
          iban: String(payment.bankIban || ""),
          whatsappNumber: String(payment.whatsappNumber || ""),
          instructions: String(payment.instructions || ""),
        },
      },
      checkoutConfig: {
        guestCheckoutEnabled: checkoutCfg.guestCheckoutEnabled !== false,
        requirePhone: checkoutCfg.requirePhone !== false,
        requireEmail: Boolean(checkoutCfg.requireEmail),
      },
      hero: {
        enabled: Boolean(settings.heroEnabled),
        desktopImage: resolveMediaUrl(String(settings.heroDesktopImage || "")),
        mobileImage: resolveMediaUrl(String(settings.heroMobileImage || "")),
        desktopImages: Array.isArray(settings.heroDesktopImages)
          ? settings.heroDesktopImages.map((u: string) => resolveMediaUrl(u)).filter(Boolean)
          : [],
        mobileImages: Array.isArray(settings.heroMobileImages)
          ? settings.heroMobileImages.map((u: string) => resolveMediaUrl(u)).filter(Boolean)
          : [],
        eyebrow: String(settings.heroEyebrow || ""),
        heading: String(settings.heroHeading || ""),
        supportingText: String(settings.heroSupportingText || ""),
        primaryButtonText: String(settings.heroPrimaryButtonText || ""),
        primaryButtonLink: String(settings.heroPrimaryButtonLink || ""),
        secondaryButtonText: String(settings.heroSecondaryButtonText || ""),
        secondaryButtonLink: String(settings.heroSecondaryButtonLink || ""),
        textAlignment: String(settings.heroTextAlignment || "left"),
        textPosition: String(settings.heroTextPosition || "left"),
        overlayIntensity: Number(settings.heroOverlayIntensity ?? 30),
      },
      announcements: settings.announcementEnabled && Array.isArray(settings.announcements)
        ? settings.announcements
        : [],
      homepageSections: Array.isArray(settings.homepageSections) ? settings.homepageSections : [],
      social: {
        whatsappNumber: String(payment.whatsappNumber || settings.supportPhone || ""),
        instagramEnabled: Boolean(settings.instagramEnabled),
        instagramHandle: String(settings.instagramHandle || ""),
        tiktokHandle: String(settings.tiktokHandle || ""),
        instagramPosts: Array.isArray(settings.instagramPosts) ? settings.instagramPosts : [],
      },
      seo: {
        homeTitle: String(seoCfg.homeTitle || domainCfg.seoTitle || store.name),
        homeDescription: String(seoCfg.homeDescription || ""),
        ogImageUrl: resolveMediaUrl(String(seoCfg.ogImageUrl || "")),
        titleSuffix: String(seoCfg.titleSuffix || ""),
        allowIndexing: seoCfg.allowIndexing !== false,
      },
      trackingPixels: publicPixels(settings),
    };
  }

  private async loadCatalogData(
    store: typeof stores.$inferSelect,
    workspace: typeof workspaces.$inferSelect,
    publicSlug: string,
    visitor: Visitor = {},
  ) {
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const pricing = await loadPricing(tx, { store, workspace, query: visitor.pricing, customerToken: visitor.customerToken, crypto: this.crypto });
        const translator = await loadTranslator(tx, store, visitor.lang);
        // One item at a time: quantity prices and minimum orders only show in the cart.
        const priceOf = (productId: string, variantId: string | null, minor: number) =>
          convertPrice(pricing, pricing.priceList && !pricing.priceList.minOrderMinor ? listPrice(pricing.priceList, { productId, variantId, unitPriceMinor: minor }, 1, 1) : minor);
        const [catRows, prodRows, varRows, levelRows, ratingRows, colRows] = await Promise.all([
          tx
            .select()
            .from(categories)
            .where(and(eq(categories.storeId, store.id), eq(categories.status, "active")))
            .orderBy(asc(categories.sortOrder), asc(categories.name)),
          tx
            .select()
            .from(products)
            .where(and(eq(products.storeId, store.id), eq(products.status, "active")))
            .orderBy(desc(products.isBestseller), desc(products.createdAt)),
          tx
            .select()
            .from(productVariants)
            .where(and(eq(productVariants.storeId, store.id), eq(productVariants.isActive, true))),
          tx
            .select()
            .from(inventoryLevels)
            .where(eq(inventoryLevels.storeId, store.id)),
          tx
            .select({ productId: productReviews.productId, rating: productReviews.rating })
            .from(productReviews)
            .where(and(eq(productReviews.storeId, store.id), eq(productReviews.status, "approved"))),
          tx
            .select()
            .from(collections)
            .where(and(eq(collections.storeId, store.id), eq(collections.status, "active")))
            .orderBy(asc(collections.position), asc(collections.title)),
        ]);

        const manualColIds = colRows.filter((c) => c.collectionType !== "smart").map((c) => c.id);
        const colLinkRows = manualColIds.length
          ? await tx
              .select({
                collectionId: collectionProducts.collectionId,
                productId: collectionProducts.productId,
              })
              .from(collectionProducts)
              .where(inArray(collectionProducts.collectionId, manualColIds))
          : [];

        const catById = new Map(catRows.map((c) => [c.id, c]));

        const availByVariant = new Map<string, number>();
        for (const lv of levelRows) {
          const cur = availByVariant.get(lv.variantId) || 0;
          availByVariant.set(lv.variantId, cur + Math.max(0, Number(lv.onHand) - Number(lv.reserved)));
        }

        const ratingAgg = new Map<string, { sum: number; count: number }>();
        for (const r of ratingRows) {
          const cur = ratingAgg.get(r.productId) || { sum: 0, count: 0 };
          cur.sum += Number(r.rating || 0);
          cur.count += 1;
          ratingAgg.set(r.productId, cur);
        }

        const storeCurrency = pricing.currency;

        const varsByProduct = new Map<string, any[]>();
        for (const v of varRows) {
          const list = varsByProduct.get(v.productId) || [];
          const opts = (v.options || {}) as Record<string, string>;
          const vPriceMinor = priceOf(v.productId, v.id, Number(v.priceMinor || 0));
          const vCompareMinor = v.compareAtMinor ? convertPrice(pricing, Number(v.compareAtMinor)) : null;
          const vStock = availByVariant.get(v.id) ?? 0;
          list.push({
            id: v.id,
            sku: v.sku,
            barcode: v.barcode || null,
            title: v.title,
            options: opts,
            size: opts.Size || opts.size || "",
            color: opts.Color || opts.color || opts.Colour || "",
            priceMinor: vPriceMinor,
            price: fromMinorUnits(vPriceMinor, storeCurrency),
            compareAtMinor: vCompareMinor,
            compareAtPrice: vCompareMinor ? fromMinorUnits(vCompareMinor, storeCurrency) : null,
            imageUrl: v.imageUrl ? resolveMediaUrl(v.imageUrl) : null,
            weightGrams: v.weightGrams ?? null,
            availableStock: vStock,
            inStock: vStock > 0,
          });
          varsByProduct.set(v.productId, list);
        }

        // Collection membership (manual + smart rules)
        const colById = new Map(colRows.map((c) => [c.id, c]));
        const productColIds = new Map<string, string[]>();
        for (const lk of colLinkRows) {
          productColIds.set(lk.productId, [...(productColIds.get(lk.productId) || []), lk.collectionId]);
        }
        const smartCols = colRows.filter((c) => c.collectionType === "smart");

        const formattedProducts = prodRows.map((p) => {
          const pVars = varsByProduct.get(p.id) || [];
          const totalAvailable = pVars.reduce((sum, v) => sum + v.availableStock, 0);
          const cur = storeCurrency;
          const text = translator.apply("product", p.id, { title: p.title, description: p.description || "", seoTitle: p.seoTitle || "", seoDescription: p.seoDescription || "" });
          const attrs = (p.attributes || {}) as Record<string, unknown>;
          const catObj = p.primaryCategoryId ? catById.get(p.primaryCategoryId) : undefined;
          const categoryName = catObj ? translator.apply("category", catObj.id, { name: catObj.name }).name : realCategory(attrs.category);

          const mergedTags = [
            ...new Map(
              [...(Array.isArray(p.tags) ? p.tags : []), ...(Array.isArray(attrs.tags) ? attrs.tags : [])]
                .map((t) => String(t || "").trim())
                .filter(Boolean)
                .map((t) => [t.toLowerCase(), t]),
            ).values(),
          ];

          const variantPrices = pVars.map((v) => v.priceMinor).filter((n) => n > 0);
          const basePriceMinor = priceOf(p.id, null, Number(p.basePriceMinor || 0));
          const effectivePriceMinor = variantPrices.length ? Math.min(...variantPrices) : basePriceMinor;
          const compareAtMinor = p.compareAtMinor ? convertPrice(pricing, Number(p.compareAtMinor)) : null;
          const onSale = Boolean(compareAtMinor && compareAtMinor > effectivePriceMinor && effectivePriceMinor > 0);
          const discountPercent =
            onSale && compareAtMinor
              ? Math.round(((compareAtMinor - effectivePriceMinor) / compareAtMinor) * 100)
              : 0;

          if (smartCols.length > 0) {
            const ruleCandidate = {
              id: p.id,
              title: p.title,
              tags: mergedTags,
              brand: p.brand || "",
              categoryId: p.primaryCategoryId,
              categoryName,
              productType: p.productType || "variable",
              priceMinor: effectivePriceMinor,
              compareAtMinor,
              stock: totalAvailable,
              isNew: Boolean(p.isNew),
              isBestseller: Boolean(p.isBestseller),
            };
            for (const sc of smartCols) {
              if (productMatchesSmartCollection(ruleCandidate, (sc.rules || []) as SmartRule[], sc.matchType)) {
                const existing = productColIds.get(p.id) || [];
                if (!existing.includes(sc.id)) {
                  productColIds.set(p.id, [...existing, sc.id]);
                }
              }
            }
          }

          const memberColIds = productColIds.get(p.id) || [];
          const memberColHandles = memberColIds
            .map((cid) => colById.get(cid)?.handle)
            .filter(Boolean) as string[];

          const resolvedMedia = ((p.mediaUrls || []) as string[])
            .map((u) => resolveMediaUrl(u))
            .filter(Boolean);

          const rawColorImages =
            attrs.colorImages && typeof attrs.colorImages === "object"
              ? (attrs.colorImages as Record<string, unknown>)
              : {};
          const resolvedColorImages: Record<string, string[]> = {};
          for (const [colorKey, urls] of Object.entries(rawColorImages)) {
            if (Array.isArray(urls)) {
              resolvedColorImages[colorKey] = urls.map((u) => resolveMediaUrl(String(u))).filter(Boolean);
            } else if (typeof urls === "string" && urls.trim()) {
              resolvedColorImages[colorKey] = [resolveMediaUrl(urls)];
            }
          }

          const sizesFromVars = [
            ...new Set(pVars.map((v) => v.size).filter(Boolean)),
          ];
          const colorsFromVars = [
            ...new Set(pVars.map((v) => v.color).filter(Boolean)),
          ];
          const sizes = Array.isArray(attrs.sizes) && attrs.sizes.length
            ? attrs.sizes.map(String)
            : sizesFromVars;
          const colors = Array.isArray(attrs.colors) && attrs.colors.length
            ? attrs.colors.map(String)
            : colorsFromVars;

          const rAgg = ratingAgg.get(p.id);

          return {
            id: p.id,
            title: text.title,
            name: text.title,
            slug: p.slug,
            productType: p.productType || "variable",
            skuPrefix: p.skuPrefix || "",
            sku: pVars[0]?.sku || p.skuPrefix || "",
            articleNumber: p.skuPrefix || pVars[0]?.sku || "",
            categoryId: p.primaryCategoryId,
            category: categoryName,
            categorySlug: catObj?.slug || "",
            categories: Array.isArray(attrs.categories) && attrs.categories.some(realCategory)
              ? attrs.categories.map(realCategory).filter(Boolean)
              : categoryName
                ? [categoryName]
                : [],
            subcategory: String(attrs.subcategory || ""),
            collection: String(attrs.collection || memberColHandles[0] || ""),
            collectionIds: memberColIds,
            collectionHandles: memberColHandles,
            brand: p.brand || "",
            description: text.description,
            seoTitle: text.seoTitle || text.title,
            seoDescription: text.seoDescription || text.description,
            isNew: Boolean(p.isNew),
            isBestseller: Boolean(p.isBestseller),
            currencyCode: cur,
            basePriceMinor,
            priceMinor: effectivePriceMinor,
            price: fromMinorUnits(effectivePriceMinor, cur),
            compareAtMinor,
            compareAtPrice: compareAtMinor ? fromMinorUnits(compareAtMinor, cur) : null,
            onSale,
            discountPercent,
            primaryImage: resolvedMedia[0] || pVars[0]?.imageUrl || null,
            image: resolvedMedia[0] || pVars[0]?.imageUrl || "/brand-mark.svg",
            mediaUrls: resolvedMedia,
            images: resolvedMedia,
            colorImages: resolvedColorImages,
            sizeChart: String(attrs.sizeChart || "").slice(0, 3000),
            optionsSchema: p.optionsSchema || [],
            sizes,
            colors,
            colorHexMap:
              attrs.colorHexMap && typeof attrs.colorHexMap === "object"
                ? (attrs.colorHexMap as Record<string, string>)
                : {},
            weightGrams: p.weightGrams ?? null,
            dimensions: p.dimensions || {},
            bundleItems: p.bundleItems || [],
            deliveryFeeMode: String(attrs.delivery_fee_mode || "default"),
            customDeliveryFeeMajor: Number(attrs.delivery_fee_pkr || 0),
            tags: mergedTags,
            attributes: sanitizePublicProductAttributes(attrs),
            availableStock: totalAvailable,
            inStock: totalAvailable > 0,
            rating: rAgg
              ? { average: Math.round((rAgg.sum / rAgg.count) * 10) / 10, count: rAgg.count }
              : { average: 0, count: 0 },
            variants: pVars,
            createdAt: p.createdAt,
            updatedAt: p.updatedAt,
          };
        });

        const formattedCategories = catRows.map((row) => translator.apply("category", row.id, row)).map((c) => ({
          id: c.id,
          parentId: c.parentId,
          name: c.name,
          slug: c.slug,
          description: c.description,
          imageUrl: resolveMediaUrl(c.imageUrl),
          sortOrder: c.sortOrder,
        }));

        const formattedCollections = colRows.map((row) => translator.apply("collection", row.id, row)).map((c) => {
          const matchedIds = formattedProducts
            .filter((p) => p.collectionIds.includes(c.id))
            .map((p) => p.id);
          return {
            id: c.id,
            title: c.title,
            handle: c.handle,
            description: c.description,
            imageUrl: resolveMediaUrl(c.imageUrl),
            collectionType: c.collectionType,
            seoTitle: c.seoTitle || c.title,
            seoDescription: c.seoDescription || c.description,
            productsCount: matchedIds.length,
            productIds: matchedIds,
          };
        });

        const profile = this.buildPublicStoreProfile(store, workspace, publicSlug);
        const gatewayCurrency = pricing.currency;
        const gatewayRows = await tx
          .select({ provider: storePaymentGateways.provider, mode: storePaymentGateways.mode, displayName: storePaymentGateways.displayName })
          .from(storePaymentGateways)
          .where(and(eq(storePaymentGateways.storeId, store.id), eq(storePaymentGateways.isActive, true)))
          .orderBy(asc(storePaymentGateways.position), asc(storePaymentGateways.createdAt));
        const online = gatewayRows
          .filter((g) => GATEWAYS[g.provider] && supportsCurrency(g.provider, gatewayCurrency))
          .map((g) => ({ provider: g.provider, label: g.displayName || GATEWAYS[g.provider].label, testMode: g.mode === "test" }));
        const payment = profile.payment as Record<string, any>;
        // "card" only shows when a real gateway can charge it.
        payment.enabledMethods = [
          ...(payment.enabledMethods as string[]).filter((m) => m !== "card"),
          ...(online.length ? ["online"] : []),
        ];
        payment.online = online;
        const storeSettings = (store.settings || {}) as Record<string, any>;
        const markets = readMarkets(storeSettings);
        const languages = readLanguages(storeSettings);
        const advance = readCodAdvance(storeSettings);
        const { entitlements } = await loadEntitlements(tx, workspace.id);
        // Amounts in the profile are shown next to prices, so they follow the visitor's currency too.
        const shippingInfo = profile.shipping as Record<string, any>;
        const marketCountries = pricing.market?.countries || [];
        const visitorCountry = String(visitor.pricing?.countryCode || "");
        const deliverTo = marketCountries.length ? (marketCountries.includes(visitorCountry) ? visitorCountry : marketCountries[0]) : store.countryCode;
        const hints = deliveryHints(await loadZones(tx, store.id), { feeMinor: profile.standardShippingMinor, freeFromMinor: profile.freeShippingThresholdMinor }, deliverTo);
        shippingInfo.freeFromMinor = convertAmount(pricing, hints.freeFromMinor);
        shippingInfo.areas = hints.areas;
        for (const key of ["standardShippingMinor", "freeShippingThresholdMinor"] as const) {
          profile[key] = convertAmount(pricing, profile[key]);
          shippingInfo[key] = profile[key];
          shippingInfo[key.replace("Minor", "")] = fromMinorUnits(profile[key], pricing.currency);
        }
        return {
          translator,
          pricing,
          store: {
            ...profile,
            currencyCode: pricing.currency,
            baseCurrencyCode: pricing.baseCurrency,
            /** 1 of the store's own currency in the currency shown. */
            exchangeRate: pricing.rate,
            market: {
              current: pricing.market?.id || "base",
              autoDetect: markets.autoDetect,
              options: markets.items.length
                ? [{ id: "base", name: "", currency: pricing.baseCurrency }, ...markets.items.map((m) => ({ id: m.id, name: m.name, currency: m.currency, countries: m.countries }))]
                : [],
            },
            language: { current: translator.lang, dir: translator.dir, default: languages.default, options: languages.enabled, autoDetect: languages.autoDetect, phrases: translator.phrases },
            wholesale: pricing.priceList ? { name: pricing.priceList.name, minOrderMinor: convertAmount(pricing, pricing.priceList.minOrderMinor) } : null,
            codAdvance: advance.enabled && advance.rules.length > 0,
            features: { reviewPhotos: entitlements.reviewPhotos, productQuestions: entitlements.productQuestions, stockAlertPhone: Boolean(await alertPhoneAccount(tx, workspace.id)) },
          },
          categories: formattedCategories,
          collections: formattedCollections,
          products: formattedProducts,
        };
      },
      store.id,
    );
  }

  @Get("public/store/:storeKey/catalog")
  @PublicRoute()
  async getPublicStoreCatalog(@Param("storeKey") storeKey: string, @Req() req?: FastifyRequest) {
    const { store, workspace, publicSlug } = await this.resolvePublicStore(storeKey);
    const data = await this.loadCatalogData(store, workspace, publicSlug, readVisitor(req));
    return {
      success: true,
      store: data.store,
      categories: data.categories,
      collections: data.collections,
      products: data.products,
    };
  }

  @Get("public/store/:storeKey/bootstrap")
  @PublicRoute()
  async getStorefrontBootstrap(@Param("storeKey") storeKey: string, @Req() req?: FastifyRequest) {
    const { store, workspace, publicSlug } = await this.resolvePublicStore(storeKey);
    const [catalog, extra] = await Promise.all([
      this.loadCatalogData(store, workspace, publicSlug, readVisitor(req)),
      this.dbService.withTenant(
        workspace.id,
        async (tx) => {
          const now = new Date();
          const [pages, promos] = await Promise.all([
            tx
              .select({
                id: storePages.id,
                title: storePages.title,
                handle: storePages.handle,
                seoTitle: storePages.seoTitle,
                seoDescription: storePages.seoDescription,
                updatedAt: storePages.updatedAt,
              })
              .from(storePages)
              .where(and(eq(storePages.storeId, store.id), eq(storePages.status, "published")))
              .orderBy(asc(storePages.title)),
            tx
              .select()
              .from(automaticDiscounts)
              .where(and(eq(automaticDiscounts.storeId, store.id), eq(automaticDiscounts.isActive, true))),
          ]);

          const activePromotions = promos
            .filter((d) => (!d.startsAt || d.startsAt <= now) && (!d.endsAt || d.endsAt >= now))
            .map((d) => ({
              id: d.id,
              title: d.title,
              discountKind: d.discountKind,
              value: Number(d.value || 0),
              minSubtotalMinor: Number(d.minSubtotalMinor || 0),
              minQuantity: Number(d.minQuantity || 0),
              combinesWithCoupons: Boolean(d.combinesWithCoupons),
            }));

          return { pages, activePromotions };
        },
        store.id,
      ),
    ]);

    const baseApi = `${getEnv().APP_BASE_URL.replace(/\/+$/, "")}/api/v1/public/store/${encodeURIComponent(publicSlug)}`;
    return {
      success: true,
      connected: true,
      store: catalog.store,
      categories: catalog.categories,
      collections: catalog.collections,
      products: catalog.products,
      pages: extra.pages.map((p) => catalog.translator.apply("page", p.id, p)),
      activePromotions: extra.activePromotions.map((d) => ({
        ...d,
        value: d.discountKind === "fixed" ? convertAmount(catalog.pricing, d.value) : d.value,
        minSubtotalMinor: convertAmount(catalog.pricing, d.minSubtotalMinor),
      })),
      endpoints: {
        bootstrap: `${baseApi}/bootstrap`,
        catalog: `${baseApi}/catalog`,
        productBySlugOrSku: `${baseApi}/product/{slugOrSku}`,
        search: `${baseApi}/search`,
        searchSuggest: `${baseApi}/search/suggest`,
        collections: `${baseApi}/collections`,
        collectionByHandle: `${baseApi}/collections/{handle}`,
        cartPreview: `${baseApi}/cart/preview`,
        validateCoupon: `${baseApi}/validate-coupon`,
        giftCardBalance: `${baseApi}/gift-cards/balance`,
        checkout: `${baseApi}/checkout`,
        reviews: `${baseApi}/reviews`,
        blog: `${baseApi}/blog`,
        pageByHandle: `${baseApi}/pages/{handle}`,
        orderTracking: `${getEnv().APP_BASE_URL.replace(/\/+$/, "")}/api/v1/public/track/{orderNumber}?store=${encodeURIComponent(publicSlug)}`,
        returnsLookup: `${getEnv().APP_BASE_URL.replace(/\/+$/, "")}/api/v1/public/returns/lookup`,
        returnsSubmit: `${getEnv().APP_BASE_URL.replace(/\/+$/, "")}/api/v1/public/returns/request`,
      },
    };
  }

  @Get("public/store/:storeKey/product/:skuOrSlug")
  @PublicRoute()
  async getPublicStoreProduct(
    @Param("storeKey") storeKey: string,
    @Param("skuOrSlug") skuOrSlug: string,
    @Req() req?: FastifyRequest,
  ) {
    const { store, workspace, publicSlug } = await this.resolvePublicStore(storeKey);
    const catalog = await this.loadCatalogData(store, workspace, publicSlug, readVisitor(req));
    const needle = String(skuOrSlug || "").trim().toLowerCase();
    const matched = catalog.products.find(
      (p) =>
        p.id.toLowerCase() === needle ||
        String(p.slug || "").toLowerCase() === needle ||
        String(p.skuPrefix || "").toLowerCase() === needle ||
        (p.variants || []).some((v) => String(v.sku || "").toLowerCase() === needle),
    );
    if (!matched) {
      throw new NotFoundException(`Product "${skuOrSlug}" was not found in store "${catalog.store.slug}".`);
    }

    const details = await this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const variantIds = (matched.variants || []).map((v: any) => String(v.id));
        const [reviewRows, metaRows] = await Promise.all([
          tx
            .select({
              id: productReviews.id,
              authorName: productReviews.authorName,
              rating: productReviews.rating,
              title: productReviews.title,
              body: productReviews.body,
              mediaUrls: productReviews.mediaUrls,
              isVerifiedPurchase: productReviews.isVerifiedPurchase,
              isFeatured: productReviews.isFeatured,
              merchantReply: productReviews.merchantReply,
              repliedAt: productReviews.repliedAt,
              helpfulCount: productReviews.helpfulCount,
              createdAt: productReviews.createdAt,
            })
            .from(productReviews)
            .where(
              and(
                eq(productReviews.storeId, store.id),
                eq(productReviews.productId, matched.id),
                eq(productReviews.status, "approved"),
              ),
            )
            .orderBy(desc(productReviews.isFeatured), desc(productReviews.createdAt))
            .limit(50),
          tx
            .select({
              ownerType: metafields.ownerType,
              ownerId: metafields.ownerId,
              namespace: metafields.namespace,
              key: metafields.key,
              valueType: metafields.valueType,
              value: metafields.value,
              name: metafieldDefinitions.name,
            })
            .from(metafields)
            .innerJoin(metafieldDefinitions, eq(metafields.definitionId, metafieldDefinitions.id))
            .where(
              and(
                eq(metafields.storeId, store.id),
                eq(metafieldDefinitions.visibleInStorefront, true),
                inArray(metafields.ownerId, [matched.id, ...variantIds]),
              ),
            ),
        ]);

        const distribution: Record<string, number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
        let sum = 0;
        for (const r of reviewRows) {
          const k = String(Math.min(5, Math.max(1, Math.round(Number(r.rating || 5)))));
          distribution[k] += 1;
          sum += Number(r.rating || 0);
        }
        const count = reviewRows.length;

        const metaProduct: Record<string, unknown> = {};
        const metaVariants: Record<string, Record<string, unknown>> = {};
        const metaLabels: Record<string, string> = {};
        for (const m of metaRows) {
          const fullKey = `${m.namespace}.${m.key}`;
          metaLabels[fullKey] = m.name;
          if (m.ownerType === "product") {
            metaProduct[fullKey] = m.value;
          } else {
            (metaVariants[m.ownerId] ||= {})[fullKey] = m.value;
          }
        }

        return {
          reviews: {
            summary: {
              count: matched.rating?.count ?? count,
              average: matched.rating?.average ?? (count ? Math.round((sum / count) * 10) / 10 : 0),
              distribution,
            },
            items: reviewRows.map((r) => ({
              ...r,
              mediaUrls: ((r.mediaUrls || []) as string[]).map((u) => resolveMediaUrl(u)).filter(Boolean),
            })),
          },
          metafields: {
            labels: metaLabels,
            product: metaProduct,
            variants: metaVariants,
          },
        };
      },
      store.id,
    );

    const relatedProducts = catalog.products
      .filter(
        (p) =>
          p.id !== matched.id &&
          ((matched.categoryId && p.categoryId === matched.categoryId) ||
            (matched.category && p.category === matched.category)),
      )
      .slice(0, 4);
    if (relatedProducts.length < 4) {
      for (const p of catalog.products) {
        if (p.id !== matched.id && !relatedProducts.some((rp) => rp.id === p.id)) {
          relatedProducts.push(p);
          if (relatedProducts.length >= 4) break;
        }
      }
    }

    return {
      success: true,
      store: catalog.store,
      product: {
        ...matched,
        reviews: details.reviews,
        metafields: details.metafields,
        relatedProducts,
      },
    };
  }

  // -------------------------------------------------------------------------
  // 1-KEY HEADER-DRIVEN STOREFRONT GATEWAY (/api/v1/public/connect/*)
  // Pass header `X-Storefront-Key: cos_sfk_...` (or `?key=cos_sfk_...`)
  // -------------------------------------------------------------------------

  @Get("public/connect")
  @PublicRoute()
  async connectBootstrap(@Req() req: FastifyRequest, @Query("key") key = "") {
    const storeKey = extractStorefrontKeyFromRequest(req, key);
    return this.getStorefrontBootstrap(storeKey, req);
  }

  @Get("public/connect/products")
  @PublicRoute()
  async connectProducts(@Req() req: FastifyRequest, @Query("key") key = "") {
    const storeKey = extractStorefrontKeyFromRequest(req, key);
    return this.getPublicStoreCatalog(storeKey, req);
  }

  @Get("public/connect/products/:skuOrSlug")
  @PublicRoute()
  async connectSingleProduct(
    @Param("skuOrSlug") skuOrSlug: string,
    @Req() req: FastifyRequest,
    @Query("key") key = "",
  ) {
    const storeKey = extractStorefrontKeyFromRequest(req, key);
    return this.getPublicStoreProduct(storeKey, skuOrSlug, req);
  }

  @Post("public/connect/validate-coupon")
  @PublicRoute()
  async connectValidateCoupon(
    @Body() rawBody: unknown,
    @Req() req: FastifyRequest,
    @Query("key") key = "",
  ) {
    const storeKey = extractStorefrontKeyFromRequest(req, key);
    return this.validatePublicCoupon(storeKey, rawBody);
  }

  @Post("public/connect/checkout")
  @PublicRoute()
  async connectCheckout(
    @Body() rawBody: unknown,
    @Req() req: FastifyRequest,
    @Query("key") key = "",
  ) {
    const storeKey = extractStorefrontKeyFromRequest(req, key);
    return this.publicStoreCheckout(storeKey, rawBody, req);
  }

  @Get("public/connect/track/:orderRef")
  @PublicRoute()
  async connectTrackOrder(
    @Param("orderRef") orderRef: string,
    @Req() req: FastifyRequest,
    @Query("key") key = "",
  ) {
    const storeKey = extractStorefrontKeyFromRequest(req, key);
    return this.trackPublicOrder(orderRef, storeKey);
  }

  @Post("public/store/:storeKey/validate-coupon")
  @PublicRoute()
  async validatePublicCoupon(
    @Param("storeKey") storeKey: string,
    @Body() rawBody: unknown,
  ) {
    const input = ValidateCouponSchema.parse(rawBody);
    const { store, workspace } = await this.resolvePublicStore(storeKey);

    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const code = input.code.trim().toUpperCase();
        const [coupon] = await tx
          .select()
          .from(discountCoupons)
          .where(and(eq(discountCoupons.storeId, store.id), eq(discountCoupons.code, code)))
          .limit(1);

        if (!coupon) {
          throw new BadRequestException(`Coupon code "${code}" is invalid.`);
        }

        const evalRes = calculateCouponDiscount(coupon, input.subtotalMinor);
        if (!evalRes.valid) {
          throw new BadRequestException(evalRes.reason);
        }

        return {
          success: true,
          coupon: {
            code: coupon.code,
            title: coupon.title,
            discountType: coupon.discountType,
            discountValue: coupon.discountValue,
            discountMinor: evalRes.discountMinor,
            label: evalRes.label,
          },
        };
      },
      store.id,
    );
  }

  @Post("public/store/:storeKey/checkout")
  @PublicRoute()
  async publicStoreCheckout(
    @Param("storeKey") storeKey: string,
    @Body() rawBody: unknown,
    @Req() req?: FastifyRequest,
  ) {
    const input = PublicCheckoutSchema.parse(rawBody);
    const { store, workspace, publicSlug } = await this.resolvePublicStore(storeKey);

    // Resolve authentic server-side prices from this store's catalog ONLY (never trust client prices!)
    const resolvedItems = await this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const out: Array<{
          productId: string | null;
          variantId: string | null;
          title: string;
          sku: string;
          variantLabel: string;
          quantity: number;
          unitPriceMinor: number;
          unitCostMinor: number;
          weightGrams: number;
        }> = [];

        for (const reqItem of input.items) {
          let variantRow: typeof productVariants.$inferSelect | undefined;
          let productRow: typeof products.$inferSelect | undefined;

          if (reqItem.variantId) {
            [variantRow] = await tx
              .select()
              .from(productVariants)
              .where(
                and(
                  eq(productVariants.id, reqItem.variantId),
                  eq(productVariants.storeId, store.id),
                  eq(productVariants.isActive, true),
                ),
              )
              .limit(1);
            if (!variantRow) {
              throw new BadRequestException("One of the selected product variants is no longer available.");
            }
            [productRow] = await tx
              .select()
              .from(products)
              .where(and(eq(products.id, variantRow.productId), eq(products.storeId, store.id)))
              .limit(1);
          } else if (reqItem.productId || reqItem.sku || reqItem.slug) {
            if (reqItem.sku) {
              const skuLower = reqItem.sku.toLowerCase();
              [variantRow] = await tx
                .select()
                .from(productVariants)
                .where(
                  and(
                    eq(productVariants.storeId, store.id),
                    eq(productVariants.isActive, true),
                    sql`lower(${productVariants.sku}) = ${skuLower}`,
                  ),
                )
                .limit(1);
              if (variantRow) {
                [productRow] = await tx
                  .select()
                  .from(products)
                  .where(and(eq(products.id, variantRow.productId), eq(products.storeId, store.id)))
                  .limit(1);
              } else {
                [productRow] = await tx
                  .select()
                  .from(products)
                  .where(
                    and(
                      eq(products.storeId, store.id),
                      eq(products.status, "active"),
                      sql`lower(${products.skuPrefix}) = ${skuLower}`,
                    ),
                  )
                  .limit(1);
              }
            }

            if (!productRow && reqItem.slug) {
              const slugLower = reqItem.slug.toLowerCase();
              [productRow] = await tx
                .select()
                .from(products)
                .where(
                  and(
                    eq(products.storeId, store.id),
                    eq(products.status, "active"),
                    sql`lower(${products.slug}) = ${slugLower}`,
                  ),
                )
                .limit(1);
            }

            if (!productRow && reqItem.productId) {
              [productRow] = await tx
                .select()
                .from(products)
                .where(
                  and(
                    eq(products.id, reqItem.productId),
                    eq(products.storeId, store.id),
                    eq(products.status, "active"),
                  ),
                )
                .limit(1);
            }

            if (!productRow) {
              throw new BadRequestException("One of the selected products is no longer available.");
            }

            if (!variantRow) {
              const allVars = await tx
                .select()
                .from(productVariants)
                .where(
                  and(
                    eq(productVariants.productId, productRow.id),
                    eq(productVariants.storeId, store.id),
                    eq(productVariants.isActive, true),
                  ),
                );
              const wantSize = String(reqItem.size || "").trim().toLowerCase();
              const wantColor = String(reqItem.color || "").trim().toLowerCase();
              if ((wantSize || wantColor) && allVars.length > 0) {
                variantRow =
                  allVars.find((v) => {
                    const opts = (v.options || {}) as Record<string, string>;
                    const titleLower = String(v.title || "").toLowerCase();
                    const sizeMatch =
                      !wantSize ||
                      String(opts.Size || opts.size || "").toLowerCase() === wantSize ||
                      titleLower.includes(wantSize);
                    const colorMatch =
                      !wantColor ||
                      String(opts.Color || opts.color || "").toLowerCase() === wantColor ||
                      titleLower.includes(wantColor);
                    return sizeMatch && colorMatch;
                  }) || allVars[0];
              } else {
                variantRow = allVars[0];
              }
            }
          } else {
            throw new BadRequestException("Each checkout item must specify a productId, variantId, sku, or slug.");
          }

          if (!productRow) {
            throw new BadRequestException("Product could not be resolved for this store.");
          }

          out.push({
            productId: productRow.id,
            variantId: variantRow?.id || null,
            title: productRow.title,
            sku: variantRow?.sku || productRow.skuPrefix || "",
            variantLabel: variantRow?.title || "Default",
            quantity: reqItem.quantity,
            unitPriceMinor: Number(variantRow?.priceMinor || productRow.basePriceMinor || 0),
            unitCostMinor: Number(variantRow?.costMinor || productRow.costTotalMinor || 0),
            weightGrams: Number(variantRow?.weightGrams || productRow.weightGrams || 0),
          });
        }
        return out;
      },
      store.id,
    );

    // Shipping rates and thresholds are in the store's currency, and so is this subtotal.
    const pricing = await this.dbService.withTenant(
      workspace.id,
      (tx) =>
        loadPricing(tx, {
          store,
          workspace,
          query: { marketId: input.marketId, countryCode: (input.countryCode || store.countryCode || "").toUpperCase() || undefined },
          shipping: true,
          customerToken: customerTokenOf(req?.headers),
          crypto: this.crypto,
        }),
      store.id,
    );
    const pricedItems = priceLines(pricing, resolvedItems).map((i) => ({ ...i, unitCostMinor: convertAmount(pricing, i.unitCostMinor) }));
    const subtotalMinor = toBaseAmount(pricing, pricedItems.reduce((s, i) => s + i.unitPriceMinor * i.quantity, 0));
    const weightGrams = resolvedItems.reduce((s, i) => s + i.weightGrams * i.quantity, 0);

    // Shipping zones (if the store has any), else the store's flat delivery fee.
    // Signed-in storefront customers get the order linked to their account.
    const quote = await this.dbService.withTenant(
      workspace.id,
      (tx) =>
        quoteStoreShipping(tx, store.id, {
          countryCode: input.countryCode || store.countryCode || "",
          city: input.city,
          subtotalMinor,
          weightGrams,
        }),
      store.id,
    );
    let shippingMinor: number;
    let shippingRateName = "";
    try {
      const picked = pickShippingOption(quote, input.shippingRateId);
      if (picked) {
        if (input.paymentMethod === "cod" && !picked.codAvailable) {
          throw new Error(`Cash on delivery is not available for "${picked.name}". Please choose another payment method.`);
        }
        shippingMinor = picked.priceMinor;
        shippingRateName = picked.name;
      } else {
        shippingMinor = this.resolveStoreShippingMinor(store, subtotalMinor);
      }
    } catch (err) {
      throw new BadRequestException(err instanceof Error ? err.message : "Shipping is not available for this address.");
    }

    const cleanSource = input.sourceChannel
      ? `landing:${input.sourceChannel.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32)}`
      : "storefront";
    const mergedNotes = [
      input.notes,
      input.landingPageUrl ? `[Landing Page: ${input.landingPageUrl}]` : "",
    ]
      .filter(Boolean)
      .join(" ")
      .slice(0, 500);

    const placed = await this.createPublicOrderAtomic({
      workspace,
      store,
      publicSlug,
      resolvedItems: pricedItems,
      pricing,
      countryCode: input.countryCode?.toUpperCase(),
      shippingMinor: convertAmount(pricing, shippingMinor),
      shippingRateName,
      accountCustomerId: pricing.accountCustomerId,
      visitorId: input.visitorId || null,
      cartToken: input.cartToken || null,
      applyCodAdvance: true,
      tracking: input.tracking ? readTrackingContext(input.tracking, req) : null,
      couponCode: input.couponCode,
      giftCardCodes: input.giftCardCodes,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerEmail: input.customerEmail,
      addressLine1: input.addressLine1,
      addressLine2: input.addressLine2,
      city: input.city,
      postalCode: input.postalCode,
      paymentMethod: input.paymentMethod,
      paymentProvider: input.paymentProvider || null,
      paymentReference: input.paymentReference,
      notes: mergedNotes,
      idempotencyKey: input.idempotencyKey,
      sourceTag: cleanSource,
      utm: input.utm,
    });
    // Last step of the store's own funnel. The order stands whether or not it could be counted.
    const { ip, userAgent } = readTrackingContext({}, req);
    const visitorId = VISITOR_ID_RX.test(input.visitorId || "") ? input.visitorId : "";
    await this.dbService
      .withTenant(
        workspace.id,
        (tx) => recordVisit(tx, { workspaceId: workspace.id, storeId: store.id }, { visitorId, ip, userAgent }, "order", pricedItems.map((i) => i.productId || "")),
        store.id,
      )
      .catch(() => {});
    return placed;
  }

  @Get("public/pay/:token")
  @PublicRoute()
  async getPublicCheckoutLink(@Param("token") token: string) {
    return this.dbService.withPlatformScope(async (tx) => {
      const [row] = await tx
        .select({
          link: checkoutLinks,
          store: stores,
          workspace: workspaces,
        })
        .from(checkoutLinks)
        .innerJoin(stores, eq(checkoutLinks.storeId, stores.id))
        .innerJoin(workspaces, eq(checkoutLinks.workspaceId, workspaces.id))
        .where(eq(checkoutLinks.token, token.trim()))
        .limit(1);

      if (!row || row.store.status !== "active" || row.workspace.status !== "active") {
        throw new NotFoundException("Checkout link not found.");
      }

      const link = row.link;
      const isExpired = Boolean(link.expiresAt && link.expiresAt.getTime() < Date.now());
      const isExhausted = link.usedCount >= link.maxUses;
      const effectiveStatus =
        link.status !== "active"
          ? link.status
          : isExpired
            ? "expired"
            : isExhausted
              ? "completed"
              : "active";

      const subtotalMinor = (link.items || []).reduce(
        (sum, it) => sum + Number(it.unitPriceMinor || 0) * Number(it.quantity || 1),
        0,
      );

      let discountMinor = 0;
      if (link.couponCode) {
        const [coupon] = await tx
          .select()
          .from(discountCoupons)
          .where(and(eq(discountCoupons.storeId, row.store.id), eq(discountCoupons.code, link.couponCode.toUpperCase())))
          .limit(1);
        if (coupon) {
          const evalRes = calculateCouponDiscount(coupon, subtotalMinor);
          if (evalRes.valid) discountMinor = evalRes.discountMinor;
        }
      }
      // Draft-order invoices carry a merchant discount on top of any coupon.
      const [draft] = await tx
        .select({ discountMinor: draftOrders.discountMinor, draftNumber: draftOrders.draftNumber, status: draftOrders.status })
        .from(draftOrders)
        .where(eq(draftOrders.checkoutLinkId, link.id))
        .limit(1);
      if (draft) discountMinor = Math.min(subtotalMinor, discountMinor + Number(draft.discountMinor || 0));

      return {
        success: true,
        link: {
          token: link.token,
          title: link.title,
          status: effectiveStatus,
          items: link.items || [],
          couponCode: link.couponCode,
          subtotalMinor,
          discountMinor,
          shippingMinor: Number(link.shippingMinor || 0),
          totalMinor: Math.max(0, subtotalMinor - discountMinor + Number(link.shippingMinor || 0)),
          currencyCode: link.currencyCode || row.store.currencyCode,
          paymentMethods: await this.linkPaymentMethods(tx, row.store, link.paymentMethods || ["cod", "bank_transfer", "card"]),
          prefill: {
            customerName: link.customerName,
            customerPhone: link.customerPhone,
            customerEmail: link.customerEmail,
            customerCity: link.customerCity,
          },
          notes: link.notes,
          expiresAt: link.expiresAt,
          ...(draft ? { draftNumber: draft.draftNumber } : {}),
        },
        store: {
          name: row.store.name,
          workspaceName: row.workspace.name,
          publicSlug: getStorePublicSlug(row.store, row.workspace),
          logoUrl: row.store.logoUrl || row.workspace.logoUrl || "/brand-mark.svg",
          currencyCode: row.store.currencyCode,
        },
      };
    });
  }

  @Post("public/pay/:token/complete")
  @PublicRoute()
  async completePublicCheckoutLink(
    @Param("token") token: string,
    @Body() rawBody: unknown,
  ) {
    const input = CompleteCheckoutLinkSchema.parse(rawBody);
    const linkRow = await this.dbService.withPlatformScope(async (tx) => {
      const [row] = await tx
        .select({
          link: checkoutLinks,
          store: stores,
          workspace: workspaces,
        })
        .from(checkoutLinks)
        .innerJoin(stores, eq(checkoutLinks.storeId, stores.id))
        .innerJoin(workspaces, eq(checkoutLinks.workspaceId, workspaces.id))
        .where(eq(checkoutLinks.token, token.trim()))
        .limit(1);
      return row || null;
    });

    if (!linkRow || linkRow.store.status !== "active" || linkRow.workspace.status !== "active") {
      throw new NotFoundException("Checkout link not found.");
    }
    const { link, store, workspace } = linkRow;
    if (link.status !== "active") {
      throw new BadRequestException(`This checkout link is ${link.status}.`);
    }
    if (link.expiresAt && link.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException("This checkout link has expired.");
    }
    if (link.usedCount >= link.maxUses) {
      throw new BadRequestException("This checkout link has already been completed.");
    }
    const linkMethod = input.paymentMethod === "online" ? "card" : input.paymentMethod;
    if (link.paymentMethods?.length && !link.paymentMethods.includes(linkMethod)) {
      throw new BadRequestException(`Payment method "${input.paymentMethod}" is not enabled for this link.`);
    }

    const resolvedItems = (link.items || []).map((it) => ({
      productId: it.productId || null,
      variantId: it.variantId || null,
      title: it.title,
      sku: it.sku || "",
      variantLabel: it.variantLabel || "Default",
      quantity: Math.max(1, Number(it.quantity || 1)),
      unitPriceMinor: Math.max(0, Number(it.unitPriceMinor || 0)),
      unitCostMinor: 0,
    }));

    const draft = await this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const [row] = await tx
          .select()
          .from(draftOrders)
          .where(and(eq(draftOrders.checkoutLinkId, link.id), eq(draftOrders.storeId, store.id)))
          .limit(1);
        return row || null;
      },
      store.id,
    );
    if (draft && (draft.status === "completed" || draft.status === "cancelled")) {
      throw new BadRequestException(`This invoice is ${draft.status}.`);
    }

    return this.createPublicOrderAtomic({
      workspace,
      store,
      publicSlug: getStorePublicSlug(store, workspace),
      resolvedItems,
      shippingMinor: Number(link.shippingMinor || 0),
      manualDiscountMinor: draft ? Number(draft.discountMinor || 0) : 0,
      skipAutomaticDiscounts: Boolean(draft),
      giftCardCodes: input.giftCardCodes,
      couponCode: input.couponCode || link.couponCode || undefined,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerEmail: input.customerEmail,
      addressLine1: input.addressLine1,
      addressLine2: input.addressLine2,
      city: input.city,
      postalCode: input.postalCode,
      paymentMethod: input.paymentMethod,
      paymentProvider: input.paymentProvider || null,
      paymentReference: input.paymentReference,
      notes: [link.notes, input.notes].filter(Boolean).join(" | "),
      sourceTag: draft ? "draft_order" : "checkout_link",
      onOrderCreatedInTx: async (tx, orderId) => {
        if (draft) {
          await tx
            .update(draftOrders)
            .set({ status: "completed", orderId, completedAt: new Date(), updatedAt: new Date() })
            .where(eq(draftOrders.id, draft.id));
        }
        const nextUsed = link.usedCount + 1;
        await tx
          .update(checkoutLinks)
          .set({
            usedCount: nextUsed,
            orderId,
            status: nextUsed >= link.maxUses ? "completed" : "active",
            updatedAt: new Date(),
          })
          .where(eq(checkoutLinks.id, link.id));
      },
    });
  }

  @Get("public/track/:orderRef")
  @PublicRoute()
  async trackPublicOrder(
    @Param("orderRef") orderRef: string,
    @Query("store") storeKey = "",
  ) {
    const ref = String(orderRef || "").trim();
    // Customers type "#1001" as well as "1001", and imported orders may be saved either way.
    const bareRef = ref.replace(/^#\s*/, "").toLowerCase();
    if (!bareRef) throw new BadRequestException("Order number or tracking number is required.");

    return this.dbService.withPlatformScope(async (tx) => {
      let targetStoreId: string | null = null;
      if (storeKey.trim()) {
        const resolved = await this.resolvePublicStore(storeKey);
        targetStoreId = resolved.store.id;
      }

      const [orderJoin] = await tx
        .select({
          order: orders,
          store: stores,
          workspace: workspaces,
        })
        .from(orders)
        .innerJoin(stores, eq(orders.storeId, stores.id))
        .innerJoin(workspaces, eq(orders.workspaceId, workspaces.id))
        .where(
          and(
            eq(workspaces.status, "active"),
            targetStoreId ? eq(orders.storeId, targetStoreId) : undefined,
            or(
              sql`lower(${orders.orderNumber}) in (${bareRef}, ${`#${bareRef}`})`,
              sql`lower(${orders.courierTrackingNumber}) = ${bareRef}`,
            ),
          ),
        )
        .orderBy(desc(orders.createdAt))
        .limit(1);

      if (!orderJoin) {
        throw new NotFoundException(`No order found for reference "${ref}".`);
      }

      const { order, store, workspace } = orderJoin;
      const [items, events] = await Promise.all([
        tx
          .select({
            title: orderItems.title,
            variantLabel: orderItems.variantLabel,
            quantity: orderItems.quantity,
            unitPriceMinor: orderItems.unitPriceMinor,
            lineTotalMinor: orderItems.lineTotalMinor,
          })
          .from(orderItems)
          .where(eq(orderItems.orderId, order.id)),
        tx
          .select({
            id: shipmentEvents.id,
            status: shipmentEvents.status,
            rawStatus: shipmentEvents.rawStatus,
            location: shipmentEvents.location,
            description: shipmentEvents.description,
            occurredAt: shipmentEvents.occurredAt,
          })
          .from(shipmentEvents)
          .where(eq(shipmentEvents.orderId, order.id))
          .orderBy(asc(shipmentEvents.occurredAt)),
      ]);

      return {
        success: true,
        brand: {
          name: store.name,
          workspaceName: workspace.name,
          logoUrl: store.logoUrl || workspace.logoUrl || "/brand-mark.svg",
          publicSlug: getStorePublicSlug(store, workspace),
        },
        order: {
          orderNumber: order.orderNumber,
          placedAt: order.placedAt,
          orderStatus: order.orderStatus,
          fulfillmentStatus: order.fulfillmentStatus,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          currencyCode: order.currencyCode,
          subtotalMinor: order.subtotalMinor,
          discountMinor: order.discountMinor,
          shippingMinor: order.shippingMinor,
          totalMinor: order.totalMinor,
          codDueMinor: order.codDueMinor,
          courierProvider: order.courierProvider,
          courierTrackingNumber: order.courierTrackingNumber,
          courierNormalizedStatus: order.courierNormalizedStatus,
          customerFirstName: maskCustomerFirstName(order.shippingSnapshot?.fullName),
          destinationCity: order.shippingSnapshot?.city || "",
          deliveredAt: order.deliveredAt,
          items,
          timeline:
            events.length > 0
              ? events
              : [
                  {
                    id: "initial",
                    status: order.orderStatus,
                    rawStatus: "Order Placed",
                    location: order.shippingSnapshot?.city || "",
                    description: `Order ${order.orderNumber} received by ${store.name}.`,
                    occurredAt: order.placedAt,
                  },
                ],
        },
      };
    });
  }

  // =========================================================================
  // B. AUTHENTICATED WORKSPACE STOREFRONT HUB, COUPONS & CHECKOUT LINKS APIs
  // =========================================================================

  @Get("storefront/info")
  async getStorefrontHubInfo(@CurrentTenant() tenant: TenantContext) {
    const storeId = await this.resolveActiveStoreId(tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [[storeRow], [wsRow], [couponCount], [linkCount], [activeProducts]] = await Promise.all([
          tx.select().from(stores).where(eq(stores.id, storeId)).limit(1),
          tx.select().from(workspaces).where(eq(workspaces.id, tenant.workspaceId)).limit(1),
          tx.select({ count: sql<number>`count(*)::int` }).from(discountCoupons).where(eq(discountCoupons.storeId, storeId)),
          tx.select({ count: sql<number>`count(*)::int` }).from(checkoutLinks).where(eq(checkoutLinks.storeId, storeId)),
          tx
            .select({ count: sql<number>`count(*)::int` })
            .from(products)
            .where(and(eq(products.storeId, storeId), eq(products.status, "active"))),
        ]);

        if (!storeRow || !wsRow) throw new NotFoundException("Active store not found.");
        const publicSlug = getStorePublicSlug(storeRow, wsRow);

        const settings = (storeRow.settings || {}) as Record<string, unknown>;
        let storefrontAccessKey = String(settings.storefrontAccessKey || "").trim();
        if (!storefrontAccessKey.startsWith(STOREFRONT_KEY_PREFIX)) {
          storefrontAccessKey = generateStorefrontAccessKey();
          await tx
            .update(stores)
            .set({
              settings: sql`jsonb_set(coalesce(${stores.settings}, '{}'::jsonb), '{storefrontAccessKey}', ${JSON.stringify(storefrontAccessKey)}::jsonb, true)`,
              updatedAt: new Date(),
            })
            .where(eq(stores.id, storeId));
        }

        return {
          success: true,
          storefront: {
            storeId: storeRow.id,
            storeName: storeRow.name,
            publicSlug,
            storefrontAccessKey,
            domain: storeRow.domain,
            currencyCode: storeRow.currencyCode,
            storefrontPath: `/store/${publicSlug}`,
            trackingPath: "/track",
            activeProductsCount: Number(activeProducts?.count || 0),
            couponsCount: Number(couponCount?.count || 0),
            checkoutLinksCount: Number(linkCount?.count || 0),
          },
        };
      },
      storeId,
    );
  }

  @Post("storefront/rotate-key")
  @RequirePermissions("settings:manage")
  async rotateStorefrontKey(@CurrentTenant() tenant: TenantContext) {
    const storeId = await this.resolveActiveStoreId(tenant);
    assertStoreAllowed(tenant, storeId);
    const nextKey = generateStorefrontAccessKey();

    await this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        await tx
          .update(stores)
          .set({
            settings: sql`jsonb_set(coalesce(${stores.settings}, '{}'::jsonb), '{storefrontAccessKey}', ${JSON.stringify(nextKey)}::jsonb, true)`,
            updatedAt: new Date(),
          })
          .where(eq(stores.id, storeId));

        await this.audit.log(
          {
            workspaceId: tenant.workspaceId,
            storeId,
            actorId: tenant.userId,
            actorRole: tenant.roleSlug,
            action: "storefront.key_rotated",
            entityType: "store",
            entityId: storeId,
            newValue: { keyPrefix: `${nextKey.slice(0, 14)}...` },
            requestId: tenant.requestId,
            ipAddress: tenant.ipAddress,
          },
          tx,
        );
      },
      storeId,
    );

    return {
      success: true,
      storefrontAccessKey: nextKey,
    };
  }

  @Get("storefront/coupons")
  @RequirePermissions("orders:read")
  async listCoupons(@CurrentTenant() tenant: TenantContext) {
    const storeId = await this.resolveActiveStoreId(tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const rows = await tx
          .select()
          .from(discountCoupons)
          .where(eq(discountCoupons.storeId, storeId))
          .orderBy(desc(discountCoupons.createdAt));
        return { success: true, coupons: rows };
      },
      storeId,
    );
  }

  @Post("storefront/coupons")
  @RequirePermissions("orders:write")
  async createCoupon(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = CreateCouponSchema.parse(rawBody);
    if (input.discountType === "percentage" && input.discountValue > 100) {
      throw new BadRequestException("Percentage discount cannot exceed 100%.");
    }
    const storeId = await this.resolveActiveStoreId(tenant);
    assertStoreAllowed(tenant, storeId);

    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [existing] = await tx
          .select({ id: discountCoupons.id })
          .from(discountCoupons)
          .where(and(eq(discountCoupons.storeId, storeId), eq(discountCoupons.code, input.code)))
          .limit(1);
        if (existing) {
          throw new ConflictException(`Coupon code "${input.code}" already exists in this store.`);
        }

        if (input.isActive !== false) {
          await assertPlanRoom(tx, tenant.workspaceId, "maxActiveCoupons", { table: discountCoupons, label: "active discount codes", where: eq(discountCoupons.isActive, true) });
        }
        const [created] = await tx
          .insert(discountCoupons)
          .values({
            workspaceId: tenant.workspaceId,
            storeId,
            code: input.code,
            title: input.title || `${input.code} Promo`,
            discountType: input.discountType,
            discountValue: input.discountValue,
            minOrderMinor: input.minOrderMinor,
            maxDiscountMinor: input.maxDiscountMinor ?? null,
            usageLimit: input.usageLimit ?? null,
            isActive: input.isActive,
            expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
          })
          .returning();

        await this.audit.log(
          {
            workspaceId: tenant.workspaceId,
            storeId,
            actorId: tenant.userId,
            actorRole: tenant.roleSlug,
            action: "coupon.created",
            entityType: "discount_coupon",
            entityId: created.id,
            newValue: { code: created.code, discountType: created.discountType, discountValue: created.discountValue },
            requestId: tenant.requestId,
            ipAddress: tenant.ipAddress,
          },
          tx,
        );

        return { success: true, coupon: created };
      },
      storeId,
    );
  }

  @Patch("storefront/coupons/:id")
  @RequirePermissions("orders:write")
  async updateCoupon(
    @CurrentTenant() tenant: TenantContext,
    @Param("id") id: string,
    @Body() rawBody: unknown,
  ) {
    const input = UpdateCouponSchema.parse(rawBody);
    const storeId = await this.resolveActiveStoreId(tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        if (input.isActive) {
          await assertPlanRoom(tx, tenant.workspaceId, "maxActiveCoupons", { table: discountCoupons, label: "active discount codes", where: and(eq(discountCoupons.isActive, true), ne(discountCoupons.id, id)) });
        }
        const [updated] = await tx
          .update(discountCoupons)
          .set({
            ...(input.title !== undefined ? { title: input.title } : {}),
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
            ...(input.usageLimit !== undefined ? { usageLimit: input.usageLimit } : {}),
            ...(input.expiresAt !== undefined
              ? { expiresAt: input.expiresAt ? new Date(input.expiresAt) : null }
              : {}),
            updatedAt: new Date(),
          })
          .where(and(eq(discountCoupons.id, id), eq(discountCoupons.storeId, storeId)))
          .returning();
        if (!updated) throw new NotFoundException("Coupon not found.");
        return { success: true, coupon: updated };
      },
      storeId,
    );
  }

  @Delete("storefront/coupons/:id")
  @RequirePermissions("orders:write")
  async deleteCoupon(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    const storeId = await this.resolveActiveStoreId(tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const deleted = await tx
          .delete(discountCoupons)
          .where(and(eq(discountCoupons.id, id), eq(discountCoupons.storeId, storeId)))
          .returning({ id: discountCoupons.id });
        if (!deleted.length) throw new NotFoundException("Coupon not found.");
        return { success: true, deleted: true };
      },
      storeId,
    );
  }

  @Get("storefront/checkout-links")
  @RequirePermissions("orders:read")
  async listCheckoutLinks(@CurrentTenant() tenant: TenantContext) {
    const storeId = await this.resolveActiveStoreId(tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const rows = await tx
          .select()
          .from(checkoutLinks)
          .where(eq(checkoutLinks.storeId, storeId))
          .orderBy(desc(checkoutLinks.createdAt))
          .limit(100);
        return {
          success: true,
          links: rows.map((l) => ({ ...l, sharePath: `/pay/${l.token}` })),
        };
      },
      storeId,
    );
  }

  @Post("storefront/checkout-links")
  @RequirePermissions("orders:write")
  async createCheckoutLink(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = CreateCheckoutLinkSchema.parse(rawBody);
    const storeId = await this.resolveActiveStoreId(tenant);
    assertStoreAllowed(tenant, storeId);

    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [storeRow] = await tx.select().from(stores).where(eq(stores.id, storeId)).limit(1);
        const token = `pay_${randomBytes(9).toString("base64url")}`;
        const expiresAt = input.expiresInDays
          ? new Date(Date.now() + input.expiresInDays * 86400 * 1000)
          : null;

        const [created] = await tx
          .insert(checkoutLinks)
          .values({
            workspaceId: tenant.workspaceId,
            storeId,
            token,
            title: input.title,
            items: input.items,
            couponCode: input.couponCode ? input.couponCode.trim().toUpperCase() : null,
            shippingMinor: input.shippingMinor,
            currencyCode: storeRow?.currencyCode || tenant.storeCurrency || tenant.defaultCurrency,
            paymentMethods: input.paymentMethods,
            customerName: input.customerName,
            customerPhone: input.customerPhone,
            customerEmail: input.customerEmail,
            customerCity: input.customerCity,
            notes: input.notes,
            maxUses: input.maxUses,
            expiresAt,
            createdBy: tenant.userId,
          })
          .returning();

        await this.audit.log(
          {
            workspaceId: tenant.workspaceId,
            storeId,
            actorId: tenant.userId,
            actorRole: tenant.roleSlug,
            action: "checkout_link.created",
            entityType: "checkout_link",
            entityId: created.id,
            newValue: { token: created.token, title: created.title, itemsCount: input.items.length },
            requestId: tenant.requestId,
            ipAddress: tenant.ipAddress,
          },
          tx,
        );

        return {
          success: true,
          link: { ...created, sharePath: `/pay/${created.token}` },
        };
      },
      storeId,
    );
  }

  @Patch("storefront/checkout-links/:id")
  @RequirePermissions("orders:write")
  async toggleCheckoutLink(
    @CurrentTenant() tenant: TenantContext,
    @Param("id") id: string,
    @Body() body: { status?: "active" | "disabled" },
  ) {
    const storeId = await this.resolveActiveStoreId(tenant);
    const nextStatus = body?.status === "disabled" ? "disabled" : "active";
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [updated] = await tx
          .update(checkoutLinks)
          .set({ status: nextStatus, updatedAt: new Date() })
          .where(and(eq(checkoutLinks.id, id), eq(checkoutLinks.storeId, storeId)))
          .returning();
        if (!updated) throw new NotFoundException("Checkout link not found.");
        return { success: true, link: { ...updated, sharePath: `/pay/${updated.token}` } };
      },
      storeId,
    );
  }
}
