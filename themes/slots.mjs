// Reads the editable slots (data-mm-* attributes, see mm-bridge.js) out of a theme's index.html.
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');

/** Default text of a slot in the editor's plain-text form: <br> = new line, emphasis = *stars*. */
function plain(html, emTag) {
  return decode(
    html
      .replace(/\s+/g, " ")
      .replace(/\s*<br\s*\/?>\s*/g, "\n")
      .replace(new RegExp(`<(em|${emTag})\\b[^>]*>(.*?)</\\1>`, "g"), "*$2*")
      .replace(/<[^>]+>/g, "")
      .trim(),
  );
}

export function readSlots(html) {
  const out = { hero: [], texts: [], images: [], blocks: [], sections: /\sdata-mm-sections[\s>]/.test(html), menu: /\sdata-mm-menu[\s>]/.test(html), footer: /\sdata-mm-footer[\s>]/.test(html) };
  for (const m of html.matchAll(/<([a-zA-Z][a-zA-Z0-9]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*\/?>/g)) {
    const [tagHtml, tag, rawAttrs] = m;
    const a = Object.fromEntries([...rawAttrs.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map((x) => [x[1], decode(x[2] ?? "")]));
    const reload = tag === "template"; // read once by the theme's script
    const label = a["data-mm-label"];
    const need = (key) => {
      if (!label) throw new Error(`Theme slot "${key}" has no data-mm-label`);
    };
    for (const [attr, bucket] of [["data-mm-text", "texts"], ["data-mm-image", "images"]]) {
      const key = a[attr];
      if (!key) continue;
      if (key.startsWith("hero.")) {
        out.hero.push(key.slice(5));
        continue;
      }
      need(key);
      const start = m.index + tagHtml.length;
      const body = attr === "data-mm-text" ? html.slice(start, html.indexOf(`</${tag}>`, start)) : "";
      out[bucket].push({ key, label, ...(attr === "data-mm-text" ? { default: plain(body, a["data-mm-em"] || "em") } : {}), ...(reload ? { reload } : {}) });
    }
    if (a["data-mm-block"]) {
      need(a["data-mm-block"]);
      out.blocks.push({ key: a["data-mm-block"], label });
    }
  }
  return out;
}
