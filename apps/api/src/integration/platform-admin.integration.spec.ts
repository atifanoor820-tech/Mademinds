import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { sql } from "drizzle-orm";
import { authHeaders, createTestApp, parseJsonBody, registerTenant, RegisteredTenant, TestAppContext } from "./test-harness";

let ctx: TestAppContext;
let admin: RegisteredTenant;
let brand: RegisteredTenant;

const list = async (query: Record<string, string>, who = admin) => {
  const res = await ctx.app.inject({
    method: "GET",
    url: `/api/v1/platform/users?${new URLSearchParams(query)}`,
    headers: authHeaders(who.cookie, ctx.origin, { "x-workspace-id": who.workspaceId }),
  });
  return { status: res.statusCode, raw: res.body, body: parseJsonBody(res) };
};

before(async () => {
  ctx = await createTestApp();
  admin = await registerTenant(ctx, "platform-admin");
  brand = await registerTenant(ctx, "platform-brand");
  await ctx.db.withPlatformScope(async (tx) => {
    await tx.execute(sql`UPDATE users SET is_platform_super_admin = true WHERE id = ${admin.userId}`);
    await tx.execute(sql`UPDATE subscriptions SET plan_code = 'growth' WHERE workspace_id = ${brand.workspaceId}`);
  });
});
after(async () => ctx.cleanup());

test("only a super-admin sees the registered users", async () => {
  assert.equal((await list({}, brand)).status, 403);
});

test("users come with their workspaces and plans, without secrets, and can be searched and filtered", async () => {
  const found = await list({ search: brand.email.toUpperCase() });
  assert.equal(found.status, 200, found.raw);
  assert.equal(found.body.total, 1);
  const [user] = found.body.users;
  assert.equal(user.email, brand.email);
  assert.deepEqual(user.workspaces.map((w: any) => [w.workspaceId, w.planCode]), [[brand.workspaceId, "growth"]]);
  assert.ok(user.createdAt && user.workspaces[0].roleName);
  assert.doesNotMatch(found.raw, /password|totp|recovery/i);

  assert.equal((await list({ search: user.workspaces[0].name })).body.users.some((u: any) => u.id === brand.userId), true, "by workspace name");
  assert.equal((await list({ search: brand.email, plan: "growth" })).body.total, 1);
  assert.equal((await list({ search: brand.email, plan: "scale" })).body.total, 0);
  assert.equal((await list({ search: "%" })).body.total, 0, "% is searched as a character");
  await ctx.db.withPlatformScope((tx) => tx.execute(sql`UPDATE subscriptions SET plan_code = 'starter' WHERE workspace_id = ${brand.workspaceId}`));
  assert.equal((await list({ search: brand.email, plan: "launch" })).body.total, 1, "starter is the old name of launch");
});

test("the list is paged", async () => {
  const mark = `paged-${admin.userId.slice(0, 8)}`;
  await ctx.db.withPlatformScope((tx) => tx.execute(sql`INSERT INTO users (email, name, password_hash) SELECT ${mark} || g || '@example.com', 'Paged', 'x' FROM generate_series(1, 60) g`));
  try {
    const [one, two] = [await list({ search: mark }), await list({ search: mark, page: "2" })];
    assert.deepEqual([one.body.total, one.body.users.length, two.body.users.length], [60, 50, 10]);
    assert.equal(new Set([...one.body.users, ...two.body.users].map((u: any) => u.id)).size, 60);
    assert.deepEqual(one.body.users[0].workspaces, []);
  } finally {
    await ctx.db.withPlatformScope((tx) => tx.execute(sql`DELETE FROM users WHERE email LIKE ${mark + "%"}`));
  }
});
