import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CARD_STARTS, editableCard, hasOwnCard, layerAt, LAYER_TYPES, newLayer, resizeBox, startDrawing, strokeShape } from "../lib/storeCard.js";
import { blankValues, previewStore, publishPatch, valuesFromSettings } from "../lib/storeDraft.js";

test("a brush stroke becomes a box with points inside it", () => {
  assert.deepEqual(strokeShape([[10, 20], [60, 70], [110, 20]]), { x: 10, y: 20, w: 100, h: 50, points: [0, 0, 500, 1000, 1000, 0] });
  assert.deepEqual(strokeShape([[5, 5]]), { x: 5, y: 5, w: 1, h: 1, points: [0, 0] });
  const long = strokeShape(Array.from({ length: 5000 }, (_, i) => [i * 2, (i % 7) * 3]));
  assert.ok(long.points.length <= 800);
  assert.equal(long.points.at(-2), 1000, "the end of the stroke is kept");
});

test("clicks find the front part; a line only where it is drawn", () => {
  const photo = newLayer("photo", { x: 0, y: 0, w: 300, h: 300 });
  const line = newLayer("line", strokeShape([[0, 0], [200, 200]]));
  assert.equal(layerAt([photo, line], 100, 101), line);
  assert.equal(layerAt([photo, line], 180, 20), photo);
  assert.equal(layerAt([photo, line], 10, 350), undefined);
});

test("resizing keeps the opposite side in place", () => {
  const box = { x: 10, y: 10, w: 100, h: 50 };
  assert.deepEqual(resizeBox(box, "nw", 20, 10), { x: 30, y: 20, w: 80, h: 40 });
  assert.deepEqual(resizeBox(box, "w", 500, 0), { x: 106, y: 10, w: 4, h: 50 });
  assert.deepEqual(resizeBox(box, "se", 5, 5), { x: 10, y: 10, w: 105, h: 55 });
});

test("the card is saved, previewed, published and not taken into a blank theme", () => {
  assert.equal(valuesFromSettings({}).storeCard, null);
  const card = editableCard(null, "draw");
  const values = { ...valuesFromSettings({}), storeCard: card };
  assert.deepEqual(previewStore(values).card, card);
  assert.deepEqual(valuesFromSettings(publishPatch({}, values)).storeCard, card);
  assert.equal(blankValues(values).storeCard, null);
  assert.equal(hasOwnCard(card), true);
  for (const none of [null, { ...card, mode: "" }, { mode: "code", html: " " }]) assert.equal(hasOwnCard(none), false);
});

test("every part of the designer is known to the API", () => {
  const api = readFileSync(new URL("../../api/src/modules/store-design/store-content.ts", import.meta.url), "utf8");
  const known = JSON.parse(`[${api.match(/CARD_LAYERS = new Set\(\[([^\]]+)\]/)[1]}]`);
  assert.deepEqual(known.sort(), Object.keys(LAYER_TYPES).sort());
  for (const { id } of CARD_STARTS) assert.ok(startDrawing(id).layers.every((l) => l.type in LAYER_TYPES));
});

test("the built theme files match their sources", () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  for (const file of ["mm-components.js", "mm-bridge.js", "mm-sections.css"]) assert.equal(read(`../public/theme-runtime/${file}`), read(`../../../themes/${file}`), `${file}: run npm run build:themes`);
});
