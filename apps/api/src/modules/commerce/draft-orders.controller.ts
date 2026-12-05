import { randomBytes } from "node:crypto";
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Optional,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { AuditService } from "../../common/audit.service";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { RequirePermissions } from "../../common/decorators/permissions.decorator";
import { getEnv } from "../../config/env";
import { DatabaseService } from "../../db";
import { checkoutLinks, customers, draftOrders, products, productVariants, stores, workspaces } from "../../db/schema";
import type { DraftOrderItem } from "../../db/schema/commerce";
import { StorefrontController } from "../storefront/storefront.controller";
import { computeDraftTotals, formatMoneyMinor, lineItemsHtml } from "./commerce-engine";
import { assertUuid, resolveActiveStoreId, Tx } from "./commerce-data";
import { EmailTemplatesService } from "./email-templates.service";

const ItemSchema = z.object({
  productId: z.string().uuid().nullable().optional(),
  variantId: z.string().uuid().nullable().optional(),
  title: z.string().trim().max(200).optional(),
  quantity: z.coerce.number().int().min(1).max(1000),
  unitPriceMinor: z.coerce.number().int().min(0).optional(),
});

const DraftSchema = z.object({
  customerId: z.string().uuid().nullable().optional(),
  customerName: z.string().trim().max(120).optional().default(""),
  customerPhone: z.string().trim().max(40).optional().default(""),
  customerEmail: z.string().trim().max(160).optional().default(""),
  shippingAddress: z
    .object({
      line1: z.string().trim().max(260).optional().default(""),
      line2: z.string().trim().max(160).optional().default(""),
      city: z.string().trim().max(80).optional().default(""),
      postalCode: z.string().trim().max(24).optional().default(""),
    })
    .optional()
    .default({}),
  items: z.array(ItemSchema).min(1, "Add at least one product.").max(100),
  discountType: z.enum(["none", "percentage", "fixed"]).default("none"),
  discountValue: z.coerce.number().int().min(0).default(0),
  discountReason: z.string().trim().max(200).optional().default(""),
  shippingMinor: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(1000).optional().default(""),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional().default([]),
});

const CompleteSchema = z.object({
  paymentMethod: z.enum(["cod", "bank_transfer", "card"]).default("cod"),
  paymentReference: z.string().trim().max(120).optional(),
});

@Controller("api/v1")
export class DraftOrdersController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly audit: AuditService,
    private readonly storefront: StorefrontController,
    @Optional() private readonly emails?: EmailTemplatesService,
  ) {}

  /** Server-side pricing: catalog items always use the current catalog price unless overridden. */
  private async resolveItems(tx: Tx, storeId: string, raw: z.infer<typeof ItemSchema>[]): Promise<DraftOrderItem[]> {
    const variantIds = raw.map((i) => i.variantId).filter(Boolean) as string[];
    const productIds = raw.map((i) => i.productId).filter(Boolean) as string[];
    const [vars, prods] = await Promise.all([
      variantIds.length ? tx.select().from(productVariants).where(and(eq(productVariants.storeId, storeId), inArray(productVariants.id, variantIds))) : [],
      productIds.length ? tx.select().from(products).where(and(eq(products.storeId, storeId), inArray(products.id, productIds))) : [],
    ]);
    const varById = new Map<string, any>(vars.map((v: any) => [v.id, v]));
    const prodById = new Map<string, any>(prods.map((p: any) => [p.id, p]));
    const missingProdIds = vars.map((v: any) => v.productId).filter((id: string) => !prodById.has(id));
    if (missingProdIds.length) {
      const more = await tx.select().from(products).where(and(eq(products.storeId, storeId), inArray(products.id, missingProdIds)));
      for (const p of more) prodById.set(p.id, p);
    }
    return raw.map((i) => {
      const v = i.variantId ? varById.get(i.variantId) : undefined;
      if (i.variantId && !v) throw new BadRequestException("A selected variant does not belong to this store.");
      const p = prodById.get(v?.productId || i.productId || "");
      if ((i.productId || i.variantId) && !p) throw new BadRequestException("A selected product does not belong to this store.");
      if (!p) {
        if (!i.title || i.unitPriceMinor === undefined) throw new BadRequestException("Custom items need a title and a price.");
        return { productId: null, variantId: null, title: i.title, quantity: i.quantity, unitPriceMinor: i.unitPriceMinor, isCustom: true, variantLabel: "Default", sku: "" };
      }
      return {
        productId: p.id,
        variantId: v?.id || null,
        title: p.title,
        sku: v?.sku || p.skuPrefix || "",
        variantLabel: v?.title || "Default",
        quantity: i.quantity,
        unitPriceMinor: i.unitPriceMinor ?? Number(v?.priceMinor || p.basePriceMinor || 0),
        imageUrl: v?.imageUrl || (p.mediaUrls || [])[0] || null,
        isCustom: false,
      };
    });
  }

  private buildRow(input: z.infer<typeof DraftSchema>, items: DraftOrderItem[]) {
    if (input.discountType === "percentage" && input.discountValue > 100) throw new BadRequestException("Percentage discount cannot exceed 100%.");
    const totals = computeDraftTotals({ items, discountType: input.discountType, discountValue: input.discountValue, shippingMinor: input.shippingMinor });
    return {
      customerId: input.customerId || null,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerEmail: input.customerEmail.toLowerCase(),
      shippingAddress: input.shippingAddress,
      items,
      discountType: input.discountType,
      discountValue: input.discountValue,
      discountReason: input.discountReason,
      notes: input.notes,
      tags: input.tags,
      ...totals,
    };
  }

  private async prefillFromCustomer(tx: Tx, storeId: string, input: z.infer<typeof DraftSchema>) {
    if (!input.customerId) return input;
    const [c] = await tx.select().from(customers).where(and(eq(customers.id, input.customerId), eq(customers.storeId, storeId))).limit(1);
    if (!c) throw new BadRequestException("Customer not found in this store.");
    return {
      ...input,
      customerName: input.customerName || c.fullName || "",
      customerPhone: input.customerPhone || c.phone || "",
      customerEmail: input.customerEmail || c.email || "",
      shippingAddress: { ...input.shippingAddress, city: input.shippingAddress.city || c.city || "" },
    };
  }

  @Get("draft-orders")
  @RequirePermissions("orders:read")
  async list(@CurrentTenant() tenant: TenantContext, @Query("status") status = "") {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const conds = [eq(draftOrders.storeId, storeId)];
        if (["open", "invoice_sent", "completed", "cancelled"].includes(status)) conds.push(eq(draftOrders.status, status));
        const rows = await tx.select().from(draftOrders).where(and(...conds)).orderBy(desc(draftOrders.createdAt)).limit(500);
        const linkIds = rows.map((r) => r.checkoutLinkId).filter(Boolean) as string[];
        const links = linkIds.length ? await tx.select({ id: checkoutLinks.id, token: checkoutLinks.token }).from(checkoutLinks).where(inArray(checkoutLinks.id, linkIds)) : [];
        const tokenById = new Map(links.map((l) => [l.id, l.token]));
        return {
          success: true,
          draftOrders: rows.map((r) => ({ ...r, invoicePath: r.checkoutLinkId && tokenById.get(r.checkoutLinkId) ? `/pay/${tokenById.get(r.checkoutLinkId)}` : null })),
        };
      },
      storeId,
    );
  }

  @Get("draft-orders/:id")
  @RequirePermissions("orders:read")
  async getOne(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "draft order id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [row] = await tx.select().from(draftOrders).where(and(eq(draftOrders.id, id), eq(draftOrders.storeId, storeId))).limit(1);
        if (!row) throw new NotFoundException("Draft order not found.");
        let invoicePath: string | null = null;
        if (row.checkoutLinkId) {
          const [l] = await tx.select({ token: checkoutLinks.token }).from(checkoutLinks).where(eq(checkoutLinks.id, row.checkoutLinkId)).limit(1);
          if (l) invoicePath = `/pay/${l.token}`;
        }
        return { success: true, draftOrder: { ...row, invoicePath } };
      },
      storeId,
    );
  }

  @Post("draft-orders")
  @RequirePermissions("orders:write")
  async create(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const parsed = DraftSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const input = await this.prefillFromCustomer(tx, storeId, parsed);
        const items = await this.resolveItems(tx, storeId, input.items);
        const [store] = await tx.select({ currencyCode: stores.currencyCode }).from(stores).where(eq(stores.id, storeId)).limit(1);
        // Sequential, human-friendly numbers per store (#D1001, #D1002 ...).
        const [{ next }] = await tx
          .select({ next: sql<number>`coalesce(max(nullif(regexp_replace(${draftOrders.draftNumber}, '\\D', '', 'g'), '')::int), 1000) + 1` })
          .from(draftOrders)
          .where(eq(draftOrders.storeId, storeId));
        const [created] = await tx
          .insert(draftOrders)
          .values({
            workspaceId: tenant.workspaceId,
            storeId,
            draftNumber: `D${next}`,
            currencyCode: store?.currencyCode || tenant.storeCurrency || tenant.defaultCurrency,
            createdBy: tenant.userId,
            ...this.buildRow(input, items),
          })
          .returning();
        await this.audit.log(
          {
            workspaceId: tenant.workspaceId,
            storeId,
            actorId: tenant.userId,
            actorRole: tenant.roleSlug,
            action: "draft_order.created",
            entityType: "draft_order",
            entityId: created.id,
            newValue: { draftNumber: created.draftNumber, totalMinor: created.totalMinor },
            requestId: tenant.requestId,
            ipAddress: tenant.ipAddress,
          },
          tx,
        );
        return { success: true, draftOrder: created };
      },
      storeId,
    );
  }

  @Patch("draft-orders/:id")
  @RequirePermissions("orders:write")
  async update(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "draft order id");
    const parsed = DraftSchema.parse(rawBody);
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [existing] = await tx.select().from(draftOrders).where(and(eq(draftOrders.id, id), eq(draftOrders.storeId, storeId))).limit(1);
        if (!existing) throw new NotFoundException("Draft order not found.");
        if (existing.status === "completed" || existing.status === "cancelled") throw new BadRequestException(`A ${existing.status} draft can't be edited.`);
        const input = await this.prefillFromCustomer(tx, storeId, parsed);
        const items = await this.resolveItems(tx, storeId, input.items);
        const row = this.buildRow(input, items);
        const [updated] = await tx.update(draftOrders).set({ ...row, updatedAt: new Date() }).where(eq(draftOrders.id, id)).returning();
        // Keep a previously-sent invoice link in sync with the edited draft.
        if (existing.checkoutLinkId) await this.syncLink(tx, updated);
        return { success: true, draftOrder: updated };
      },
      storeId,
    );
  }

  @Delete("draft-orders/:id")
  @RequirePermissions("orders:write")
  async cancel(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "draft order id");
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [existing] = await tx.select().from(draftOrders).where(and(eq(draftOrders.id, id), eq(draftOrders.storeId, storeId))).limit(1);
        if (!existing) throw new NotFoundException("Draft order not found.");
        if (existing.status === "completed") throw new BadRequestException("A completed draft can't be cancelled; cancel the order instead.");
        await tx.update(draftOrders).set({ status: "cancelled", updatedAt: new Date() }).where(eq(draftOrders.id, id));
        if (existing.checkoutLinkId) {
          await tx.update(checkoutLinks).set({ status: "disabled", updatedAt: new Date() }).where(eq(checkoutLinks.id, existing.checkoutLinkId));
        }
        return { success: true };
      },
      storeId,
    );
  }

  private async syncLink(tx: Tx, draft: typeof draftOrders.$inferSelect) {
    const values = {
      title: `Invoice ${draft.draftNumber}`,
      items: draft.items.map((i) => ({
        productId: i.productId || undefined,
        variantId: i.variantId || undefined,
        title: i.title,
        sku: i.sku || "",
        variantLabel: i.variantLabel || "Default",
        quantity: i.quantity,
        unitPriceMinor: i.unitPriceMinor,
        imageUrl: i.imageUrl || null,
      })),
      shippingMinor: draft.shippingMinor,
      currencyCode: draft.currencyCode,
      customerName: draft.customerName,
      customerPhone: draft.customerPhone,
      customerEmail: draft.customerEmail,
      customerCity: draft.shippingAddress?.city || "",
      notes: draft.notes,
      updatedAt: new Date(),
    };
    if (draft.checkoutLinkId) {
      await tx.update(checkoutLinks).set({ ...values, status: "active" }).where(eq(checkoutLinks.id, draft.checkoutLinkId));
      const [l] = await tx.select().from(checkoutLinks).where(eq(checkoutLinks.id, draft.checkoutLinkId)).limit(1);
      return l;
    }
    const [created] = await tx
      .insert(checkoutLinks)
      .values({
        workspaceId: draft.workspaceId,
        storeId: draft.storeId,
        token: `pay_${randomBytes(9).toString("base64url")}`,
        maxUses: 1,
        expiresAt: new Date(Date.now() + 30 * 86400 * 1000),
        createdBy: draft.createdBy,
        ...values,
      })
      .returning();
    await tx.update(draftOrders).set({ checkoutLinkId: created.id }).where(eq(draftOrders.id, draft.id));
    return created;
  }

  /** Creates/refreshes the payment link and (optionally) emails the invoice. */
  @Post("draft-orders/:id/send-invoice")
  @RequirePermissions("orders:write")
  async sendInvoice(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "draft order id");
    const input = z
      .object({
        to: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().email().max(160).optional()),
        customMessage: z.string().trim().max(1000).optional().default(""),
        sendEmail: z.boolean().optional().default(true),
      })
      .parse(rawBody || {});
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const { draft, link } = await this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [d] = await tx.select().from(draftOrders).where(and(eq(draftOrders.id, id), eq(draftOrders.storeId, storeId))).limit(1);
        if (!d) throw new NotFoundException("Draft order not found.");
        if (d.status === "completed" || d.status === "cancelled") throw new BadRequestException(`This draft is ${d.status}.`);
        const l = await this.syncLink(tx, d);
        const [updated] = await tx
          .update(draftOrders)
          .set({ status: "invoice_sent", invoiceSentAt: new Date(), updatedAt: new Date() })
          .where(eq(draftOrders.id, id))
          .returning();
        return { draft: updated, link: l };
      },
      storeId,
    );

    const invoicePath = `/pay/${link.token}`;
    const invoiceUrl = `${getEnv().APP_BASE_URL.replace(/\/+$/, "")}${invoicePath}`;
    let email: { sent: boolean; reason?: string } = { sent: false, reason: "Email not requested." };
    const to = input.to || draft.customerEmail;
    if (input.sendEmail && to && this.emails) {
      const ctx = await this.emails.storeVariables(tenant.workspaceId, storeId);
      email = await this.emails.sendEvent({
        workspaceId: tenant.workspaceId,
        storeId,
        eventKey: "draft_order_invoice",
        to,
        variables: {
          ...(ctx?.vars || {}),
          customer_name: draft.customerName || "there",
          draft_number: draft.draftNumber,
          order_total: formatMoneyMinor(draft.totalMinor, draft.currencyCode),
          invoice_url: invoiceUrl,
          custom_message: input.customMessage || "Please use the link below to review and complete your order.",
          line_items_html: lineItemsHtml(
            draft.items.map((i) => ({ title: i.title, variantLabel: i.variantLabel, quantity: i.quantity, lineTotalMinor: i.unitPriceMinor * i.quantity })),
            draft.currencyCode,
          ),
        },
      });
    } else if (input.sendEmail && !to) {
      email = { sent: false, reason: "No customer email on this draft — share the link instead." };
    }
    return { success: true, draftOrder: { ...draft, invoicePath }, invoiceUrl, invoicePath, email };
  }

  /** Converts the draft straight into a real order (e.g. paid over the phone / in person). */
  @Post("draft-orders/:id/complete")
  @RequirePermissions("orders:write")
  async complete(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "draft order id");
    const input = CompleteSchema.parse(rawBody || {});
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    const ctx = await this.dbService.withTenant(
      tenant.workspaceId,
      async (tx) => {
        const [d] = await tx.select().from(draftOrders).where(and(eq(draftOrders.id, id), eq(draftOrders.storeId, storeId))).limit(1);
        if (!d) throw new NotFoundException("Draft order not found.");
        if (d.status === "completed" || d.status === "cancelled") throw new BadRequestException(`This draft is ${d.status}.`);
        const [store] = await tx.select().from(stores).where(eq(stores.id, storeId)).limit(1);
        const [workspace] = await tx.select().from(workspaces).where(eq(workspaces.id, tenant.workspaceId)).limit(1);
        const variantIds = d.items.map((i) => i.variantId).filter(Boolean) as string[];
        const costs = variantIds.length
          ? await tx.select({ id: productVariants.id, costMinor: productVariants.costMinor }).from(productVariants).where(inArray(productVariants.id, variantIds))
          : [];
        return { d, store, workspace, costById: new Map(costs.map((c) => [c.id, Number(c.costMinor || 0)])) };
      },
      storeId,
    );
    const { d, store, workspace, costById } = ctx;
    const addr = d.shippingAddress || {};
    const missing = [
      !d.customerName && "customer name",
      !d.customerPhone && "phone",
      !addr.line1 && "address",
      !addr.city && "city",
    ].filter(Boolean);
    if (missing.length) throw new BadRequestException(`Add the ${missing.join(", ")} before creating the order.`);

    const result = await this.storefront.createPublicOrderAtomic({
      workspace,
      store,
      trustedPayment: true,
      publicSlug: store.slug,
      resolvedItems: d.items.map((i) => ({
        productId: i.productId || null,
        variantId: i.variantId || null,
        title: i.title,
        sku: i.sku || "",
        variantLabel: i.variantLabel || "Default",
        quantity: i.quantity,
        unitPriceMinor: i.unitPriceMinor,
        unitCostMinor: i.variantId ? costById.get(i.variantId) || 0 : 0,
      })),
      shippingMinor: d.shippingMinor,
      manualDiscountMinor: d.discountMinor,
      skipAutomaticDiscounts: true,
      customerName: d.customerName,
      customerPhone: d.customerPhone,
      customerEmail: d.customerEmail || undefined,
      addressLine1: addr.line1 || "",
      addressLine2: addr.line2 || "",
      city: addr.city || "",
      postalCode: addr.postalCode || "",
      paymentMethod: input.paymentMethod,
      paymentReference: input.paymentReference,
      notes: [d.notes, d.discountReason ? `Discount: ${d.discountReason}` : ""].filter(Boolean).join(" | "),
      idempotencyKey: `draft:${d.id}`,
      sourceTag: "draft_order",
      onOrderCreatedInTx: async (tx, orderId) => {
        await tx
          .update(draftOrders)
          .set({ status: "completed", orderId, completedAt: new Date(), updatedAt: new Date() })
          .where(eq(draftOrders.id, d.id));
        if (d.checkoutLinkId) {
          await tx.update(checkoutLinks).set({ status: "completed", orderId, updatedAt: new Date() }).where(eq(checkoutLinks.id, d.checkoutLinkId));
        }
      },
    });
    await this.audit.log({
      workspaceId: tenant.workspaceId,
      storeId,
      actorId: tenant.userId,
      actorRole: tenant.roleSlug,
      action: "draft_order.completed",
      entityType: "draft_order",
      entityId: d.id,
      newValue: { orderId: result.order.id, orderNumber: result.order.orderNumber, paymentMethod: input.paymentMethod },
      requestId: tenant.requestId,
      ipAddress: tenant.ipAddress,
    });
    return { success: true, order: result.order };
  }
}
