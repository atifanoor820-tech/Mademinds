import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { eq, sql } from "drizzle-orm";
import { QueuesService } from "../common/queues.service";
import { customers, emailCampaignRecipients, inventoryLevels, inventoryLocations, newsletterSubscribers, products, productVariants, stockAlerts, wishlistItems } from "../db/schema";
import { GrowthMaintenanceService } from "../modules/growth/maintenance.service";
import { CampaignsService } from "../modules/marketing/campaigns.service";
import { StockAlertsService } from "../modules/marketing/stock-alerts.service";
import { authHeaders, createTestApp, parseJsonBody, registerTenant, RegisteredTenant, TestAppContext } from "./test-harness";

let ctx: TestAppContext;
let tenant: RegisteredTenant;
let other: RegisteredTenant;
let shirt: { id: string; variant: string };
let shoes: { id: string; variant: string };
/** What would have gone to the mail queue. */
const mails: Array<Record<string, any>> = [];
let mailWorks = true;

const call = async (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, body?: unknown, headers?: Record<string, string>, who = tenant) => {
  const res = await ctx.app.inject({
    method,
    url: `/api/v1/${url}`,
    headers: headers || authHeaders(who.cookie, ctx.origin, { "x-workspace-id": who.workspaceId }),
    ...(method === "GET" ? {} : { payload: JSON.stringify(body ?? {}) }),
  });
  const json = /json/.test(String(res.headers["content-type"]));
  return { status: res.statusCode, headers: res.headers, body: (json ? parseJsonBody(res) : {}) as Record<string, any> };
};
const shop = (path: string, body: unknown, headers: Record<string, string> = {}) => call("POST", `public/store/${tenant.storeId}/${path}`, body, { "content-type": "application/json", ...headers });
const inTenant = (fn: (tx: any) => Promise<any>): Promise<any> => ctx.db.withTenant(tenant.workspaceId, fn, tenant.storeId);
const ok = (res: { status: number; body: any }) => {
  assert.ok(res.status < 300, `${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
};

before(async () => {
  ctx = await createTestApp();
  tenant = await registerTenant(ctx, "marketing");
  other = await registerTenant(ctx, "marketing-other");
  const queues = ctx.app.get(QueuesService);
  (queues as any).safeEnqueue = async (_queue: unknown, name: string, data: Record<string, any>) => (mailWorks ? (mails.push({ name, ...data }), { id: "1" }) : null);
  await inTenant(async (tx) => {
    const at = { workspaceId: tenant.workspaceId, storeId: tenant.storeId };
    let [loc] = await tx.select().from(inventoryLocations).where(eq(inventoryLocations.storeId, tenant.storeId)).limit(1);
    if (!loc) [loc] = await tx.insert(inventoryLocations).values({ ...at, name: "Main", isDefault: true }).returning();
    const add = async (title: string, onHand: number) => {
      const [p] = await tx.insert(products).values({ ...at, title, slug: title.toLowerCase(), status: "active", basePriceMinor: 200000, currencyCode: "PKR" }).returning();
      const [v] = await tx.insert(productVariants).values({ ...at, productId: p.id, sku: `${title}-1`, title: "Default", priceMinor: 200000, compareAtMinor: 250000, isActive: true }).returning();
      await tx.insert(inventoryLevels).values({ ...at, variantId: v.id, locationId: loc.id, onHand });
      return { id: p.id, variant: v.id };
    };
    shirt = await add("Shirt", 5);
    shoes = await add("Shoes", 0);
  });
});
after(async () => ctx.cleanup());

test("a guest's wishlist moves into the account after signing in", async () => {
  const guest = "guest-visitor-000001";
  assert.deepEqual(ok(await shop("wishlist", { visitorId: guest, add: [shirt.id] })).productIds, [shirt.id]);
  const two = ok(await shop("wishlist", { visitorId: guest, add: [shoes.id, "00000000-0000-4000-8000-000000000000"] }));
  assert.deepEqual([two.account, new Set(two.productIds)], [false, new Set([shirt.id, shoes.id])], "unknown products are left out");
  assert.deepEqual(ok(await shop("wishlist", { visitorId: "somebody-else-00001" })).productIds, [], "lists are private");
  assert.equal((await shop("wishlist", { add: [shirt.id] })).status, 400, "nobody to save it for");

  const signup = ok(await shop("account/register", { fullName: "Sana Malik", email: "sana@example.com", password: "Pass!word2026", phone: "03001112233" }));
  const token = { "x-customer-token": signup.token as string };
  const mine = ok(await shop("wishlist", { visitorId: guest, add: two.productIds }, token));
  assert.deepEqual([mine.account, mine.productIds.length], [true, 2]);
  assert.deepEqual(ok(await shop("wishlist", { visitorId: "another-device-0001" }, token)).productIds.length, 2, "same list on another device");
  assert.deepEqual(ok(await shop("wishlist", { visitorId: guest })).productIds, [], "the guest copy is gone");
  assert.deepEqual(ok(await shop("wishlist", { remove: [shoes.id] }, token)).productIds, [shirt.id]);

  const report = ok(await call("GET", "wishlists/summary"));
  assert.deepEqual(report.products.map((p: any) => [p.title, p.saves, p.stock]), [["Shirt", 1, 5]]);
  assert.deepEqual([report.totals.saves, report.totals.shoppers, report.totals.guests], [1, 1, 0]);
  assert.equal(ok(await call("GET", "wishlists/summary", undefined, undefined, other)).products.length, 0, "other sellers see nothing");
});

test("old guest wishlists are deleted, account lists stay", async () => {
  ok(await shop("wishlist", { visitorId: "old-guest-visitor-01", add: [shirt.id] }));
  await inTenant((tx) => tx.update(wishlistItems).set({ createdAt: new Date(Date.now() - 200 * 86_400_000) }));
  await ctx.app.get(GrowthMaintenanceService).run();
  const left = await inTenant((tx) => tx.select().from(wishlistItems));
  assert.deepEqual(left.map((r: any) => Boolean(r.accountId)), [true]);
});

test("shoppers hear once when a sold-out product is back", async () => {
  const alerts = ctx.app.get(StockAlertsService);
  assert.equal(ok(await shop("stock-alert", { variantId: shirt.variant, contact: "early@example.com" })).inStock, true, "nothing to wait for");
  assert.equal((await shop("stock-alert", { variantId: shoes.variant, contact: "03001234567" })).status, 400, "no SMS account connected");
  for (const contact of ["Bilal@Example.com", "bilal@example.com", "hina@example.com"]) assert.equal(ok(await shop("stock-alert", { variantId: shoes.variant, contact })).inStock, false);

  const list = ok(await call("GET", "stock-alerts"));
  assert.deepEqual([list.totals.waiting, list.products.map((p: any) => [p.title, p.waiting])], [2, [["Shoes", 2]]]);
  assert.equal(ok(await call("GET", "stock-alerts", undefined, undefined, other)).alerts.length, 0);

  mails.length = 0;
  assert.deepEqual(await alerts.sweep(), { sent: 0, failed: 0 }, "still sold out");
  await inTenant((tx) => tx.update(inventoryLevels).set({ onHand: 3 }).where(eq(inventoryLevels.variantId, shoes.variant)));
  mailWorks = false;
  assert.deepEqual(await alerts.sweep(), { sent: 0, failed: 2 });
  mailWorks = true;
  assert.deepEqual(await alerts.sweep(), { sent: 0, failed: 0 }, "tries again later, not at once");
  await inTenant((tx) => tx.update(stockAlerts).set({ nextTryAt: new Date(0) }));
  assert.deepEqual(await alerts.sweep(), { sent: 2, failed: 0 });
  assert.deepEqual(await alerts.sweep(), { sent: 0, failed: 0 }, "only one message");
  assert.deepEqual(mails.map((m) => m.to).sort(), ["bilal@example.com", "hina@example.com"]);
  assert.match(mails[0].subject, /Shoes is back in stock/);
  assert.match(mails[0].html, /\/products\/shoes/);
});

test("the sign-up form fills the list, once per store, and brings people back", async () => {
  ok(await shop("subscribe", { email: "Hina@example.com" }));
  ok(await shop("subscribe", { email: "hina@example.com", source: "checkout" }));
  ok(await shop("subscribe", { email: "usman@example.com" }));
  const rows = await inTenant((tx) => tx.select().from(newsletterSubscribers).where(eq(newsletterSubscribers.storeId, tenant.storeId)));
  assert.deepEqual(rows.map((r: any) => r.email).sort(), ["hina@example.com", "usman@example.com"]);
});

test("a campaign goes out in the store's name, counts honestly and respects unsubscribes", async () => {
  const service = ctx.app.get(CampaignsService);
  await inTenant((tx) =>
    tx.insert(customers).values([
      { workspaceId: tenant.workspaceId, storeId: tenant.storeId, fullName: "Omar Yes", email: "omar@example.com", phone: "03330000001", marketingOptIn: true, ordersCount: 2 },
      { workspaceId: tenant.workspaceId, storeId: tenant.storeId, fullName: "Nida No", email: "nida@example.com", phone: "03330000002", marketingOptIn: false, ordersCount: 1 },
      { workspaceId: tenant.workspaceId, storeId: tenant.storeId, fullName: "Blocked", email: "blocked@example.com", phone: "03330000003", marketingOptIn: true, ordersCount: 3, isBlocked: true },
    ]),
  );
  const count = async (audience: string, onlySubscribers: boolean) => ok(await call("POST", "email-campaigns/audience", { audience, onlySubscribers })).count;
  assert.equal(await count("subscribers", true), 3, "hina, usman, omar");
  assert.equal(await count("customers", true), 1);
  assert.equal(await count("customers", false), 2);
  assert.equal(await count("repeat", false), 1);
  assert.equal(await count("wishlist", false), 1, "sana saved a product");

  const blocks = [
    { type: "heading", text: "Hello {{customer_name}} <b>" },
    { type: "text", text: "New shoes are here." },
    { type: "products", productIds: [shoes.id] },
    { type: "button", label: "Shop now", href: "products" },
  ];
  assert.equal((await call("POST", "email-campaigns", { name: "Bad", blocks: [{ type: "image", url: "javascript:alert(1)" }] })).status, 400);
  const { campaign } = ok(await call("POST", "email-campaigns", { name: "New shoes", subject: "Hi {{customer_name}}", blocks }));
  const preview = ok(await call("POST", "email-campaigns/preview", { subject: "Hi {{customer_name}}", blocks }));
  assert.equal(preview.subject, "Hi Ayesha");
  assert.ok(preview.html.includes("Hello Ayesha &lt;b&gt;") && !preview.html.includes("{{"));
  assert.equal((await call("PATCH", `email-campaigns/${campaign.id}`, { name: "Mine" }, undefined, other)).status, 404, "other sellers cannot touch it");

  mails.length = 0;
  ok(await call("POST", `email-campaigns/${campaign.id}/test`));
  assert.deepEqual([mails[0].to, mails[0].subject.startsWith("[Test]"), mails[0].campaignRecipientId], [tenant.email, true, undefined]);

  mails.length = 0;
  assert.equal(ok(await call("POST", `email-campaigns/${campaign.id}/send`)).people, 3);
  assert.equal((await call("POST", `email-campaigns/${campaign.id}/send`)).status, 400, "not twice");
  mailWorks = false;
  await service.tick();
  assert.match(ok(await call("GET", "email-campaigns")).campaigns[0].note, /not available/);
  mailWorks = true;
  await service.tick();
  await service.tick();
  assert.deepEqual(mails.map((m) => m.to).sort(), ["hina@example.com", "omar@example.com", "usman@example.com"], "each once");
  const omar = mails.find((m) => m.to === "omar@example.com")!;
  assert.equal(omar.subject, "Hi Omar");
  assert.ok(!omar.html.includes("{{") && omar.text.includes("New shoes are here."));

  // The worker reports each email; then the campaign is finished.
  const before = ok(await call("GET", "email-campaigns")).campaigns[0];
  assert.deepEqual([before.status, before.stats.sent, before.stats.waiting], ["sending", 0, 3]);
  await inTenant((tx) => tx.update(emailCampaignRecipients).set({ status: "sent", sentAt: new Date() }));
  await service.tick();

  const token = /public\/mail\/o\/([\w-]{24})/.exec(omar.html)![1];
  assert.equal((await call("GET", `public/mail/o/${token}`, undefined, {})).headers["content-type"], "image/gif");
  const button = /href="[^"]*(public\/mail\/c\/[\w-]{24}\/\d+)"[^>]*>Shop now/.exec(omar.html)![1];
  const go = await call("GET", button, undefined, {});
  assert.deepEqual([go.status, /\/products\?utm_source=email/.test(String(go.headers.location))], [302, true], String(go.headers.location));
  assert.equal((await call("GET", `public/mail/c/${token}/99`, undefined, {})).status, 404, "only saved links");
  assert.equal((await call("GET", `public/mail/c/${"x".repeat(24)}/0`, undefined, {})).status, 404);

  const order = await shop("checkout", { items: [{ productId: shoes.id, quantity: 1 }], customerName: "Omar Yes", customerPhone: "03330000001", customerEmail: "Omar@example.com", addressLine1: "House 1, Street 2", city: "Lahore", countryCode: "PK", paymentMethod: "cod" });
  assert.equal(order.status, 201, JSON.stringify(order.body));

  assert.equal((await call("GET", `public/mail/u/${token}`, undefined, {})).status, 302, "opening the link alone changes nothing");
  assert.equal(await count("subscribers", true), 3);
  const oneClick = await ctx.app.inject({ method: "POST", url: `/api/v1/public/mail/u/${token}`, headers: { "content-type": "application/x-www-form-urlencoded" }, payload: "List-Unsubscribe=One-Click" });
  assert.equal(oneClick.statusCode, 200, oneClick.body);
  assert.equal(await count("subscribers", true), 2);

  const done = ok(await call("GET", "email-campaigns")).campaigns[0];
  assert.equal(done.status, "sent");
  const { sent, opened, clicked, unsubscribed, orders, revenueMinor } = done.stats;
  assert.deepEqual([sent, opened, clicked, unsubscribed, orders], [3, 1, 1, 1, 1]);
  assert.ok(revenueMinor >= 200000);
  assert.equal(ok(await call("GET", "email-campaigns")).emails.used, 3);
});

test("planned campaigns wait, can be stopped, and are held back when the plan has no room", async () => {
  const service = ctx.app.get(CampaignsService);
  const make = async (name: string) => ok(await call("POST", "email-campaigns", { name, subject: "Sale", blocks: [{ type: "text", text: "Sale today" }] })).campaign.id as string;
  const find = async (id: string) => ok(await call("GET", "email-campaigns")).campaigns.find((c: any) => c.id === id);
  mails.length = 0;

  const later = await make("Later");
  assert.equal((await call("POST", `email-campaigns/${later}/send`, { scheduledAt: "2020-01-01T00:00:00Z" })).status, 400);
  ok(await call("POST", `email-campaigns/${later}/send`, { scheduledAt: new Date(Date.now() + 3_600_000).toISOString() }));
  await service.tick();
  assert.deepEqual([(await find(later)).status, mails.length], ["scheduled", 0]);
  ok(await call("POST", `email-campaigns/${later}/cancel`));
  assert.equal((await find(later)).status, "draft");
  ok(await call("DELETE", `email-campaigns/${later}`));

  const stopped = await make("Stopped");
  ok(await call("POST", `email-campaigns/${stopped}/send`));
  mailWorks = false;
  await service.tick();
  ok(await call("POST", `email-campaigns/${stopped}/cancel`));
  mailWorks = true;
  await service.tick();
  assert.deepEqual([(await find(stopped)).status, mails.length], ["cancelled", 0]);

  const big = await make("Too big");
  await inTenant((tx) => tx.execute(sql`INSERT INTO newsletter_subscribers (workspace_id, store_id, email) SELECT ${tenant.workspaceId}, ${tenant.storeId}, 'reader' || g || '@example.com' FROM generate_series(1, 41000) g`));
  const res = await call("POST", `email-campaigns/${big}/send`);
  assert.equal(res.status, 400);
  assert.match(res.body.error, /emails left this month/);
});

test("shared themes are checked by a person before other stores see them", async () => {
  ok(await call("PATCH", "settings", { settings: { heroHeading: "Hello from Lahore", supportEmail: "me@shop.pk", storeDrafts: [{ id: "d1", name: "Eid", updatedAt: new Date().toISOString(), values: { heroHeading: "Eid look", homepageSections: [{ id: "s", type: "gallery", items: [] }] } }] } }));
  const form = { name: "Eid look", authorName: "Studio A", description: "A calm look for Eid collections.", category: "fashion", draftId: "d1", rightsConfirmed: true };
  assert.equal((await call("POST", "marketplace/themes", { ...form, rightsConfirmed: false })).status, 400);
  assert.equal((await call("POST", "marketplace/themes", { ...form, draftId: "nope" })).status, 404);
  const { theme } = ok(await call("POST", "marketplace/themes", form));
  assert.equal(theme.status, "pending");
  const seen = async () => ok(await call("GET", "marketplace/themes", undefined, undefined, other)).themes.filter((t: any) => t.id === theme.id).length;
  assert.equal(await seen(), 0);
  assert.equal((await call("GET", `marketplace/themes/${theme.id}`, undefined, undefined, other)).status, 404);
  assert.equal((await call("GET", "platform/marketplace-themes")).status, 403);
  assert.equal((await call("PATCH", `platform/marketplace-themes/${theme.id}`, { status: "approved" })).status, 403);

  await ctx.db.withPlatformScope((tx) => tx.execute(sql`UPDATE users SET is_platform_super_admin = true WHERE id = ${other.userId}`));
  assert.equal(ok(await call("GET", "platform/marketplace-themes", undefined, undefined, other)).themes.some((t: any) => t.id === theme.id && t.values.heroHeading === "Eid look"), true);
  assert.equal((await call("PATCH", `platform/marketplace-themes/${theme.id}`, { status: "rejected" }, undefined, other)).status, 400, "a reason is needed");
  ok(await call("PATCH", `platform/marketplace-themes/${theme.id}`, { status: "approved" }, undefined, other));
  assert.equal(await seen(), 1);
  for (const who of [other, other, tenant]) ok(await call("POST", "marketplace/installs", { key: theme.id }, undefined, who));
  assert.equal(ok(await call("GET", "marketplace/themes")).installs[theme.id], 1);
  ok(await call("DELETE", `marketplace/themes/${theme.id}`));
  assert.equal(await seen(), 0);
});
