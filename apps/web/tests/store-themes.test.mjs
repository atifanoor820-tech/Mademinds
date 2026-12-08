import assert from "node:assert/strict";
import { test } from "node:test";
import { strToU8, zipSync } from "fflate";
import { parseGithub, prepareCode } from "../lib/storeCode.js";
import { unpackRepo } from "../lib/storeCodeZip.js";
import { contrast } from "../lib/storeDesign.js";
import { draftPatch, goLivePatch, storeDrafts, valuesFromSettings } from "../lib/storeDraft.js";

test("a new theme is saved beside the live one and replaces it when published", () => {
  const live = { heroHeading: "Live", storeThemeName: "Summer", branding: { brandName: "Zari" }, storeDraft: { updatedAt: "t0", values: valuesFromSettings({ heroHeading: "Half done" }) } };
  let settings = { ...live, ...draftPatch(live, { id: "a", name: "Eid", values: valuesFromSettings({ heroHeading: "Eid" }) }, "t1") };
  settings = { ...settings, ...draftPatch(settings, { id: "b", name: "Winter", values: valuesFromSettings({}) }, "t2") };
  settings = { ...settings, ...draftPatch(settings, { id: "a", name: "Eid sale", values: valuesFromSettings({ heroHeading: "Eid sale" }) }, "t3") };
  assert.deepEqual(storeDrafts(settings).map((d) => [d.id, d.name, d.updatedAt]), [["a", "Eid sale", "t3"], ["b", "Winter", "t2"]]);
  assert.equal(settings.heroHeading, "Live", "saving a theme does not touch the live store");

  const after = { ...settings, ...goLivePatch(settings, storeDrafts(settings)[0], "t4") };
  assert.equal(after.heroHeading, "Eid sale");
  assert.equal(after.storeThemeName, "Eid sale");
  assert.equal(after.branding.brandName, "Zari");
  assert.equal(after.storeDraft, null);
  assert.deepEqual([after.storeVersions[0].name, after.storeVersions[0].values.heroHeading], ["Summer", "Live"]);
  assert.deepEqual(storeDrafts(after).map((d) => [d.name, d.values.heroHeading]), [["Summer (changes)", "Half done"], ["Winter", ""]], "unpublished changes are kept");
});

test("GitHub links: repository, branch and folder", () => {
  const read = (link) => {
    const r = parseGithub(link);
    return r && [r.owner, r.repo, r.ref, r.folder];
  };
  assert.deepEqual(read("https://github.com/zari/store"), ["zari", "store", "HEAD", ""]);
  assert.deepEqual(read(" github.com/zari/store.git?tab=readme#x "), ["zari", "store", "HEAD", ""]);
  assert.deepEqual(read("git@github.com:zari/store.git"), ["zari", "store", "HEAD", ""]);
  assert.deepEqual(read("zari/store"), ["zari", "store", "HEAD", ""]);
  assert.deepEqual(read("https://github.com/zari/store/tree/main/sites/eid%20sale/"), ["zari", "store", "main", "sites/eid sale"]);
  for (const bad of ["", "zari", "https://gitlab.com/a/b", "https://github.com/a/b/pull/3", "https://github.com/../x", "https://github.com/a/b/tree", "%%%/x"]) assert.equal(read(bad), null, bad);
  const saved = parseGithub("https://github.com/zari/store/tree/main/dist").label;
  assert.deepEqual(read(`github.com/${saved}`), ["zari", "store", "main", "dist"], "the saved name finds the same place again");
});

test("a repository zip gives the linked folder only", async () => {
  const zip = zipSync({ "store-main/README.md": strToU8("x"), "store-main/index.html": strToU8("root"), "store-main/site/index.html": strToU8("site"), "store-main/site/a.css": strToU8("a{}") });
  assert.deepEqual(prepareCode(await unpackRepo(zip, "site")).files.map((f) => f.path).sort(), ["a.css", "index.html"]);
  assert.equal(new TextDecoder().decode(prepareCode(await unpackRepo(zip, "")).files.find((f) => f.path === "index.html").bytes), "root");
  await assert.rejects(unpackRepo(zip, "nope"), /no folder "nope"/);
});

test("contrast", () => {
  assert.equal(Math.round(contrast("#000000", "#ffffff")), 21);
  assert.equal(contrast("#777777", "#777777"), 1);
});
