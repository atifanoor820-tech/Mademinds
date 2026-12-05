import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
} from "@nestjs/common";
import { and, desc, eq, inArray } from "drizzle-orm";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { AuditService } from "../../common/audit.service";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { PublicRoute, RequirePermissions } from "../../common/decorators/permissions.decorator";
import { RedisService } from "../../common/redis.service";
import { DatabaseService } from "../../db";
import { automaticDiscounts, collections, discountCoupons, products, productVariants } from "../../db/schema";
import { calculateCouponDiscount, resolvePublicStoreByKey } from "../storefront/storefront.controller";
import { allocateGiftCards, giftCardUsableReason, maskGiftCardCode } from "./commerce-engine";
import { assertUuid, resolveActiveStoreId } from "./commerce-data";
import { computeCartAutomaticDiscounts, lookupGiftCards } from "./checkout-extensions";

const DiscountBase = z.object({
  title: z.string().trim().min(2, "Title is required.").max(120),
  discountKind: z.enum(["percentage", "fixed", "buy_x_get_y", "free_shipping"]),
  value: z.coerce.number().int().min(0).default(0),
  appliesTo: z.enum(["all", "collections", "products"]).default("all"),
  targetIds: z.array(z.string().uuid()).max(500).optional().default([]),
  minSubtotalMinor: z.coerce.number().int().min(0).optional().default(0),
  minQuantity: z.coerce.number().int().min(0).max(1000).optional().default(0),
  buyQuantity: z.coerce.number().int().min(0).max(100).optional().default(0),
  getQuantity: z.coerce.number().int().min(0).max(100).optional().default(0),
  getDiscountPercent: z.coerce.number().int().min(1).max(100).optional().default(100),
  maxUsesPerOrder: z.coerce.number().int().min(1).max(100).nullable().optional(),
  combinesWithCoupons: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
});

function validateDiscount(d: Partial<z.infer<typeof DiscountBase>>) {
  if (d.discountKind === "percentage" && (!d.value || d.value < 1 || d.value > 100)) {
    throw new BadRequestException("Percentage must be between 1 and 100.");
  }
  if (d.discountKind === "fixed" && (!d.value || d.value < 1)) {
    throw new BadRequestException("Fixed amount must be greater than zero.");
  }
  if (d.discountKind === "buy_x_get_y" && (!d.buyQuantity || !d.getQuantity)) {
    throw new BadRequestException("Buy X Get Y needs both a 'buy' and a 'get' quantity.");
  }
  if ((d.appliesTo === "collections" || d.appliesTo === "products") && !(d.targetIds || []).length) {
    throw new BadRequestException(`Choose at least one ${d.appliesTo === "collections" ? "collection" : "product"}.`);
  }
  if (d.startsAt && d.endsAt && new Date(d.endsAt) <= new Date(d.startsAt)) {
    throw new BadRequestException("End date must be after the start date.");
  }
}

const CartPreviewSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().uuid().optional(),
        productId: z.string().uuid().optional(),
        quantity: z.coerce.number().int().min(1).max(200),
      }),
    )
    .min(1)
    .max(50),
  couponCode: z.string().trim().max(40).optional(),
  giftCardCodes: z.array(z.string().trim().min(4).max(40)).max(5).optional().default([]),
});

@Controller("api/v1")
export class DiscountsController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly audit: AuditService,
    private readonly redis: RedisService,
  ) {}

  @Get("discounts/automatic")
  @RequirePermissions("orders:read")
  async list(@CurrentTenant() tenant: TenantContext) {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const rows = await tx.select().from(automaticDiscounts).where(eq(automaticDiscounts.storeId, storeId)).orderBy(desc(automaticDiscounts.createdAt));
        const now = Date.now();
        return {
          success: true,
          discounts: rows.map((r) => ({
            ...r,
            state: !r.isActive
              ? "paused"
              : r.startsAt && r.startsAt.getTime() > now
                ? "scheduled"
                : r.endsAt && r.endsAt.getTime() < now
                  ? "expired"
                  : "active",
          })),
        };
      },
      storeId,
    );
  }

  @Post("discounts/automatic")
  @RequirePermissions("orders:write")
  async create(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = DiscountBase.parse(rawBody);
    validateDiscount(input);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        await this.assertTargets(tx, storeId, input.appliesTo, input.targetIds);
        const [created] = await tx
          .insert(automaticDiscounts)
          .values({
            workspaceId: tenant.workspaceId,
            storeId,
            ...input,
            targetIds: input.appliesTo === "all" ? [] : input.targetIds,
            maxUsesPerOrder: input.maxUsesPerOrder ?? null,
            startsAt: input.startsAt ? new Date(input.startsAt) : null,
            endsAt: input.endsAt ? new Date(input.endsAt) : null,
          })
          .returning();
        await this.audit.log(
          {
            workspaceId: tenant.workspaceId,
            storeId,
            actorId: tenant.userId,
            actorRole: tenant.roleSlug,
            action: "automatic_discount.created",
            entityType: "automatic_discount",
            entityId: created.id,
            newValue: { title: created.title, kind: created.discountKind, value: created.value },
            requestId: tenant.requestId,
            ipAddress: tenant.ipAddress,
          },
          tx,
        );
        return { success: true, discount: created };
      },
      storeId,
    );
  }

  @Patch("discounts/automatic/:id")
  @RequirePermissions("orders:write")
  async update(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "discount id");
    const input = DiscountBase.partial().parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [existing] = await tx.select().from(automaticDiscounts).where(and(eq(automaticDiscounts.id, id), eq(automaticDiscounts.storeId, storeId))).limit(1);
        if (!existing) throw new NotFoundException("Discount not found.");
        const merged = {
          ...existing,
          ...input,
          startsAt: input.startsAt !== undefined ? input.startsAt : existing.startsAt?.toISOString() ?? null,
          endsAt: input.endsAt !== undefined ? input.endsAt : existing.endsAt?.toISOString() ?? null,
          targetIds: input.targetIds ?? (existing.targetIds as string[]),
        };
        validateDiscount(merged as any);
        if (input.appliesTo || input.targetIds) await this.assertTargets(tx, storeId, merged.appliesTo, merged.targetIds);
        const [updated] = await tx
          .update(automaticDiscounts)
          .set({
            ...{ ...input, startsAt: undefined, endsAt: undefined },
            ...(input.startsAt !== undefined ? { startsAt: input.startsAt ? new Date(input.startsAt) : null } : {}),
            ...(input.endsAt !== undefined ? { endsAt: input.endsAt ? new Date(input.endsAt) : null } : {}),
            ...(merged.appliesTo === "all" ? { targetIds: [] } : {}),
            updatedAt: new Date(),
          })
          .where(eq(automaticDiscounts.id, id))
          .returning();
        return { success: true, discount: updated };
      },
      storeId,
    );
  }

  @Delete("discounts/automatic/:id")
  @RequirePermissions("orders:write")
  async remove(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "discount id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const del = await tx.delete(automaticDiscounts).where(and(eq(automaticDiscounts.id, id), eq(automaticDiscounts.storeId, storeId))).returning({ id: automaticDiscounts.id });
        if (!del.length) throw new NotFoundException("Discount not found.");
        return { success: true };
      },
      storeId,
    );
  }

  private async assertTargets(tx: any, storeId: string, appliesTo: string, targetIds: string[]) {
    if (appliesTo === "all" || !targetIds.length) return;
    const table = appliesTo === "collections" ? collections : products;
    const rows = await tx.select({ id: table.id }).from(table).where(and(eq(table.storeId, storeId), inArray(table.id, targetIds)));
    if (rows.length !== new Set(targetIds).size) {
      throw new BadRequestException(`Some selected ${appliesTo} do not belong to this store.`);
    }
  }

  // ------------------------------------------------------------------ public
  /**
   * Prices a cart exactly the way checkout will: server-side prices, automatic
   * discounts, coupon and gift cards. Nothing is reserved or redeemed.
   */
  @Post("public/store/:storeKey/cart/preview")
  @PublicRoute()
  async cartPreview(@Param("storeKey") storeKey: string, @Body() rawBody: unknown, @Req() req: FastifyRequest) {
    const input = CartPreviewSchema.parse(rawBody);
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const limit = await this.redis.checkRateLimit("public:cart-preview", `${store.id}:${req.ip}`, 120, 60);
    if (!limit.allowed) throw new HttpException("Too many requests.", HttpStatus.TOO_MANY_REQUESTS);
    const currency = store.currencyCode || workspace.defaultCurrency;

    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const variantIds = input.items.map((i) => i.variantId).filter(Boolean) as string[];
        const [vars, prods] = await Promise.all([
          variantIds.length
            ? tx.select().from(productVariants).where(and(eq(productVariants.storeId, store.id), inArray(productVariants.id, variantIds), eq(productVariants.isActive, true)))
            : Promise.resolve([] as Array<typeof productVariants.$inferSelect>),
          tx.select().from(products).where(and(eq(products.storeId, store.id), eq(products.status, "active"))),
        ]);
        const varById = new Map(vars.map((v) => [v.id, v]));
        const prodById = new Map(prods.map((p) => [p.id, p]));

        const lines = input.items.map((i) => {
          const v = i.variantId ? varById.get(i.variantId) : undefined;
          const p = prodById.get(v?.productId || i.productId || "");
          if (!p || (i.variantId && !v)) throw new BadRequestException("One of the items in your cart is no longer available.");
          return {
            productId: p.id,
            variantId: v?.id || null,
            title: p.title,
            variantLabel: v?.title || "Default",
            quantity: i.quantity,
            unitPriceMinor: Number(v?.priceMinor || p.basePriceMinor || 0),
          };
        });
        const subtotalMinor = lines.reduce((s, l) => s + l.unitPriceMinor * l.quantity, 0);

        const auto = await computeCartAutomaticDiscounts(tx, store.id, lines);
        let automaticMinor = auto.discountMinor;
        let couponMinor = 0;
        let coupon: { code: string; valid: boolean; message: string } | null = null;
        if (input.couponCode) {
          const code = input.couponCode.trim().toUpperCase();
          const [row] = await tx.select().from(discountCoupons).where(and(eq(discountCoupons.storeId, store.id), eq(discountCoupons.code, code))).limit(1);
          if (!row) coupon = { code, valid: false, message: `Coupon "${code}" is invalid.` };
          else {
            const res = calculateCouponDiscount(row, subtotalMinor);
            if (!res.valid) coupon = { code, valid: false, message: res.reason };
            else if (auto.combinesWithCoupons || res.discountMinor > automaticMinor) {
              if (!auto.combinesWithCoupons) automaticMinor = 0;
              couponMinor = res.discountMinor;
              coupon = { code, valid: true, message: res.label };
            } else {
              coupon = { code, valid: false, message: "A better automatic discount is already applied and can't be combined with this coupon." };
            }
          }
        }
        const discountMinor = Math.min(subtotalMinor, automaticMinor + couponMinor);
        const settings = (store.settings || {}) as Record<string, any>;
        const delivery = settings.deliverySettings || settings.delivery || {};
        const freeThreshold = Math.round(Number(delivery.freeDeliveryThreshold ?? delivery.freeShippingThreshold ?? 0) * 100);
        const flat = Math.round(Number(delivery.standardDeliveryFee ?? delivery.defaultDeliveryFee ?? 0) * 100);
        const shippingMinor = auto.freeShipping || (freeThreshold > 0 && subtotalMinor >= freeThreshold) ? 0 : flat;
        const totalMinor = Math.max(0, subtotalMinor - discountMinor + shippingMinor);

        const cards = await lookupGiftCards(tx, store.id, input.giftCardCodes);
        const giftCardResults: Array<{ maskedCode: string; valid: boolean; message: string; appliedMinor: number }> = [];
        const usable = [];
        for (const c of cards) {
          const reason = giftCardUsableReason(
            { id: c.id, code: c.code, balanceMinor: c.balanceMinor, status: c.status, expiresAt: c.expiresAt, currencyCode: c.currencyCode },
            currency,
          );
          if (reason) giftCardResults.push({ maskedCode: maskGiftCardCode(c.code), valid: false, message: reason, appliedMinor: 0 });
          else usable.push({ id: c.id, code: c.code, balanceMinor: c.balanceMinor, status: c.status, expiresAt: c.expiresAt, currencyCode: c.currencyCode });
        }
        const alloc = allocateGiftCards(usable, totalMinor);
        for (const u of usable) {
          const a = alloc.allocations.find((x) => x.id === u.id);
          giftCardResults.push({ maskedCode: maskGiftCardCode(u.code), valid: true, message: "Applied", appliedMinor: a?.amountMinor || 0 });
        }
        if (input.giftCardCodes.length > cards.length) {
          giftCardResults.push({ maskedCode: "", valid: false, message: "One or more gift card codes were not found.", appliedMinor: 0 });
        }

        return {
          success: true,
          currencyCode: currency,
          lines: lines.map((l) => ({ ...l, lineTotalMinor: l.unitPriceMinor * l.quantity })),
          subtotalMinor,
          automaticDiscounts: auto.applied.filter((a) => a.kind === "free_shipping" || automaticMinor > 0),
          automaticDiscountMinor: automaticMinor,
          coupon,
          couponDiscountMinor: couponMinor,
          discountMinor,
          shippingMinor,
          freeShipping: shippingMinor === 0,
          totalMinor,
          giftCards: giftCardResults,
          giftCardAppliedMinor: alloc.appliedMinor,
          amountDueMinor: Math.max(0, totalMinor - alloc.appliedMinor),
        };
      },
      store.id,
    );
  }
}
