import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import {
  abandonedCheckouts,
  crmAutomationRules,
  customerAccounts,
  customerAccountSessions,
  customers,
  inventoryLevels,
  inventoryLocations,
  messageJobs,
  messagingAccounts,
  notifications,
  offerExperimentVisitors,
  orders,
  paymentSessions,
  pixelEvents,
  products,
  productVariants,
  reportExports,
  storePaymentGateways,
  stores,
  subscriptions,
} from "../db/schema";
import { AutomationJobsService } from "../modules/growth/automation-jobs.service";
import { GrowthMaintenanceService } from "../modules/growth/maintenance.service";
import { TrackingService } from "../modules/growth/tracking.service";
import { PaymentsService } from "../modules/payments/payments.service";
import { authHeaders, createTestApp, parseJsonBody, registerTenant, RegisteredTenant, TestAppContext } from "./test-harness";

let ctx: TestAppContext;
let tenant: RegisteredTenant;
let shirt = "";
let cap = "";
let capVariant = "";
let shirtVariant = "";

const call = async (method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", url: string, body?: unknown, headers?: Record<string, string>) => {
  const res = await ctx.app.inject({
    method,
    url: `/api/v1/${url}`,
    headers: headers || authHeaders(tenant.cookie, ctx.origin, { "x-workspace-id": tenant.workspaceId }),
    ...(method === "GET" ? {} : { payload: JSON.stringify(body ?? {}) }),
  });
  return { status: res.statusCode, body: res.headers["content-type"]?.toString().includes("json") ? parseJsonBody(res) : ({ text: res.body } as Record<string, any>) };
};
const shop = (method: "GET" | "POST", path: string, body?: unknown, extra: Record<string, string> = {}) =>
  call(method, `public/store/${tenant.storeId}/${path}`, body, { "content-type": "application/json", ...extra });
const inTenant = (fn: (tx: any) => Promise<any>): Promise<any> => ctx.db.withTenant(tenant.workspaceId, fn, tenant.storeId);
const saveSettings = async (settings: Record<string, unknown>) => {
  const res = await call("PATCH", "settings", { settings });
  assert.equal(res.status, 200, JSON.stringify(res.body));
};
const setPlan = (planCode: string) =>
  ctx.db.withPlatformScope((tx) => tx.update(subscriptions).set({ planCode, status: "active", planLimits: {}, currentPeriodEnd: new Date(Date.now() + 1e9) }).where(eq(subscriptions.workspaceId, tenant.workspaceId)));
const buyer = (over: Record<string, unknown> = {}) => ({ customerName: "Ali Raza", customerPhone: `0300${String(Math.random()).slice(2, 9)}`, addressLine1: "House 1, Street 2", city: "Lahore", countryCode: "PK", paymentMethod: "cod", ...over });
const orderRow = async (orderNumber: string) => (await inTenant((tx) => tx.select().from(orders).where(eq(orders.orderNumber, orderNumber))))[0] as typeof orders.$inferSelect;
const checkout = async (body: Record<string, unknown>, extra: Record<string, string> = {}) => {
  const res = await shop("POST", "checkout", body, extra);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body;
};

before(async () => {
  ctx = await createTestApp();
  tenant = await registerTenant(ctx, "growth");
  await setPlan("scale");
  await inTenant(async (tx) => {
    let [loc] = await tx.select().from(inventoryLocations).where(eq(inventoryLocations.storeId, tenant.storeId)).limit(1);
    if (!loc) [loc] = await tx.insert(inventoryLocations).values({ workspaceId: tenant.workspaceId, storeId: tenant.storeId, name: "Main", isDefault: true }).returning();
    for (const [title, price] of [["Shirt", 200000], ["Cap", 50000]] as const) {
      const [p] = await tx.insert(products).values({ workspaceId: tenant.workspaceId, storeId: tenant.storeId, title, slug: title.toLowerCase(), status: "active", basePriceMinor: price, currencyCode: "PKR" }).returning();
      const [v] = await tx.insert(productVariants).values({ workspaceId: tenant.workspaceId, storeId: tenant.storeId, productId: p.id, sku: `${title}-1`, title: "Default", priceMinor: price, isActive: true }).returning();
      await tx.insert(inventoryLevels).values({ workspaceId: tenant.workspaceId, storeId: tenant.storeId, variantId: v.id, locationId: loc.id, onHand: 1000, reserved: 0 });
      if (title === "Shirt") [shirt, shirtVariant] = [p.id, v.id];
      else [cap, capVariant] = [p.id, v.id];
    }
  });
  await saveSettings({ deliverySettings: { standardDeliveryFee: 200 } });
});

after(async () => {
  await ctx?.cleanup();
});

test("markets: catalogue, cart and checkout agree in the visitor's currency", async () => {
  await saveSettings({ markets: { autoDetect: true, items: [{ id: "gulf", name: "Gulf", currency: "AED", countries: ["AE"], rate: 0.0132, adjustPercent: 10, rounding: "99" }] } });
  const catalog = await shop("GET", "bootstrap?country=AE");
  assert.equal(catalog.body.store.currencyCode, "AED");
  const shown = catalog.body.products.find((p: any) => p.id === shirt).priceMinor;
  // 2,000 PKR x 0.0132 x 1.1 = 29.04 -> 28.99
  assert.equal(shown, 2899);
  const items = [{ productId: shirt, variantId: shirtVariant, quantity: 2 }];
  const cart = await shop("POST", "cart/preview", { items, countryCode: "AE" });
  assert.equal(cart.status, 201, JSON.stringify(cart.body));
  assert.equal(cart.body.currencyCode, "AED");
  assert.equal(cart.body.subtotalMinor, 5798);
  const done = await checkout({ ...buyer({ countryCode: "AE", city: "Dubai" }), items, marketId: "gulf" });
  const order = await orderRow(done.order.orderNumber);
  assert.deepEqual([order.currencyCode, order.baseCurrencyCode, Number(order.exchangeRate), order.marketId], ["AED", "PKR", 0.0132, "gulf"]);
  assert.equal(order.subtotalMinor, 5798);
  assert.equal(order.shippingMinor, 264, "the 200 PKR delivery fee, converted");
  // Picking the Gulf market does not give its prices to an order for Pakistan.
  const local = await checkout({ ...buyer(), items, marketId: "gulf" });
  assert.equal(local.order.currencyCode, "PKR");
  assert.equal((await orderRow(local.order.orderNumber)).subtotalMinor, 400000);
});

test("languages: translated products and phrases, right to left", async () => {
  await saveSettings({ languages: { default: "en", enabled: ["en", "ar"], autoDetect: false } });
  assert.equal((await call("PUT", "translations", { lang: "ar", type: "product", id: shirt, fields: { title: "قميص", hack: "x" } })).status, 200);
  assert.equal((await call("PUT", "translations", { lang: "ar", type: "ui", fields: { "Add to cart": "أضف" } })).status, 200);
  assert.equal((await call("PUT", "translations", { lang: "fr", type: "ui", fields: { "Add to cart": "Ajouter" } })).status, 400, "not a language of this store");
  const ar = await shop("GET", "bootstrap?lang=ar");
  assert.equal(ar.body.products.find((p: any) => p.id === shirt).title, "قميص");
  assert.equal(ar.body.products.find((p: any) => p.id === cap).title, "Cap", "untranslated items keep their text");
  assert.deepEqual([ar.body.store.language.dir, ar.body.store.language.phrases["Add to cart"]], ["rtl", "أضف"]);
  const en = await shop("GET", "bootstrap?lang=xx");
  assert.deepEqual([en.body.store.language.current, en.body.products.find((p: any) => p.id === shirt).title], ["en", "Shirt"]);
});

test("wholesale: only a signed-in customer of the group gets the price list", async () => {
  const group = (await call("POST", "wholesale/groups", { name: "Shops" })).body.group;
  const saved = await call("POST", "wholesale/price-lists", { name: "Trade", groupId: group.id, percentOff: 10, minOrderMinor: 0, items: [{ productId: shirt, minQuantity: 10, priceMinor: 150000 }] });
  assert.equal(saved.status, 201, JSON.stringify(saved.body));
  const token = `tok_${randomUUID()}${randomUUID()}`;
  const customerId = await inTenant(async (tx) => {
    const [c] = await tx.insert(customers).values({ workspaceId: tenant.workspaceId, storeId: tenant.storeId, fullName: "Trade buyer", email: "trade@example.test", phone: "03219999999" }).returning();
    const [a] = await tx.insert(customerAccounts).values({ workspaceId: tenant.workspaceId, storeId: tenant.storeId, customerId: c.id, email: "trade@example.test", passwordHash: "x" }).returning();
    await tx.insert(customerAccountSessions).values({ workspaceId: tenant.workspaceId, storeId: tenant.storeId, accountId: a.id, tokenHash: ctx.crypto.sha256(token), expiresAt: new Date(Date.now() + 1e7) });
    return c.id;
  });
  assert.equal((await call("POST", `wholesale/groups/${group.id}/customers`, { add: [customerId] })).status, 201);
  const cart = async (quantity: number, headers: Record<string, string>) => (await shop("POST", "cart/preview", { items: [{ productId: shirt, quantity }] }, headers)).body;
  assert.equal((await cart(1, {})).subtotalMinor, 200000);
  assert.equal((await cart(1, { "x-customer-token": token })).subtotalMinor, 180000);
  assert.equal((await cart(10, { "x-customer-token": token })).subtotalMinor, 1500000);
  const done = await checkout({ ...buyer(), items: [{ productId: shirt, quantity: 10 }] }, { "x-customer-token": token });
  const order = await orderRow(done.order.orderNumber);
  assert.equal(order.subtotalMinor, 1500000);
  assert.equal(order.customerId, customerId);
  assert.ok(order.tags.includes("wholesale"));
});

test("bundles and offer test: each visitor only gets their own version, and orders are counted", async () => {
  const bundle = async (title: string, discountValue: number) => {
    const res = await call("POST", "offers", { kind: "bundle", title, discountKind: "percentage", discountValue, config: { items: [{ productId: shirt, quantity: 1 }, { productId: cap, quantity: 1 }] } });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    return res.body.offer.id as string;
  };
  const [ten, twenty] = [await bundle("Ten", 10), await bundle("Twenty", 20)];
  const items = [{ productId: shirt, quantity: 1 }, { productId: cap, quantity: 1 }];
  const discount = async (visitorId?: string) => (await shop("POST", "cart/preview", { items, visitorId })).body.automaticDiscountMinor;
  assert.equal(await discount(), 50000, "without a test the best bundle counts");
  const test = await call("POST", "offer-tests", { name: "10 or 20", variants: [{ key: "a", name: "10%", offerType: "offer", offerId: ten }, { key: "b", name: "20%", offerType: "offer", offerId: twenty }] });
  assert.equal(test.status, 201, JSON.stringify(test.body));
  assert.equal((await call("POST", `offer-tests/${test.body.test.id}/start`)).status, 201);
  assert.equal((await call("DELETE", `offers/${ten}`)).status, 409);
  const seen = new Map<number, string>();
  for (let i = 0; i < 40 && seen.size < 2; i += 1) {
    const visitor = `visitor-${i}-${randomUUID().slice(0, 12)}`;
    seen.set(await discount(visitor), visitor);
  }
  assert.deepEqual([...seen.keys()].sort(), [25000, 50000]);
  assert.equal(await discount(), 0, "visitors we cannot recognise are not part of the test");
  const done = await checkout({ ...buyer(), items, visitorId: seen.get(25000) });
  const order = await orderRow(done.order.orderNumber);
  assert.equal(order.automaticDiscountMinor, 25000);
  const [row] = await inTenant((tx) => tx.select().from(offerExperimentVisitors).where(eq(offerExperimentVisitors.visitorId, seen.get(25000)!)));
  assert.deepEqual([row.ordersCount, row.revenueMinor, row.discountMinor], [1, order.totalMinor, 25000]);
  assert.equal((await call("POST", `offer-tests/${test.body.test.id}/finish`, { winnerKey: "a" })).status, 201);
  assert.equal(await discount(), 25000, "the losing offer is off");
  await call("DELETE", `offers/${ten}`);
  await call("DELETE", `offers/${twenty}`);
});

test("COD advance: paid online, the rest stays with the courier; unpaid without a way to pay is not asked", async () => {
  await saveSettings({ paymentSettings: { codEnabled: true, codAdvance: { enabled: true, rules: [{ id: "r1", cities: ["Quetta"], minTotalMinor: 0, kind: "percentage", value: 25 }] } } });
  const items = [{ productId: shirt, quantity: 1 }];
  const plain = await orderRow((await checkout({ ...buyer({ city: "Quetta" }), items })).order.orderNumber);
  assert.deepEqual([plain.codAdvanceMinor, plain.orderStatus], [0, "awaiting_confirmation"]);

  await inTenant((tx) => tx.insert(storePaymentGateways).values({ workspaceId: tenant.workspaceId, storeId: tenant.storeId, provider: "safepay", mode: "test", displayName: "Safepay", credentialsEncrypted: ctx.crypto.encryptJson({ apiKey: "k", secretKey: "s", webhookSecret: "w" }), isActive: true }));
  const payments = ctx.app.get(PaymentsService);
  const realFetch = payments.fetchImpl;
  payments.fetchImpl = async () => new Response("{}", { status: 500 });
  const done = await checkout({ ...buyer({ city: "Quetta" }), items });
  payments.fetchImpl = realFetch;
  let order = await orderRow(done.order.orderNumber);
  assert.equal(order.totalMinor, 220000);
  assert.deepEqual([order.codAdvanceMinor, order.paymentStatus, order.orderStatus], [55000, "awaiting_payment", "pending"]);
  assert.ok(done.payment?.payUrl);
  const [session] = await inTenant((tx) => tx.select().from(paymentSessions).where(eq(paymentSessions.orderId, order.id)));
  assert.deepEqual([session.amountMinor, session.purpose], [55000, "cod_advance"]);
  await payments.markPaid(tenant.workspaceId, session.id, "pay_1", {});
  await payments.markPaid(tenant.workspaceId, session.id, "pay_1", {});
  order = await orderRow(done.order.orderNumber);
  assert.deepEqual([order.paymentStatus, order.advancePaidMinor, order.codDueMinor, order.orderStatus, order.codConfirmationStatus], ["partially_paid", 55000, 165000, "confirmed", "confirmed"]);
  const again = await call("POST", `public/payments/${session.id}/retry`, {}, { "content-type": "application/json" });
  assert.equal(again.body.alreadyPaid, true);
  await inTenant((tx) => tx.delete(storePaymentGateways).where(eq(storePaymentGateways.storeId, tenant.storeId)));
});

test("abandoned cart: captured, reminded once, recovered by the order, and STOP is respected", async () => {
  await inTenant((tx) => tx.insert(messagingAccounts).values({ workspaceId: tenant.workspaceId, provider: "whatsapp_cloud", name: "Sandbox", status: "active", credentialsEncrypted: ctx.crypto.encryptJson({ sandbox: "true" }) }));
  const jobs = ctx.app.get(AutomationJobsService);
  const rule = await call("POST", "messaging/automations", { name: "Cart", triggerEvent: "abandoned_checkout", channel: "whatsapp", delayMinutes: 60, templateBody: "Hi {{customer_name}} {{items}} {{total}} {{checkout_url}}" });
  assert.equal(rule.status, 201, JSON.stringify(rule.body));
  const cartToken = `cart-${randomUUID()}`;
  const capture = (token: string, phone: string) => shop("POST", "abandoned-cart", { cartToken: token, customerName: "Sana", phone, items: [{ productId: shirt, quantity: 2 }] });
  assert.equal((await capture(cartToken, "0300 5551234")).body.saved, true);
  assert.equal((await shop("POST", "abandoned-cart", { cartToken: `cart-${randomUUID()}`, items: [{ productId: shirt, quantity: 1 }] })).body.saved, false, "nothing is kept without a contact");
  await jobs.sweep();
  const age = (token: string, minutes: number) => inTenant((tx) => tx.update(abandonedCheckouts).set({ lastActivityAt: new Date(Date.now() - minutes * 60_000) }).where(eq(abandonedCheckouts.cartToken, token)));
  await inTenant((tx) => tx.update(crmAutomationRules).set({ createdAt: new Date(Date.now() - 1e9) }).where(eq(crmAutomationRules.id, rule.body.automation.id)));
  assert.equal((await jobs.sweep()).queued, 0, "not yet");
  await age(cartToken, 61);
  assert.equal((await jobs.sweep()).sent, 1);
  assert.equal((await jobs.sweep()).sent, 0, "only once");
  const [cart] = await inTenant((tx) => tx.select().from(abandonedCheckouts).where(eq(abandonedCheckouts.cartToken, cartToken)));
  assert.deepEqual([cart.remindersSent, cart.subtotalMinor], [1, 400000]);
  const [sent] = (await call("GET", "messaging/dispatches")).body.dispatches || [];
  if (sent) assert.match(sent.body, /recover=/);
  const back = await shop("GET", `recover/${cart.recoveryToken}`);
  assert.deepEqual([back.body.open, back.body.items[0].quantity, back.body.phone], [true, 2, undefined]);
  await checkout({ ...buyer({ customerPhone: "+92 300 5551234" }), items: [{ productId: shirt, quantity: 2 }] });
  const list = await call("GET", "abandoned-carts");
  assert.equal(list.body.totals.recovered, 1);
  assert.equal(list.body.carts[0].recoveryToken, undefined);

  const second = `cart-${randomUUID()}`;
  await capture(second, "0300 5559999");
  await age(second, 61);
  const [stopCart] = await inTenant((tx) => tx.select().from(abandonedCheckouts).where(eq(abandonedCheckouts.cartToken, second)));
  assert.equal((await shop("POST", "unsubscribe", { token: stopCart.recoveryToken })).status, 201);
  assert.deepEqual(await jobs.sweep().then((r) => [r.sent, r.skipped]), [0, 1]);
});

test("order status messages: sent when the status changes, once, and not for cancelled orders", async () => {
  const jobs = ctx.app.get(AutomationJobsService);
  await jobs.sweep();
  const rule = await call("POST", "messaging/automations", { name: "Shipped", triggerEvent: "order_shipped", channel: "whatsapp", templateBody: "{{order_number}} {{tracking_url}}" });
  assert.equal(rule.status, 201);
  const place = async () => orderRow((await checkout({ ...buyer(), items: [{ productId: cap, quantity: 1 }] })).order.orderNumber);
  const set = (id: string, orderStatus: string) => inTenant((tx) => tx.update(orders).set({ orderStatus }).where(eq(orders.id, id)));
  const order = await place();
  await set(order.id, "shipped");
  await set(order.id, "processing");
  await set(order.id, "shipped");
  assert.equal((await jobs.sweep()).sent, 1);
  const [job] = await inTenant((tx) => tx.select().from(messageJobs).where(and(eq(messageJobs.orderId, order.id), eq(messageJobs.triggerEvent, "order_shipped"))));
  assert.equal(job.status, "sent");
  const gone = await place();
  await set(gone.id, "shipped");
  await set(gone.id, "cancelled");
  assert.deepEqual(await jobs.sweep().then((r) => [r.sent, r.skipped]), [0, 1]);
});

test("tracking: the server reports a purchase once, with hashed details, and drops the visitor's address", async () => {
  await saveSettings({ domainSettings: { metaPixelId: "123456789012", metaCapiAccessToken: "secret-token", tiktokPixelId: "C4ABCDEFGH12", tiktokAccessToken: "tt-token" } });
  const settings = (await call("GET", "settings")).body.settings.domainSettings;
  assert.ok(settings.metaCapiAccessTokenEncrypted && settings.tiktokAccessTokenEncrypted);
  assert.ok(!JSON.stringify(settings).includes("secret-token"));
  const tracking = ctx.app.get(TrackingService);
  const calls: Array<{ url: string; body: string }> = [];
  tracking.fetchImpl = (async (url: string, init: any) => {
    calls.push({ url, body: init.body });
    return new Response(JSON.stringify({ code: 0, events_received: 1 }), { status: 200 });
  }) as any;
  const done = await checkout({ ...buyer({ customerEmail: "buyer@example.test" }), items: [{ productId: cap, quantity: 1 }], tracking: { fbp: "fb.1.2.3" } });
  const order = await orderRow(done.order.orderNumber);
  for (let i = 0; i < 40 && calls.length < 2; i += 1) await new Promise((r) => setTimeout(r, 50));
  await tracking.reportPurchase(tenant.workspaceId, tenant.storeId, order.id);
  assert.equal(calls.length, 2);
  assert.ok(calls.every((c) => c.body.includes(`order-${order.id}`) && !c.body.includes("buyer@example.test")));
  assert.ok(calls.every((c) => !c.url.includes("token")), "tokens are not put in addresses");
  const event = await shop("POST", "events", { name: "AddToCart", id: "evt-12345678", valueMinor: 50000, contents: [{ id: cap, quantity: 1, priceMinor: 50000 }] });
  assert.equal(event.body.recorded, true);
  assert.equal((await shop("POST", "events", { name: "Purchase", id: "evt-12345679" })).status, 400, "a browser cannot report purchases");
  let rows: Array<typeof pixelEvents.$inferSelect> = [];
  for (let i = 0; i < 40 && rows.length < 2; i += 1) {
    await new Promise((r) => setTimeout(r, 50));
    rows = await inTenant((tx) => tx.select().from(pixelEvents).where(and(eq(pixelEvents.storeId, tenant.storeId), eq(pixelEvents.source, "server"), sql`${pixelEvents.eventId} IN (${`order-${order.id}`}, 'evt-12345678')`)));
  }
  assert.equal(rows.length, 2);
  assert.ok(rows.every((r) => r.success && r.deliveries.meta?.ok && r.deliveries.tiktok?.ok));
  assert.equal(((await orderRow(done.order.orderNumber)).paymentSnapshot as any).tracking, undefined);
});

test("questions, bulk gift cards and scheduled exports", async () => {
  const ask = await shop("POST", `products/${shirt}/questions`, { question: "Is it cotton?", authorName: "Hira", authorEmail: "hira@example.test" });
  assert.equal(ask.status, 201, JSON.stringify(ask.body));
  assert.equal((await shop("GET", `products/${shirt}/questions`)).body.questions.length, 0, "only answered questions are shown");
  const [question] = (await call("GET", "product-questions?status=pending")).body.questions;
  await call("PATCH", `product-questions/${question.id}`, { answer: "Yes, 100%." });
  const shown = (await shop("GET", `products/${shirt}/questions`)).body.questions;
  assert.deepEqual([shown[0].answer, shown[0].authorEmail], ["Yes, 100%.", undefined]);
  const review = { productId: shirt, rating: 5, body: "Great shirt", authorName: "Hira" };
  assert.equal((await shop("POST", "reviews", { ...review, mediaUrls: ["https://evil.example/x.png"] })).status, 400);
  assert.equal((await shop("POST", "reviews", review)).status, 201);

  const batch = await call("POST", "gift-card-batches", { name: "Eid", valueMinor: 100000, quantity: 600 });
  assert.equal(batch.status, 201, JSON.stringify(batch.body));
  const file = await call("GET", `gift-card-batches/${batch.body.batch.id}/download`);
  assert.equal(file.body.text.trim().split("\r\n").length, 601);

  const schedule = await call("POST", "report-exports/schedules", { name: "Daily orders", report: "orders", frequency: "daily", hour: 8, timeZone: "Asia/Karachi" });
  assert.equal(schedule.status, 201, JSON.stringify(schedule.body));
  await ctx.db.withPlatformScope((tx) => tx.execute(sql`UPDATE orders SET created_at = created_at - interval '1 day' WHERE store_id = ${tenant.storeId}`));
  for (const report of ["orders", "sales", "products", "customers", "inventory"]) {
    await call("PUT", `report-exports/schedules/${schedule.body.schedule.id}`, { name: report, report, frequency: "daily", hour: 8, timeZone: "Asia/Karachi" });
    const run = await call("POST", `report-exports/schedules/${schedule.body.schedule.id}/run`);
    assert.equal(run.status, 201, `${report}: ${JSON.stringify(run.body)}`);
  }
  const files = (await call("GET", "report-exports")).body.files;
  assert.equal(files.length, 5);
  assert.ok(files.find((f: any) => f.report === "orders").rowCount > 5);
  const csv = (await call("GET", `report-exports/files/${files.find((f: any) => f.report === "sales").id}`)).body.text;
  assert.match(csv, /Sales/);
  await inTenant((tx) => tx.update(reportExports).set({ tokenHash: ctx.crypto.sha256("t".repeat(43)) }).where(eq(reportExports.id, files[0].id)));
  assert.equal((await call("GET", `public/exports/${"t".repeat(43)}`, undefined, {})).status, 200);
  assert.equal((await call("GET", `public/exports/${"x".repeat(43)}`, undefined, {})).status, 404);
});

test("plan limits: a small plan cannot add more, but keeps what it has", async () => {
  await setPlan("launch");
  const blocked: Array<[string, string, unknown]> = [
    ["POST", "offer-tests", { name: "x", variants: [{ key: "a", name: "a", offerType: "none" }, { key: "b", name: "b", offerType: "none" }] }],
    ["POST", "gift-card-batches", { name: "x", valueMinor: 1000, quantity: 5 }],
    ["POST", "report-exports/schedules", { name: "x", report: "orders", frequency: "daily" }],
    ["POST", "messaging/automations", { name: "Second", triggerEvent: "abandoned_checkout", templateBody: "Hello there", delayMinutes: 100 }],
    ["PATCH", "settings", { settings: { languages: { default: "en", enabled: ["en", "ar", "fr", "de"] } } }],
  ];
  for (const [method, url, body] of blocked) {
    const res = await call(method as any, url, body);
    assert.equal(res.status, 400, `${url}: ${JSON.stringify(res.body)}`);
    assert.match(JSON.stringify(res.body), /Launch plan/);
  }
  assert.equal((await call("PATCH", "settings", { settings: { supportEmail: "a@example.test" } })).status, 200, "other settings still save");
  assert.equal((await shop("GET", "bootstrap?lang=ar&country=AE")).body.store.currencyCode, "AED", "what was set up keeps working");

  await ctx.db.withPlatformScope((tx) => tx.update(subscriptions).set({ maxMonthlyOrders: 3 }).where(eq(subscriptions.workspaceId, tenant.workspaceId)));
  await ctx.db.withPlatformScope((tx) => tx.execute(sql`UPDATE orders SET created_at = now() WHERE store_id = ${tenant.storeId}`));
  const maintenance = ctx.app.get(GrowthMaintenanceService);
  await maintenance.run();
  await maintenance.run();
  const told = await inTenant((tx) => tx.select().from(notifications).where(and(eq(notifications.workspaceId, tenant.workspaceId), eq(notifications.category, "billing"))));
  assert.equal(told.length, 1);
  await checkout({ ...buyer(), items: [{ productId: cap, quantity: 1 }] });
});

test("another workspace sees none of it", async () => {
  const other = await registerTenant(ctx, "growth-b");
  const headers = authHeaders(other.cookie, ctx.origin, { "x-workspace-id": other.workspaceId });
  for (const [url, key] of [["offers", "offers"], ["abandoned-carts", "carts"], ["gift-card-batches", "batches"], ["product-questions", "questions"], ["report-exports", "files"], ["wholesale", "groups"], ["offer-tests", "tests"]]) {
    const res = await call("GET", url, undefined, headers);
    assert.equal(res.status, 200, `${url}: ${JSON.stringify(res.body)}`);
    assert.deepEqual(res.body[key], [], url);
  }
  const rows = await ctx.db.withTenant(other.workspaceId, (tx) => tx.select({ id: stores.id }).from(stores));
  assert.equal(rows.length, 1);
});
