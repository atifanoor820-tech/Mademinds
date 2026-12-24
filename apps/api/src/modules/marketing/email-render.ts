import { htmlEscape, htmlToText } from "../commerce/commerce-engine";
import type { EmailBlock } from "../../db/schema";

/**
 * A campaign's blocks as an email: tables and inline styles, because mail programs ignore most CSS. The result still holds
 * {{tokens}} that personalize() fills in for each reader, so a campaign is rendered once.
 */
export type RenderProduct = { id: string; title: string; url: string; imageUrl: string; price: string; compareAt?: string };
export type RenderStore = { name: string; url: string; logoUrl?: string; accent?: string; supportEmail?: string };

const FONT = "font-family:Arial,Helvetica,sans-serif";
const HEX = /^#[0-9a-f]{6}$/i;
const LINK_RX = /^(https?:\/\/|mailto:|tel:)/i;

/** Black or white, whichever reads better on the colour. Same rule as onColour in the web app's storeDesign.js. */
function onColour(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.299 * r + 0.587 * g + 0.114 * b > 0.62 ? "#111111" : "#ffffff";
}

/** Full address for what the merchant typed: a full link, or a page of the store such as "products" or "/collections/sale". */
export function campaignLink(raw: string, storeUrl: string): string {
  const href = String(raw || "").trim();
  if (LINK_RX.test(href)) return href;
  if (!href || href.startsWith("#") || /^[a-z][a-z0-9+.-]*:/i.test(href)) return storeUrl;
  if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(href) && !href.startsWith("/")) return `https://${href}`;
  return `${storeUrl.replace(/\/+$/, "")}/${href.replace(/^\/+/, "")}`;
}

/** Links to the store say which email they came from, so the seller's own analytics can tell. */
function tagged(url: string, storeUrl: string, campaign: string): string {
  if (!url.startsWith(storeUrl) || !campaign) return url;
  try {
    const u = new URL(url);
    u.searchParams.set("utm_source", "email");
    u.searchParams.set("utm_medium", "campaign");
    u.searchParams.set("utm_campaign", campaign);
    return u.toString();
  } catch {
    return url;
  }
}

const paragraphs = (text: string) =>
  htmlEscape(text.trim())
    .split(/\n{2,}/)
    .map((p) => p.replace(/\n/g, "<br>"));

export function renderCampaign(input: { blocks: EmailBlock[]; store: RenderStore; products: RenderProduct[]; preheader?: string; campaignKey?: string }): { html: string; links: string[] } {
  const { store } = input;
  const accent = HEX.test(store.accent || "") ? store.accent! : "#111111";
  const links: string[] = [];
  const link = (raw: string) => {
    const url = tagged(campaignLink(raw, store.url), store.url, input.campaignKey || "");
    if (!links.includes(url)) links.push(url);
    return `{{click_${links.indexOf(url)}}}`;
  };
  const row = (inner: string, padding = "10px 32px") => `<tr><td style="padding:${padding};${FONT}">${inner}</td></tr>`;
  const align = (b: { align?: string }) => `text-align:${b.align === "center" ? "center" : "start"}`;
  const img = (src: string, alt: string, style: string, width: number) => `<img src="${htmlEscape(src)}" alt="${htmlEscape(alt)}" width="${width}" style="display:block;border:0;${style}">`;

  const productCell = (p: RenderProduct) =>
    `<td width="50%" valign="top" style="padding:8px;${FONT}"><a href="${link(p.url)}" style="text-decoration:none;color:#1f1f1f">` +
    `${p.imageUrl ? img(p.imageUrl, p.title, "width:100%;height:auto;border-radius:8px", 252) : ""}` +
    `<span style="display:block;margin-top:10px;font-size:15px;font-weight:bold;line-height:1.35">${htmlEscape(p.title)}</span>` +
    `<span style="display:block;margin-top:4px;font-size:15px">${htmlEscape(p.price)}${p.compareAt ? ` <s style="color:#6b6b6b">${htmlEscape(p.compareAt)}</s>` : ""}</span></a></td>`;

  const block = (b: EmailBlock): string => {
    switch (b.type) {
      case "heading":
        return b.text.trim() ? row(`<h1 dir="auto" style="margin:0;font-size:26px;line-height:1.25;color:#1f1f1f;${align(b)}">${htmlEscape(b.text.trim())}</h1>`) : "";
      case "text":
        return b.text.trim() ? row(paragraphs(b.text).map((p) => `<p dir="auto" style="margin:0 0 12px;font-size:16px;line-height:1.6;color:#3a3a3a;${align(b)}">${p}</p>`).join("")) : "";
      case "image": {
        if (!b.url) return "";
        const picture = img(b.url, b.alt || "", "width:100%;height:auto", 600);
        return row(b.href?.trim() ? `<a href="${link(b.href)}">${picture}</a>` : picture, "10px 0");
      }
      case "button":
        return b.label.trim()
          ? row(
              `<table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr><td style="border-radius:8px;background:${accent}"><a href="${link(b.href)}" style="display:inline-block;padding:14px 28px;${FONT};font-size:16px;font-weight:bold;color:${onColour(accent)};text-decoration:none">${htmlEscape(b.label.trim())}</a></td></tr></table>`,
              "14px 32px",
            )
          : "";
      case "products": {
        const found = b.productIds.map((id) => input.products.find((p) => p.id === id)).filter((p): p is RenderProduct => Boolean(p));
        const rows: string[] = [];
        for (let i = 0; i < found.length; i += 2) rows.push(`<tr>${productCell(found[i])}${found[i + 1] ? productCell(found[i + 1]) : '<td width="50%"></td>'}</tr>`);
        return rows.length ? `<tr><td style="padding:6px 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.join("")}</table></td></tr>` : "";
      }
      case "coupon":
        return b.code.trim()
          ? row(
              `<div style="padding:18px;border:2px dashed ${accent};border-radius:10px;text-align:center">${b.text?.trim() ? `<div dir="auto" style="margin-bottom:8px;font-size:15px;color:#3a3a3a">${htmlEscape(b.text.trim())}</div>` : ""}<strong style="font-size:22px;letter-spacing:2px;color:#1f1f1f">${htmlEscape(b.code.trim())}</strong></div>`,
              "14px 32px",
            )
          : "";
      case "divider":
        return row('<div style="border-top:1px solid #e4e1db;font-size:0;line-height:0">&nbsp;</div>', "12px 32px");
    }
  };

  const name = htmlEscape(store.name);
  const header = store.logoUrl
    ? `<a href="${link(store.url)}">${`<img src="${htmlEscape(store.logoUrl)}" alt="${name}" height="48" style="display:inline-block;border:0;height:48px;width:auto;max-width:220px">`}</a>`
    : `<a href="${link(store.url)}" style="font-size:20px;font-weight:bold;color:#1f1f1f;text-decoration:none">${name}</a>`;
  const body = input.blocks.map(block).join("");
  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name}</title></head>
<body style="margin:0;padding:0;background:#f4f2ee">
<div style="display:none;max-height:0;overflow:hidden">${htmlEscape(input.preheader?.trim() || "")}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ee"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px">
<tr><td align="center" style="padding:28px 32px 14px;${FONT}">${header}</td></tr>
${body}
<tr><td style="padding:24px 32px 28px;${FONT};font-size:12px;line-height:1.6;color:#6b6b6b;text-align:center">You get this email because you are a customer or subscriber of ${name}.${store.supportEmail ? `<br>Contact: ${htmlEscape(store.supportEmail)}` : ""}<br><a href="{{unsubscribe_url}}" style="color:#6b6b6b">Unsubscribe</a></td></tr>
</table></td></tr></table>
<img src="{{pixel_url}}" alt="" width="1" height="1" style="display:block;border:0">
</body></html>`;
  return { html, links };
}

export type Reader = { name: string; storeName: string; unsubscribeUrl: string; pixelUrl: string; clickUrl: (index: number) => string };

/** Fills in one reader's name and links. `escape` is off for the subject line. */
export function personalize(template: string, reader: Reader, escape = true): string {
  const text = (v: string) => (escape ? htmlEscape(v) : v.replace(/[\r\n]+/g, " "));
  return template
    .replace(/\{\{\s*customer_name\s*\}\}/g, () => text(reader.name.trim().split(/\s+/)[0] || "there"))
    .replace(/\{\{\s*store_name\s*\}\}/g, () => text(reader.storeName))
    .replace(/\{\{click_(\d+)\}\}/g, (_, i: string) => text(reader.clickUrl(Number(i))))
    .replace(/\{\{unsubscribe_url\}\}/g, () => text(reader.unsubscribeUrl))
    .replace(/\{\{pixel_url\}\}/g, () => text(reader.pixelUrl));
}

/** The plain-text part, with addresses written out behind their labels. */
export const campaignText = (html: string) =>
  htmlToText(
    html
      .replace(/<head>[\s\S]*?<\/head>/i, "")
      .replace(/<img[^>]*>/gi, "")
      .replace(/<a [^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, label: string) => (label.replace(/<[^>]*>/g, "").trim() ? `${label} (${href})` : "")),
  )
    .split("\n")
    .map((l) => l.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
