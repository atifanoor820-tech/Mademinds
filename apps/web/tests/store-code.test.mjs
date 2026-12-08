import test from "node:test";
import assert from "node:assert/strict";
import { batches, CODE_LIMITS, CODE_SANDBOX, prepareCode, withStoreData } from "../lib/storeCode.js";
import { STARTER } from "../lib/storeCodeStarter.js";
import { textFiles, toBase64, unpackZip, zipText } from "../lib/storeCodeZip.js";
import { blankValues, isBlankHome, previewStore, publishPatch, valuesFromSettings } from "../lib/storeDraft.js";

const text = (files, path) => new TextDecoder().decode(files.find((f) => f.path === path).bytes);
const paths = (files) => files.map((f) => f.path).sort();

test("uploaded code: the starter survives zip, unpack and checks unchanged", async () => {
  const { files, skipped } = prepareCode(await unpackZip(zipText(STARTER)));
  assert.deepEqual(paths(files), ["about.html", "index.html", "style.css"]);
  assert.deepEqual(skipped, []);
  assert.equal(text(files, "index.html"), STARTER["index.html"]);
  assert.equal(Buffer.from(toBase64(files[0].bytes), "base64").toString(), text(files, files[0].path));
  await assert.rejects(unpackZip(new Uint8Array([1, 2, 3])), /could not be opened/);
});

test("uploaded code: the folder around the site, system files and unknown types are left out", () => {
  const { files, skipped } = prepareCode(
    textFiles({ "my-site/index.html": "x", "my-site/img/a.svg": "x", "my-site/run.php": "x", "__MACOSX/my-site/._index.html": "x", "my-site/.git/config": "x", "my-site/app.js.map": "x", "other/note.txt": "x" }),
  );
  assert.deepEqual(paths(files), ["img/a.svg", "index.html"]);
  assert.deepEqual(skipped, ["run.php"]);
});

test("uploaded code: a project is taken from its build folder; plain source code is explained", () => {
  const source = { "app/package.json": "{}", "app/index.html": '<script src="/src/main.jsx">', "app/src/main.jsx": "x" };
  assert.throws(() => prepareCode(textFiles(source)), /npm run build/);
  const { files } = prepareCode(textFiles({ ...source, "app/dist/index.html": "built", "app/dist/assets/a.js": "x" }));
  assert.deepEqual(paths(files), ["assets/a.js", "index.html"]);
  assert.throws(() => prepareCode(textFiles({ "about.html": "x" })), /no index\.html/);
});

test("uploaded code: root paths of a built site become relative, store links stay", () => {
  const { files } = prepareCode(
    textFiles({
      "index.html": '<link href="/assets/a.css?v=1"><img src="/img/my%20photo.png" srcset="/img/b.png 1x, /img/none.png 2x"><a href="/cart">c</a><a href="/">h</a><script src="//cdn.test/x.js"></script>',
      "pages/about.html": '<script src="/assets/a.js"></script>',
      "assets/a.css": "a{background:url(/img/b.png)} b{background:url('/none.png')}",
      "assets/a.js": 'fetch("/img/b.png")',
      "img/my photo.png": "x",
      "img/b.png": "x",
    }),
  );
  assert.equal(
    text(files, "index.html"),
    '<link href="./assets/a.css?v=1"><img src="./img/my%20photo.png" srcset="./img/b.png 1x, /img/none.png 2x"><a href="/cart">c</a><a href="/">h</a><script src="//cdn.test/x.js"></script>',
  );
  assert.equal(text(files, "pages/about.html"), '<script src="../assets/a.js"></script>');
  assert.equal(text(files, "assets/a.css"), "a{background:url(../img/b.png)} b{background:url('/none.png')}");
});

test("uploaded code: limits are explained and requests stay small", () => {
  const file = (path, length) => ({ path, bytes: new Uint8Array(length) });
  const home = file("index.html", 1);
  assert.throws(() => prepareCode([home, file("big.mp4", CODE_LIMITS.fileBytes + 1)]), /"big\.mp4" is larger than 3 MB/);
  assert.throws(() => prepareCode([home, ...Array.from({ length: 300 }, (_, i) => file(`${i}.js`, 1))]), /301 files/);
  assert.throws(() => prepareCode([home, ...Array.from({ length: 9 }, (_, i) => file(`${i}.png`, CODE_LIMITS.fileBytes))]), /most is 25 MB/);
  const groups = batches([file("a", 2), file("b", 2), file("c", 5), file("d", 1)], 5);
  assert.deepEqual(groups.map((g) => g.map((f) => f.path)), [["a", "b"], ["c"], ["d"]]);
});

test("uploaded code: it never shares the site's origin, and store data cannot break out of its script", () => {
  assert.ok(!CODE_SANDBOX.includes("allow-same-origin"));
  assert.ok(!/allow-top-navigation(\s|$)/.test(CODE_SANDBOX));
  const page = withStoreData("<!doctype html><html><head lang=x><script>mine</script></head></html>", { name: "</script><b>$&" });
  assert.ok(page.startsWith("<!doctype html><html><head lang=x><script>window.__MM_DATA__="));
  assert.ok(page.includes("\\u003c/script\\u003e\\u003cb\\u003e$&"));
  assert.ok(page.indexOf("mm-code.js") < page.indexOf("mm-bridge.js") && page.indexOf("mm-bridge.js") < page.indexOf("mine"));
  assert.ok(withStoreData("<h1>x</h1>", {}).endsWith("<h1>x</h1>"));
});

test("start from scratch: an empty home page that keeps the other pages and can be undone after publishing", () => {
  const settings = { storeTheme: { id: "meva", colors: {} }, homepageSections: [{ id: "a", type: "rich_text" }], storeMenu: { header: [{ label: "Shop", href: "products" }] }, storePages: { cart: { title: "Bag" } } };
  const live = valuesFromSettings(settings);
  const blank = blankValues(live);
  assert.equal(isBlankHome(live), false);
  assert.equal(isBlankHome(blank), true);
  assert.equal(previewStore(blank).homeAuto, false);
  assert.deepEqual([blank.storeMenu, blank.storePages], [live.storeMenu, live.storePages]);
  assert.equal(isBlankHome({ ...blank, homepageSections: [{ id: "b", type: "rich_text" }] }), false);
  const after = { ...settings, ...publishPatch(settings, blank) };
  assert.deepEqual(valuesFromSettings(after), blank);
  assert.deepEqual(valuesFromSettings(after.storeVersions[0].values), live);
  assert.equal(valuesFromSettings({}).homeAuto, true, "stores made before this keep their product list");
});
