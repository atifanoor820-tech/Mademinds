import assert from "node:assert/strict";
import { test } from "node:test";
import { IS_PUBLIC_ROUTE_KEY, PERMISSIONS_METADATA_KEY } from "../../common/decorators/permissions.decorator";
import { isStoreDesigned } from "../workspaces/onboarding-progress";
import { StoreCodeController } from "./store-code.controller";
import { downloadRepo, isCodePath, publicStoreCode } from "./store-code";

const STORE = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const [A, B, C] = ["a", "b", "c"].map((c) => `${c.repeat(8)}-aaaa-4aaa-8aaa-${c.repeat(12)}`);

function setup(settings: Record<string, any> = {}) {
  const objects = new Map<string, Buffer>();
  const r2 = {
    putObject: async (key: string, body: Buffer) => void objects.set(key, body),
    getObject: async (key: string) => objects.get(key) || null,
    listObjects: async (prefix: string) => [...objects].filter(([k]) => k.startsWith(prefix)).map(([key, b]) => ({ key, size: b.length })),
    deleteObjects: async (keys: string[]) => keys.forEach((k) => objects.delete(k)),
  };
  const controller = new StoreCodeController(r2 as any, { checkRateLimit: async () => ({ allowed: true }) } as any, {} as any) as any;
  const row = { id: STORE, settings };
  controller.store = async () => row;
  controller.save = async (_t: unknown, _id: string, change: (c: any) => any) => {
    const raw = row.settings.storeCode || {};
    row.settings = { ...row.settings, storeCode: change({ latest: raw.latest || null, live: raw.live || null }) };
    return row.settings;
  };
  const tenant = { workspaceId: "w" };
  const send = (upload: string, files: Record<string, string>) =>
    controller.addFiles(tenant, { upload, files: Object.entries(files).map(([path, text]) => ({ path, data: Buffer.from(text).toString("base64") })) });
  return { controller, objects, row, tenant, send };
}

test("uploaded code: only plain paths with known file types are accepted", () => {
  for (const ok of ["index.html", "assets/app-D0aw6nU3.js", "img/my photo (1).jpg", "fonts/a.woff2", "تصویر.png"]) assert.equal(isCodePath(ok), true, ok);
  for (const bad of ["../index.html", "a/../../b.js", "/index.html", "a//b.js", ".env", "a/.git/x.js", "run.php", "x.exe", "a\b.js", "a%2e.js", "a?b.js", "a#b.js", "noext", "x.constructor", "", null, 5]) {
    assert.equal(isCodePath(bad), false, String(bad));
  }
});

test("uploaded code: upload, publish, replace and take off the store", async () => {
  const { controller, objects, row, tenant, send } = setup({ other: 1 });
  objects.set(`store-code/${OTHER}/${A}/index.html`, Buffer.from("another store"));

  await send(A, { "index.html": "<h1>A</h1>", "css/a.css": "h1{}" });
  await controller.finish(tenant, { upload: A, name: "site.zip" });
  assert.equal(row.settings.storeCode.latest.files, 2);
  assert.equal(publicStoreCode(row.settings), null, "an upload is not live before the merchant says so");
  await controller.setLive(tenant, { upload: A });
  assert.deepEqual(publicStoreCode(row.settings), { id: A });
  assert.equal(isStoreDesigned(row.settings), true);
  await assert.rejects(send(A, { "index.html": "changed" }), /already finished/);

  await send(B, { "index.html": "B" });
  await controller.finish(tenant, { upload: B });
  assert.deepEqual(publicStoreCode(row.settings), { id: A }, "the live store stays until the new upload is published");
  await send(C, { "index.html": "C" });
  await controller.finish(tenant, { upload: C });
  assert.deepEqual([...new Set([...objects.keys()].map((k) => k.split("/").slice(1, 3).join("/")))].sort(), [`${STORE}/${A}`, `${STORE}/${C}`, `${OTHER}/${A}`].sort());

  await assert.rejects(controller.setLive(tenant, { upload: B }), /newer upload/);
  await controller.setLive(tenant, { upload: null });
  assert.equal(publicStoreCode(row.settings), null);
  assert.equal(row.settings.other, 1);
});

test("uploaded code: an upload without index.html is refused and removed", async () => {
  const { controller, objects, row, tenant, send } = setup();
  await send(A, { "pages/about.html": "x" });
  await assert.rejects(controller.finish(tenant, { upload: A }), /no index\.html/);
  assert.equal(objects.size, 0);
  assert.equal(row.settings.storeCode, undefined);
  await assert.rejects(send(A, { "../x.html": "x" }), /not allowed/);
  await assert.rejects(send("../../etc", { "index.html": "x" }), /not valid/);
});

test("uploaded code: settings with junk never reach the storefront, and routes are protected", () => {
  for (const live of [null, "x", { id: "../../a" }, { id: 5 }, { id: "<script>" }]) assert.equal(publicStoreCode({ storeCode: { live } }), null);
  const p = StoreCodeController.prototype;
  for (const fn of [p.addFiles, p.finish, p.setLive]) assert.deepEqual(Reflect.getMetadata(PERMISSIONS_METADATA_KEY, fn), ["settings:manage"]);
  assert.equal(Reflect.getMetadata(IS_PUBLIC_ROUTE_KEY, p.file), true);
});

test("GitHub import asks only GitHub's zip address, with a size limit and no odd names", async () => {
  const real = globalThis.fetch;
  const asked: string[] = [];
  let answer = () => new Response(Buffer.from("PK-zip"));
  globalThis.fetch = (async (url: string) => (asked.push(String(url)), answer())) as any;
  try {
    const { controller } = setup() as any;
    const call = async (body: unknown) => {
      let sent: any;
      const reply: any = { header: () => reply, send: (b: unknown) => (sent = b) };
      await controller.github({ workspaceId: "w" }, body, reply);
      return String(sent);
    };
    assert.equal(await call({ owner: "zari", repo: "my.store" }), "PK-zip");
    assert.equal(await call({ owner: "zari", repo: "store", ref: "feature/new-1.0" }), "PK-zip");
    assert.deepEqual(asked, ["https://codeload.github.com/zari/my.store/zip/HEAD", "https://codeload.github.com/zari/store/zip/feature/new-1.0"]);

    for (const bad of [{ owner: "..", repo: "x" }, { owner: "a/b", repo: "x" }, { owner: "a", repo: "x?y" }, { owner: "a", repo: "b", ref: "../../x" }, { owner: "a", repo: "b", ref: "/x" }, {}])
      await assert.rejects(call(bad), /not a link/);
    assert.equal(asked.length, 2);

    answer = () => new Response("", { status: 404 });
    await assert.rejects(call({ owner: "a", repo: "b" }), /no public repository/);
    answer = () => new Response(Buffer.alloc(20));
    await assert.rejects(downloadRepo("a", "b", "HEAD", 10), /larger than/);
    answer = () => {
      throw new TypeError("fetch failed");
    };
    await assert.rejects(call({ owner: "a", repo: "b" }), /did not answer/);
  } finally {
    globalThis.fetch = real;
  }
});
