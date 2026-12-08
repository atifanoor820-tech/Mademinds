// Store data (product names, sizes, photo URLs, the store name...) is plain text. The themes build
// markup from strings, so each value has to go through the theme's esc() on its way into HTML.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const themes = join(root, "themes");
const runtime = join(root, "apps/web/public/theme-runtime");
const read = (...path) => readFileSync(join(...path), "utf8").replace(/\r\n/g, "\n");

const jsIn = (dir) => readdirSync(join(themes, dir), { recursive: true })
  .map((f) => String(f).replace(/\\/g, "/"))
  .filter((f) => f.endsWith(".js"))
  .map((f) => `${dir}/${f}`);
const sources = ["meva/app.js", "holey/app.js", ...jsIn("hero/src"), ...jsIn("hero/bustaniya/src"), ...jsIn("hero/vitrine/src")];

// Expressions that can hold text from the store, the merchant or the shopper.
const DATA = /\.(name|title|short|urdu|origin|photo|swatch|size|city|pay|text|textContent|key|no)\b|\b(img|short)\(|PHOTOS\[|\bVENDOR\b|^(name|badge|c|s|z)$|names\.join|extra\.join/;

/** Innermost ${...} values written into a line of markup, without esc() around them. */
function unescaped(code) {
  const found = [];
  code.split("\n").forEach((line, i) => {
    if (!/<\/?[a-z]/i.test(line)) return;
    for (const m of line.matchAll(/\$\{([^{}`]*)\}/g)) {
      const value = m[1].trim();
      const isUrl = /src="$/.test(line.slice(0, m.index)); // a whole src or data-src value
      if (value.startsWith("esc(") || !(isUrl || DATA.test(value))) continue;
      if (/^[^?]*\?\s*(["'])[^"']*\1\s*:\s*(["'])[^"']*\2$/.test(value)) continue; // picks between fixed strings
      if (value.includes("esc(")) continue; // a fixed string or an escaped value
      if (/(fill|stroke)="$/.test(line.slice(0, m.index))) continue; // colours of the theme's own drawings
      found.push(`${i + 1}: \${${value}}`);
    }
  });
  return found;
}

test("the check notices store data that is not escaped", () => {
  for (const bad of [
    "<h3>${it.name}</h3>",
    '<img src="${img(s.front)}">',
    '<span class="char">${c}</span>',
    "<span class=\"char\">${c === ' ' ? '&nbsp;' : c}</span><b>${s.name}</b>",
    '<span class="line">${el.textContent}</span>',
  ]) assert.notEqual(unescaped(bad).length, 0, bad);
  assert.deepEqual(unescaped('<h3 class="${i ? "" : "on"}">${esc(it.name)}</h3>'), []);
});

// The demo-only announcement lists are fixed text in the theme, not store data.
const DEMO_ONLY = /if \(!window\.MM\) \$\("#strip"\)|if \(msgs\.length\)/;

test("themes escape store data before it goes into HTML", () => {
  for (const file of sources) {
    const code = read(themes, file).split("\n").map((l) => (DEMO_ONLY.test(l) ? "" : l)).join("\n");
    assert.deepEqual(unescaped(code), [], file);
  }
});

test("every theme's esc() neutralises text and attribute values", () => {
  for (const file of ["meva/app.js", "holey/app.js", "hero/src/data.js", "hero/bustaniya/src/data.js"]) {
    const body = read(themes, file).match(/const esc = (.+);\n/)?.[1];
    assert.ok(body, `${file} has no esc()`);
    const esc = new Function(`return ${body}`)();
    assert.equal(esc(`<img src=x onerror="a('b')"> & co`), "&#60;img src=x onerror=&#34;a(&#39;b&#39;)&#34;&#62; &#38; co", file);
    assert.equal(esc(undefined), "", file);
    assert.equal(esc(42), "42", file);
  }
});

test("the published themes are built from these sources", () => {
  for (const name of ["meva", "holey"]) {
    assert.equal(read(runtime, name, "app.js"), read(themes, name, "app.js"), `${name}: run npm run build:themes`);
  }
  for (const name of ["nikey", "bustaniya"]) {
    const bundles = readdirSync(join(runtime, name), { recursive: true }).map(String).filter((f) => f.endsWith(".js"));
    assert.ok(bundles.some((f) => /&<>"'\]\/g/.test(read(runtime, name, f))), `${name}: run npm run build:themes`);
  }
});
