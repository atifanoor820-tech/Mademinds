import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Post, Put } from "@nestjs/common";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { AuditService } from "../../common/audit.service";
import { CurrentTenant, type TenantContext } from "../../common/decorators/current-tenant.decorator";
import { RequirePermissions } from "../../common/decorators/permissions.decorator";
import { assertPlanRoom } from "../../common/plan-limits";
import { type AppDb, DatabaseService } from "../../db";
import { customerAccounts, customerGroups, customers, priceListItems, priceLists, products, productVariants } from "../../db/schema";
import { assertUuid, resolveActiveStoreId } from "../commerce/commerce-data";

const GroupSchema = z.object({ name: z.string().trim().min(1).max(80), description: z.string().trim().max(300).default("") });
const MembersSchema = z.object({ add: z.array(z.string().uuid()).max(500).default([]), remove: z.array(z.string().uuid()).max(500).default([]) });
const minor = z.coerce.number().int().min(0).max(1_000_000_000_000);
const PriceListSchema = z.object({
  name: z.string().trim().min(1).max(80),
  groupId: z.string().uuid(),
  percentOff: z.coerce.number().min(0).max(95).default(0),
  minOrderMinor: minor.default(0),
  isActive: z.boolean().default(true),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        variantId: z.string().uuid().nullable().default(null),
        minQuantity: z.coerce.number().int().min(1).max(100_000).default(1),
        priceMinor: minor.refine((n) => n > 0, "Every price must be more than zero."),
      }),
    )
    .max(2000)
    .default([]),
});

@Controller("api/v1/wholesale")
export class WholesaleController {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  private async scoped<T>(tenant: TenantContext, fn: (tx: AppDb, storeId: string) => Promise<T>) {
    const storeId = await resolveActiveStoreId(this.dbService, tenant);
    return this.dbService.withTenant(tenant.workspaceId, (tx) => fn(tx, storeId), storeId);
  }

  private log(tx: AppDb, tenant: TenantContext, storeId: string, action: string, entityId: string, newValue: Record<string, unknown>) {
    return this.audit.log(
      { workspaceId: tenant.workspaceId, storeId, actorId: tenant.userId, actorRole: tenant.roleSlug, action, entityType: action.split(".")[0], entityId, newValue, requestId: tenant.requestId, ipAddress: tenant.ipAddress },
      tx,
    );
  }

  @Get()
  @RequirePermissions("customers:read")
  list(@CurrentTenant() tenant: TenantContext) {
    return this.scoped(tenant, async (tx, storeId) => {
      const [groups, counts, lists] = await Promise.all([
        tx.select().from(customerGroups).where(eq(customerGroups.storeId, storeId)).orderBy(asc(customerGroups.name)),
        tx
          .select({ groupId: customers.groupId, count: sql<number>`count(*)::int` })
          .from(customers)
          .where(and(eq(customers.storeId, storeId), sql`${customers.groupId} IS NOT NULL`))
          .groupBy(customers.groupId),
        tx.select().from(priceLists).where(eq(priceLists.storeId, storeId)).orderBy(asc(priceLists.createdAt)),
      ]);
      const items = lists.length ? await tx.select().from(priceListItems).where(inArray(priceListItems.priceListId, lists.map((l) => l.id))) : [];
      return {
        success: true,
        groups: groups.map((g) => ({ ...g, customersCount: Number(counts.find((c) => c.groupId === g.id)?.count || 0) })),
        priceLists: lists.map((l) => ({ ...l, percentOff: Number(l.percentOff), items: items.filter((i) => i.priceListId === l.id) })),
      };
    });
  }

  @Post("groups")
  @RequirePermissions("customers:write")
  createGroup(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = GroupSchema.parse(rawBody);
    return this.scoped(tenant, async (tx, storeId) => {
      await assertPlanRoom(tx, tenant.workspaceId, "maxCustomerGroups", { table: customerGroups, label: "customer groups" });
      const [group] = await tx.insert(customerGroups).values({ ...input, workspaceId: tenant.workspaceId, storeId }).returning();
      return { success: true, group };
    });
  }

  @Put("groups/:id")
  @RequirePermissions("customers:write")
  updateGroup(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "group id");
    const input = GroupSchema.parse(rawBody);
    return this.scoped(tenant, async (tx, storeId) => {
      const [group] = await tx.update(customerGroups).set(input).where(and(eq(customerGroups.id, id), eq(customerGroups.storeId, storeId))).returning();
      if (!group) throw new NotFoundException("Group not found.");
      return { success: true, group };
    });
  }

  @Delete("groups/:id")
  @RequirePermissions("customers:write")
  removeGroup(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "group id");
    return this.scoped(tenant, async (tx, storeId) => {
      const [group] = await tx.delete(customerGroups).where(and(eq(customerGroups.id, id), eq(customerGroups.storeId, storeId))).returning();
      if (!group) throw new NotFoundException("Group not found.");
      await this.log(tx, tenant, storeId, "customer_group.deleted", id, { name: group.name });
      return { success: true };
    });
  }

  @Get("groups/:id/customers")
  @RequirePermissions("customers:read")
  members(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "group id");
    return this.scoped(tenant, async (tx, storeId) => {
      const rows = await tx
        .select({ id: customers.id, fullName: customers.fullName, email: customers.email, phone: customers.phone, accountId: customerAccounts.id })
        .from(customers)
        .leftJoin(customerAccounts, eq(customerAccounts.customerId, customers.id))
        .where(and(eq(customers.storeId, storeId), eq(customers.groupId, id)))
        .orderBy(asc(customers.fullName))
        .limit(1000);
      return { success: true, customers: rows.map(({ accountId, ...c }) => ({ ...c, hasAccount: Boolean(accountId) })) };
    });
  }

  @Post("groups/:id/customers")
  @RequirePermissions("customers:write")
  setMembers(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "group id");
    const input = MembersSchema.parse(rawBody);
    return this.scoped(tenant, async (tx, storeId) => {
      const [group] = await tx.select().from(customerGroups).where(and(eq(customerGroups.id, id), eq(customerGroups.storeId, storeId))).limit(1);
      if (!group) throw new NotFoundException("Group not found.");
      if (input.add.length) await tx.update(customers).set({ groupId: id }).where(and(eq(customers.storeId, storeId), inArray(customers.id, input.add)));
      if (input.remove.length) await tx.update(customers).set({ groupId: null }).where(and(eq(customers.storeId, storeId), eq(customers.groupId, id), inArray(customers.id, input.remove)));
      await this.log(tx, tenant, storeId, "customer_group.members_changed", id, { added: input.add.length, removed: input.remove.length });
      return { success: true };
    });
  }

  @Post("price-lists")
  @RequirePermissions("products:write")
  createList(@CurrentTenant() tenant: TenantContext, @Body() rawBody: unknown) {
    const input = PriceListSchema.parse(rawBody);
    return this.scoped(tenant, async (tx, storeId) => {
      await assertPlanRoom(tx, tenant.workspaceId, "maxPriceLists", { table: priceLists, label: "price lists" });
      return this.saveList(tx, tenant, storeId, input);
    });
  }

  @Put("price-lists/:id")
  @RequirePermissions("products:write")
  updateList(@CurrentTenant() tenant: TenantContext, @Param("id") id: string, @Body() rawBody: unknown) {
    assertUuid(id, "price list id");
    const input = PriceListSchema.parse(rawBody);
    return this.scoped(tenant, (tx, storeId) => this.saveList(tx, tenant, storeId, input, id));
  }

  private async saveList(tx: AppDb, tenant: TenantContext, storeId: string, input: z.infer<typeof PriceListSchema>, id?: string) {
    const { items, ...values } = input;
    const [group] = await tx.select({ id: customerGroups.id }).from(customerGroups).where(and(eq(customerGroups.id, input.groupId), eq(customerGroups.storeId, storeId))).limit(1);
    if (!group) throw new BadRequestException("Choose a customer group of this store.");
    const seen = new Set<string>();
    for (const i of items) {
      const key = `${i.productId}:${i.variantId}:${i.minQuantity}`;
      if (seen.has(key)) throw new BadRequestException("The same product and quantity is in the list twice.");
      seen.add(key);
    }
    const productIds = [...new Set(items.map((i) => i.productId))];
    const variantIds = [...new Set(items.map((i) => i.variantId).filter((v): v is string => Boolean(v)))];
    if (productIds.length) {
      const own = await tx.select({ id: products.id }).from(products).where(and(eq(products.storeId, storeId), inArray(products.id, productIds)));
      if (own.length !== productIds.length) throw new BadRequestException("Some products do not belong to this store.");
    }
    if (variantIds.length) {
      const own = await tx.select({ id: productVariants.id, productId: productVariants.productId }).from(productVariants).where(and(eq(productVariants.storeId, storeId), inArray(productVariants.id, variantIds)));
      if (items.some((i) => i.variantId && own.find((v) => v.id === i.variantId)?.productId !== i.productId)) throw new BadRequestException("Some variants do not belong to their product.");
    }
    const row = { ...values, percentOff: String(values.percentOff) };
    const [list] = id
      ? await tx.update(priceLists).set(row).where(and(eq(priceLists.id, id), eq(priceLists.storeId, storeId))).returning()
      : await tx.insert(priceLists).values({ ...row, workspaceId: tenant.workspaceId, storeId }).returning();
    if (!list) throw new NotFoundException("Price list not found.");
    await tx.delete(priceListItems).where(eq(priceListItems.priceListId, list.id));
    for (let i = 0; i < items.length; i += 500) {
      await tx.insert(priceListItems).values(items.slice(i, i + 500).map((it) => ({ ...it, workspaceId: tenant.workspaceId, priceListId: list.id })));
    }
    await this.log(tx, tenant, storeId, id ? "price_list.updated" : "price_list.created", list.id, { name: list.name, percentOff: values.percentOff, prices: items.length });
    return { success: true, priceList: { ...list, percentOff: Number(list.percentOff), items } };
  }

  @Delete("price-lists/:id")
  @RequirePermissions("products:write")
  removeList(@CurrentTenant() tenant: TenantContext, @Param("id") id: string) {
    assertUuid(id, "price list id");
    return this.scoped(tenant, async (tx, storeId) => {
      const [list] = await tx.delete(priceLists).where(and(eq(priceLists.id, id), eq(priceLists.storeId, storeId))).returning();
      if (!list) throw new NotFoundException("Price list not found.");
      await this.log(tx, tenant, storeId, "price_list.deleted", id, { name: list.name });
      return { success: true };
    });
  }
}
