/**
 * Reports what happens on a store to the seller's own ad accounts from the server: Meta Conversions API,
 * TikTok Events API and Google Analytics (Measurement Protocol). Browser pixels send the same event ids, so the
 * platforms count each event once, and still get it when a browser blocks the pixel.
 */
import { createHash } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { CryptoService } from "../../common/crypto.service";
import { loadEntitlements } from "../../common/plan-limits";
import { DatabaseService } from "../../db";
import { orderItems, orders, pixelEvents, stores } from "../../db/schema";

const short = (max: number) => z.string().trim().max(max).optional().catch(undefined);
/** Ids the shopper's browser got from the seller's own pixels. */
export const TrackingContextSchema = z.object({
  fbp: short(120),
  fbc: short(400),
  ttp: short(120),
  ttclid: short(500),
  gaClientId: short(80),
  gaSessionId: short(40),
  url: short(500),
});
export type TrackingContext = z.infer<typeof TrackingContextSchema> & { ip?: string; userAgent?: string };

type ReqLike = { ip?: string; headers?: Record<string, unknown> } | undefined;
export function readTrackingContext(input: unknown, req: ReqLike): TrackingContext {
  const parsed = TrackingContextSchema.safeParse(input);
  return {
    ...(parsed.success ? parsed.data : {}),
    ip: String(req?.ip || "").slice(0, 64) || undefined,
    userAgent: String(req?.headers?.["user-agent"] || "").slice(0, 400) || undefined,
  };
}

/** Our event name → the name each platform uses. The browser pixels (web/lib/tracking.js) use the same names. */
const EVENT_NAMES = {
  PageView: { meta: "PageView", tiktok: "Pageview" },
  ViewContent: { meta: "ViewContent", tiktok: "ViewContent" },
  Search: { meta: "Search", tiktok: "Search" },
  AddToCart: { meta: "AddToCart", tiktok: "AddToCart" },
  InitiateCheckout: { meta: "InitiateCheckout", tiktok: "InitiateCheckout" },
  Purchase: { meta: "Purchase", tiktok: "CompletePayment" },
} as const;
export type TrackedEvent = keyof typeof EVENT_NAMES;
/** Purchases are only ever reported by the server, from the saved order. */
export const BROWSER_EVENTS = ["PageView", "ViewContent", "Search", "AddToCart", "InitiateCheckout"] as const;

export type TrackingConfig = {
  metaPixelId: string;
  metaToken: string;
  metaTestCode: string;
  tiktokPixelId: string;
  tiktokToken: string;
  tiktokTestCode: string;
  ga4Id: string;
  ga4Secret: string;
  consentBanner: boolean;
};

const match = (v: unknown, rx: RegExp) => {
  const s = String(v || "").trim();
  return rx.test(s) ? s : "";
};
/** The ids that go into script tags on the store, so only well-formed ones pass. */
export function publicPixels(settings: unknown) {
  const d = ((settings as any)?.domainSettings || {}) as Record<string, unknown>;
  return {
    metaPixelId: match(d.metaPixelId, /^\d{5,25}$/),
    analyticsMeasurementId: match(d.analyticsMeasurementId, /^G-[A-Z0-9]{4,20}$/i),
    googleAdsId: match(d.googleAdsId, /^AW-\d{5,20}$/i),
    googleAdsLabel: match(d.googleAdsLabel, /^[A-Za-z0-9_-]{5,60}$/),
    tiktokPixelId: match(d.tiktokPixelId, /^[A-Z0-9]{10,40}$/i),
    consentBanner: d.consentBanner === true,
  };
}

export type ServerEvent = {
  name: TrackedEvent;
  id: string;
  at: Date;
  valueMinor: number;
  currency: string;
  contents: Array<{ id: string; title?: string; quantity: number; priceMinor: number }>;
  orderNumber?: string;
  search?: string;
  user: TrackingContext & { email?: string; phone?: string; name?: string; city?: string; country?: string; externalId?: string };
};

const sha = (v: string) => createHash("sha256").update(v).digest("hex");
const hashed = (v?: string) => (v ? sha(v) : undefined);
const DIAL_CODES: Record<string, string> = {
  PK: "92", IN: "91", AE: "971", SA: "966", QA: "974", KW: "965", OM: "968", BH: "973", US: "1", CA: "1", GB: "44", AU: "61", BD: "880",
  EG: "20", TR: "90", MY: "60", DE: "49", FR: "33", IT: "39", ES: "34", NL: "31", ZA: "27", NG: "234", KE: "254", LK: "94", NZ: "64", SG: "65",
};
/** Digits with the country code, which is what the platforms hash. */
export function internationalDigits(phone: string, country?: string): string {
  const raw = phone.trim();
  const digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+")) return digits;
  if (digits.startsWith("00")) return digits.slice(2);
  const dial = DIAL_CODES[String(country || "").toUpperCase()];
  if (!dial) return digits;
  if (digits.startsWith("0")) return dial + digits.slice(1);
  return digits.startsWith(dial) && digits.length > 10 ? digits : dial + digits;
}
const major = (minor: number) => Math.round(minor) / 100;

export function metaPayload(e: ServerEvent, testCode = "") {
  const [first, ...rest] = String(e.user.name || "").trim().toLowerCase().split(/\s+/);
  return {
    data: [
      {
        event_name: EVENT_NAMES[e.name].meta,
        event_time: Math.floor(e.at.getTime() / 1000),
        event_id: e.id,
        action_source: "website",
        event_source_url: e.user.url,
        user_data: {
          em: e.user.email ? [sha(e.user.email.trim().toLowerCase())] : undefined,
          ph: e.user.phone ? [sha(internationalDigits(e.user.phone, e.user.country))] : undefined,
          fn: hashed(first),
          ln: hashed(rest.join(" ")),
          ct: hashed(e.user.city?.toLowerCase().replace(/[^\p{L}]/gu, "")),
          country: hashed(e.user.country?.toLowerCase()),
          external_id: hashed(e.user.externalId),
          client_ip_address: e.user.ip,
          client_user_agent: e.user.userAgent,
          fbp: e.user.fbp,
          fbc: e.user.fbc,
        },
        custom_data: {
          currency: e.currency,
          value: major(e.valueMinor),
          content_type: "product",
          content_ids: e.contents.map((c) => c.id),
          contents: e.contents.map((c) => ({ id: c.id, quantity: c.quantity, item_price: major(c.priceMinor) })),
          order_id: e.orderNumber,
          search_string: e.search,
        },
      },
    ],
    ...(testCode ? { test_event_code: testCode } : {}),
  };
}

export function tiktokPayload(e: ServerEvent, pixelId: string, testCode = "") {
  return {
    event_source: "web",
    event_source_id: pixelId,
    ...(testCode ? { test_event_code: testCode } : {}),
    data: [
      {
        event: EVENT_NAMES[e.name].tiktok,
        event_time: Math.floor(e.at.getTime() / 1000),
        event_id: e.id,
        user: {
          email: e.user.email ? sha(e.user.email.trim().toLowerCase()) : undefined,
          phone: e.user.phone ? sha(`+${internationalDigits(e.user.phone, e.user.country)}`) : undefined,
          external_id: hashed(e.user.externalId),
          ttp: e.user.ttp,
          ttclid: e.user.ttclid,
          ip: e.user.ip,
          user_agent: e.user.userAgent,
        },
        page: { url: e.user.url },
        properties: {
          currency: e.currency,
          value: major(e.valueMinor),
          content_type: "product",
          contents: e.contents.map((c) => ({ content_id: c.id, content_name: c.title, quantity: c.quantity, price: major(c.priceMinor) })),
          order_id: e.orderNumber,
          query: e.search,
        },
      },
    ],
  };
}

/** Only purchases go to Google from the server: it drops a repeat of the same transaction_id, but not of other events. */
export function ga4Payload(e: ServerEvent) {
  return {
    client_id: e.user.gaClientId,
    events: [
      {
        name: "purchase",
        params: {
          transaction_id: e.orderNumber,
          value: major(e.valueMinor),
          currency: e.currency,
          session_id: e.user.gaSessionId,
          engagement_time_msec: 1,
          items: e.contents.map((c) => ({ item_id: c.id, item_name: c.title, quantity: c.quantity, price: major(c.priceMinor) })),
        },
      },
    ],
  };
}

type Delivery = { ok: boolean; status?: number; error?: string };

@Injectable()
export class TrackingService {
  private readonly logger = new Logger(TrackingService.name);
  /** Overridable in tests. */
  fetchImpl: typeof fetch = (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });

  constructor(
    private readonly dbService: DatabaseService,
    private readonly crypto: CryptoService,
  ) {}

  private secret(d: Record<string, unknown>, name: string): string {
    const encrypted = String(d[`${name}Encrypted`] || "");
    if (!encrypted) return "";
    try {
      return this.crypto.decryptJson<{ token?: string }>(encrypted).token || "";
    } catch {
      return "";
    }
  }

  readConfig(settings: unknown): TrackingConfig {
    const d = ((settings as any)?.domainSettings || {}) as Record<string, unknown>;
    const pixels = publicPixels(settings);
    return {
      metaPixelId: pixels.metaPixelId,
      metaToken: this.secret(d, "metaCapiAccessToken"),
      metaTestCode: String(d.metaTestEventCode || "").trim(),
      tiktokPixelId: pixels.tiktokPixelId,
      tiktokToken: this.secret(d, "tiktokAccessToken"),
      tiktokTestCode: String(d.tiktokTestEventCode || "").trim(),
      ga4Id: pixels.analyticsMeasurementId,
      ga4Secret: this.secret(d, "ga4ApiSecret"),
      consentBanner: pixels.consentBanner,
    };
  }

  private async post(url: string, body: unknown, headers: Record<string, string> = {}): Promise<Delivery & { json: any }> {
    try {
      const res = await this.fetchImpl(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      return { ok: res.ok, status: res.status, json };
    } catch {
      // The address can hold an access token, so the original error is not passed on.
      return { ok: false, error: "Could not reach the platform.", json: {} };
    }
  }

  async deliver(cfg: TrackingConfig, e: ServerEvent): Promise<Record<string, Delivery>> {
    const out: Record<string, Delivery> = {};
    const jobs: Promise<void>[] = [];
    if (cfg.metaPixelId && cfg.metaToken) {
      jobs.push(
        this.post(`https://graph.facebook.com/v21.0/${cfg.metaPixelId}/events`, { ...metaPayload(e, cfg.metaTestCode), access_token: cfg.metaToken }).then((r) => {
          out.meta = { ok: r.ok, status: r.status, ...(r.ok ? {} : { error: String(r.json?.error?.message || r.error || `HTTP ${r.status}`).slice(0, 300) }) };
        }),
      );
    }
    if (cfg.tiktokPixelId && cfg.tiktokToken) {
      jobs.push(
        this.post("https://business-api.tiktok.com/open_api/v1.3/event/track/", tiktokPayload(e, cfg.tiktokPixelId, cfg.tiktokTestCode), { "Access-Token": cfg.tiktokToken }).then((r) => {
          // TikTok answers 200 with a code for errors.
          const ok = r.ok && Number(r.json?.code) === 0;
          out.tiktok = { ok, status: r.status, ...(ok ? {} : { error: String(r.json?.message || r.error || `HTTP ${r.status}`).slice(0, 300) }) };
        }),
      );
    }
    if (cfg.ga4Id && cfg.ga4Secret && e.name === "Purchase" && e.user.gaClientId) {
      jobs.push(
        this.post(`https://www.google-analytics.com/mp/collect?measurement_id=${cfg.ga4Id}&api_secret=${encodeURIComponent(cfg.ga4Secret)}`, ga4Payload(e)).then((r) => {
          out.google = { ok: r.ok, status: r.status, ...(r.ok ? {} : { error: r.error || `HTTP ${r.status}` }) };
        }),
      );
    }
    await Promise.all(jobs);
    return out;
  }

  /** Saves the event for the seller's dashboard and, if the plan and settings allow, sends it to the platforms. */
  async record(workspaceId: string, storeId: string, settings: unknown, e: ServerEvent) {
    const allowed = await this.dbService.withTenant(workspaceId, (tx) => loadEntitlements(tx, workspaceId), storeId);
    const deliveries = allowed.entitlements.serverTracking ? await this.deliver(this.readConfig(settings), e) : {};
    const results = Object.values(deliveries);
    const failed = results.filter((r) => !r.ok);
    await this.dbService.withTenant(
      workspaceId,
      (tx) =>
        tx.insert(pixelEvents).values({
          workspaceId,
          storeId,
          eventName: e.name,
          eventId: e.id,
          // "browser": seen on the store but not sent on by us, so it says nothing about delivery.
          source: results.length ? "server" : "browser",
          success: !failed.length,
          httpStatus: (failed[0] || results[0])?.status || null,
          eventSourceUrl: e.user.url || null,
          valueMinor: e.valueMinor || null,
          currencyCode: e.currency,
          contentIds: e.contents.map((c) => c.id),
          emailHashed: Boolean(e.user.email),
          phoneHashed: Boolean(e.user.phone),
          errorMessage: failed.map((f) => f.error).filter(Boolean).join(" | ") || null,
          deliveries,
        }),
      storeId,
    );
    return deliveries;
  }

  /** Sends the Purchase event for an order once, after it was placed (COD, transfer) or paid (online). */
  async reportPurchase(workspaceId: string, storeId: string, orderId: string) {
    const eventId = `order-${orderId}`;
    try {
      const data = await this.dbService.withTenant(
        workspaceId,
        async (tx) => {
          const [order] = await tx.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.storeId, storeId))).for("update").limit(1);
          if (!order) return null;
          const [seen] = await tx.select({ id: pixelEvents.id }).from(pixelEvents).where(and(eq(pixelEvents.storeId, storeId), eq(pixelEvents.eventId, eventId))).limit(1);
          const snapshot = (order.paymentSnapshot || {}) as Record<string, any>;
          if (seen || snapshot.purchaseReported) return null;
          const { tracking, ...rest } = snapshot;
          // The visitor's address and browser are only kept until this moment.
          await tx.update(orders).set({ paymentSnapshot: { ...rest, purchaseReported: true } }).where(eq(orders.id, order.id));
          const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
          const [store] = await tx.select({ settings: stores.settings }).from(stores).where(eq(stores.id, storeId)).limit(1);
          return { order, items, tracking: tracking as TrackingContext | undefined, settings: store?.settings };
        },
        storeId,
      );
      if (!data) return;
      const { order, items, tracking, settings } = data;
      // With a consent banner on, no context means the shopper did not agree.
      if (!tracking && publicPixels(settings).consentBanner) return;
      const ship = (order.shippingSnapshot || {}) as Record<string, any>;
      await this.record(workspaceId, storeId, settings, {
        name: "Purchase",
        id: eventId,
        at: new Date(),
        valueMinor: order.totalMinor,
        currency: order.currencyCode,
        orderNumber: order.orderNumber,
        contents: items.map((i) => ({ id: String(i.productId || i.sku || i.id), title: i.title, quantity: i.quantity, priceMinor: i.unitPriceMinor })),
        user: {
          ...(tracking || {}),
          email: ship.email || undefined,
          phone: ship.phone || undefined,
          name: ship.fullName || undefined,
          city: ship.city || undefined,
          country: ship.countryCode || undefined,
          externalId: order.customerId || undefined,
        },
      });
    } catch (err: any) {
      this.logger.warn(`Purchase event for order ${orderId} was not reported: ${err?.message || err}`);
    }
  }
}
