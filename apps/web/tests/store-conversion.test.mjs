import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { cityOptions } from "../lib/cities.js";
import { shrinkImage } from "../lib/shrinkImage.js";
import { photo, setMediaBases, sized, uploadPath } from "../lib/storeImage.js";
import { pageSettings } from "../lib/storePages.js";

const PATH = "/workspaces/1a-2b/stores/3c-4d/products/1700-abc.jpg";

test("only photos uploaded to the store get a smaller address", () => {
  setMediaBases(["https://app.example.test", "https://media.example.test"]);
  assert.equal(sized(PATH, 100), `${PATH}?w=160`);
  assert.equal(sized(`https://media.example.test${PATH}`, 700), `${PATH}?w=960`);
  assert.equal(sized(PATH, 5000), `${PATH}?w=1600`);
  for (const other of [`https://evil.example.test${PATH}`, "https://cdn.example.test/a.jpg", "data:image/png;base64,AA", "/workspaces/a/stores/b/../../secret.jpg", "/workspaces/a/stores/b/c/d.svg", ""]) {
    assert.equal(uploadPath(other), "", other);
    assert.equal(sized(other, 160), other);
  }
});

test("photos load late, except the first one of a page", () => {
  const card = photo(PATH, { sizes: "50vw", max: 640 });
  assert.equal(card.loading, "lazy");
  assert.equal(card.srcSet.split(", ").at(-1), `${PATH}?w=640 640w`);
  assert.deepEqual(photo("https://cdn.example.test/a.jpg", { first: true }), { loading: "eager", fetchPriority: "high", decoding: "async", src: "https://cdn.example.test/a.jpg" });
});

test("a large photo becomes a much smaller WebP; a broken file is left alone", async () => {
  const noise = Buffer.from(Array.from({ length: 300 * 300 * 3 }, (_, i) => (i * 7919) % 251));
  const big = await sharp(noise, { raw: { width: 300, height: 300, channels: 3 } }).resize(1800).jpeg({ quality: 95 }).toBuffer();
  const small = await shrinkImage(big, 480);
  const meta = await sharp(small).metadata();
  assert.deepEqual([meta.format, meta.width], ["webp", 480]);
  assert.ok(small.length < big.length / 3);
  assert.equal(await shrinkImage(Buffer.from("not a picture"), 480), null);
});

test("cities: the country's list, the store's own, or only those it delivers to", () => {
  const pk = cityOptions("PK");
  assert.ok(pk.includes("Karachi") && pk.includes("Lahore") && pk.length > 100);
  assert.equal(new Set(pk.map((c) => c.toLowerCase())).size, pk.length);
  const zones = [{ countries: ["PK"], cities: ["karachi", "Hunza"] }, { countries: ["PK"], cities: [] }];
  assert.ok(cityOptions("PK", zones).includes("Hunza") && cityOptions("PK", zones).includes("Lahore"));
  assert.deepEqual(cityOptions("PK", [{ countries: [], cities: ["Lahore"] }]), ["Lahore"]);
  assert.deepEqual(cityOptions("ZZ"), []);
});

test("every conversion feature is on by default and can be switched off", () => {
  const on = { product: ["showSavings", "showStock", "showStickyBar", "showSizeChart", "showTrust", "showRecent"], cart: ["showSideCart", "showFreeDelivery", "showTrust"], checkout: ["showCities", "showTotal", "showTrust"] };
  for (const [page, keys] of Object.entries(on)) {
    for (const key of keys) {
      assert.equal(pageSettings({}, page)[key], true, `${page}.${key}`);
      assert.equal(pageSettings({ storePages: { [page]: { [key]: false } } }, page)[key], false, `${page}.${key}`);
    }
  }
});
