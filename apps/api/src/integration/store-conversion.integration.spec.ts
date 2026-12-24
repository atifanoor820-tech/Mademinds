import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { eq, sql } from "drizzle-orm";
import { inventoryLevels, inventoryLocations, products, productVariants, shippingZones, storefrontVisits } from "../db/schema";
import { GrowthMaintenanceService } from "../modules/growth/maintenance.service";
import { authHeaders, createTestApp, parseJsonBody, registerTenant, RegisteredTenant, TestAppContext } from "./test-harness";

const PHONE = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36";
const LAPTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36";
let ctx: TestAppContext;
let tenant: RegisteredTenant;
let shirt = "";

const call = async (method: "GET" | "POST" | "PATCH", url: string, body?: unknown, headers?: Record<string, string>) => {
  const res = await ctx.app.inject({
    method,
    url: `/api/v1/${url}`,
    headers: headers || authHeaders(tenant.cookie, ctx.origin, { "x-workspace-id": tenant.workspaceId }),
    ...(method === "GET" ? {} : { payload: JSON.stringify(body ?? {}) }),
  });
  return { status: res.statusCode, body: parseJsonBody(res) as Record<string, any> };
};
const shop = (path: string, body: unknown, userAgent = PHONE) => call("POST", `public/store/${tenant.storeId}/${path}`, body, { "content-type": "application/json", "user-agent": userAgent });
const store = async () => (await call("GET", `public/store/${tenant.storeId}/bootstrap`, undefined, {})).body;
const inTenant = (fn: (tx: any) => Promise<any>): Promise<any> => ctx.db.withTenant(tenant.workspaceId, fn, tenant.storeId);

before(async () => {
  ctx = await createTestApp();
  tenant = await registerTenant(ctx, "conversion");
  await inTenant(async (tx) => {
    let [loc] = await tx.select().from(inventoryLocations).where(eq(inventoryLocations.storeId, tenant.storeId)).limit(1);
    if (!loc) [loc] = await tx.insert(inventoryLocations).values({ workspaceId: tenant.workspaceId, storeId: tenant.storeId, name: "Main", isDefault: true }).returning();
    const [p] = await tx.insert(products).values({ workspaceId: tenant.workspaceId, storeId: tenant.storeId, title: "Shirt", slug: "shirt", status: "active", basePriceMinor: 200000, currencyCode: "PKR" }).returning();
    const [v] = await tx.insert(productVariants).values({ workspaceId: tenant.workspaceId, storeId: tenant.storeId, productId: p.id, sku: "SHIRT-1", title: "Default", priceMinor: 200000, isActive: true }).returning();
    await tx.insert(inventoryLevels).values({ workspaceId: tenant.workspaceId, storeId: tenant.storeId, variantId: v.id, locationId: loc.id, onHand: 50 });
    shirt = p.id;
  });
});
after(async () => ctx.app.close());

test("the store counts how far shoppers get, up to the order", async () => {
  const buyer = "visitor-one-0000000001";
  for (const [step, productIds] of [["visit", []], ["visit", []], ["product", [shirt]], ["product", [shirt]], ["cart", [shirt]], ["checkout", [shirt]]] as const) {
    const res = await shop("visit", { step, productIds, visitorId: buyer });
    assert.equal(res.status, 200, JSON.stringify(res.body));
  }
  await shop("visit", { step: "visit" }, LAPTOP);
  await shop("visit", { step: "product", productIds: [shirt] }, LAPTOP);
  assert.equal((await shop("visit", { step: "visit" }, "Googlebot/2.1")).body.recorded, false);
  assert.equal((await shop("visit", { step: "product", productIds: ["00000000-0000-4000-8000-000000000000"] })).body.recorded, false, "a product of nobody");
  assert.equal((await shop("visit", { step: "order" })).status, 400, "orders cannot be claimed from outside");

  const order = await shop("checkout", { items: [{ productId: shirt, quantity: 1 }], customerName: "Ali Raza", customerPhone: "03001234567", addressLine1: "House 1, Street 2", city: "Lahore", countryCode: "PK", paymentMethod: "cod", visitorId: buyer });
  assert.equal(order.status, 201, JSON.stringify(order.body));

  const report = (await call("GET", "analytics/reports?period=30")).body.reports.storeFunnel;
  assert.deepEqual(report.steps.map((s: any) => [s.step, s.count]), [["visit", 2], ["product", 2], ["cart", 1], ["checkout", 1], ["order", 1]]);
  assert.equal(report.conversionPct, 50);
  assert.deepEqual(report.devices.map((d: any) => [d.device, d.visit, d.order]), [["mobile", 1, 1], ["desktop", 1, 0]]);
  assert.deepEqual(report.products.map((p: any) => [p.title, p.views, p.carts, p.orders]), [["Shirt", 2, 1, 1]]);
  const sessions = (await call("GET", "events?days=7")).body.summary.analytics.sessions;
  assert.deepEqual([sessions.uniqueSessions, sessions.viewSessions, sessions.cartSessions, sessions.purchaseSessions], [2, 2, 1, 1]);

  const other = await registerTenant(ctx, "conversion-b");
  const theirs = await call("GET", "analytics/reports?period=30", undefined, authHeaders(other.cookie, ctx.origin, { "x-workspace-id": other.workspaceId }));
  assert.equal(theirs.body.reports.storeFunnel.steps[0].count, 0);

  await inTenant((tx) => tx.execute(sql`UPDATE storefront_visits SET created_at = now() - interval '500 days' WHERE step = 'visit'`));
  await ctx.app.get(GrowthMaintenanceService).run();
  assert.equal((await inTenant((tx) => tx.select().from(storefrontVisits).where(eq(storefrontVisits.step, "visit")))).length, 0);
});

test("the store page learns the free delivery amount, delivery areas and size chart", async () => {
  await call("PATCH", "settings", { settings: { deliverySettings: { standardDeliveryFee: 200, freeDeliveryThreshold: 5000 }, storePages: { product: { trustText: "7-day exchange", showStickyBar: false }, cart: { showSideCart: false } } } });
  let data = await store();
  assert.equal(data.store.shipping.freeFromMinor, 500000);
  assert.deepEqual(data.store.storePages, { product: { trustText: "7-day exchange", showStickyBar: false }, cart: { showSideCart: false } });
  assert.ok(Array.isArray(data.store.mediaBases) && data.store.mediaBases.length);

  const saved = await call("PATCH", "catalog", { productId: shirt, product: { sizeChart: "Size | Chest\nS | 36" } });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  await inTenant((tx) => tx.insert(shippingZones).values({ workspaceId: tenant.workspaceId, storeId: tenant.storeId, name: "Lahore", countries: [], cities: ["Lahore"], rates: [{ id: "r", name: "City", type: "flat", priceMinor: 10000 }] }));
  data = await store();
  assert.equal(data.products[0].sizeChart, "Size | Chest\nS | 36");
  assert.equal(data.store.shipping.freeFromMinor, 0, "this zone is never free, so nothing is promised");
  assert.deepEqual(data.store.shipping.areas, [{ countries: [], cities: ["Lahore"] }]);
});
