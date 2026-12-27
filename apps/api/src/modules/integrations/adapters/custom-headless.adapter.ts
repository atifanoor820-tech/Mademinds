import { Injectable } from "@nestjs/common";
import {
  AdapterContext,
  CanonicalCustomer,
  CanonicalFulfillment,
  CanonicalOrder,
  CanonicalProduct,
  CanonicalRefund,
  CanonicalWebhookEvent,
  CommercePlatformAdapter,
  IntegrationSetupGuide,
  PaginatedAdapterResult,
} from "@commerce-os/shared";
import { CryptoService } from "../../../common/crypto.service";

/**
 * Standardized adapter for custom-built websites and headless storefronts.
 * Merchants can connect any custom e-commerce site using our Scoped API Keys
 * plus signed bidirectional webhooks (`X-MadeMinds-Signature: sha256=...`).
 */
@Injectable()
export class CustomHeadlessAdapter implements CommercePlatformAdapter {
  readonly platform = "custom_headless" as const;
  readonly displayName = "Custom / Headless Storefront";
  // Push mode: the merchant's site sends signed events to us and reads our public/scoped APIs.
  // We do not pull from, or push into, arbitrary custom backends.
  readonly capabilities = {
    catalogPull: false,
    catalogPush: false,
    orderPull: false,
    orderFulfillmentPush: false,
    inventorySync: false,
    refundsPush: false,
    webhooks: true,
  };
  readonly setup: IntegrationSetupGuide = {
    tagline: "Connect any custom site, app or headless storefront over signed webhooks and our REST API.",
    domain: {
      required: false,
      label: "Site URL (optional)",
      placeholder: "https://shop.yourbrand.com",
      help: "Used for display and a /health reachability check.",
    },
    credentialFields: [
      {
        key: "webhookSecret",
        label: "Webhook signing secret",
        type: "secret",
        required: true,
        placeholder: "Any long random string",
        help: "Sign each request body with HMAC-SHA256 (hex) and send it as X-MadeMinds-Signature.",
      },
    ],
    steps: [
      "Choose a long random webhook secret and paste it below, then click Verify & connect.",
      "From your backend, POST events to the webhook URL shown after connecting.",
      "Send headers X-MadeMinds-Topic (e.g. order.created), X-Idempotency-Key and X-MadeMinds-Signature.",
      "For reads and order creation, generate a scoped API key below or use the public storefront SDK.",
    ],
    webhookTopics: ["order.created", "order.updated", "order.cancelled", "product.upserted", "product.deleted", "inventory.updated", "customer.upserted", "refund.created"],
  };

  constructor(private readonly crypto: CryptoService) {}

  async verifyConnection(ctx: AdapterContext): Promise<{ ok: boolean; shopName?: string; error?: string }> {
    if (!ctx.externalDomain) {
      return { ok: true, shopName: "Headless API Store (Push Mode)" };
    }
    try {
      const url = this.crypto.assertSafeExternalUrl(
        ctx.externalDomain.startsWith("http") ? ctx.externalDomain : `https://${ctx.externalDomain}`,
      );
      const res = await fetch(`${url.origin}/health`, { signal: AbortSignal.timeout(8000) }).catch(() => null);
      return { ok: true, shopName: res?.ok ? url.hostname : `${url.hostname} (configured)` };
    } catch (err: unknown) {
      return { ok: false, error: err instanceof Error ? err.message : "Invalid storefront URL" };
    }
  }

  verifyWebhookSignature(
    rawBody: Buffer,
    headers: Record<string, string | undefined>,
    secret: string,
  ): boolean {
    const sig = headers["x-mademinds-signature"] || headers["x-commerceos-signature"] || headers["x-signature"];
    return this.crypto.verifyHmacSha256(rawBody, secret, sig, "hex");
  }

  async pullProducts(): Promise<PaginatedAdapterResult<CanonicalProduct>> {
    return { items: [], hasMore: false };
  }

  async pushProduct(_ctx: AdapterContext, product: CanonicalProduct): Promise<{ externalId: string }> {
    return { externalId: product.externalId || product.slug };
  }

  async pushInventoryLevel(): Promise<void> {}

  async pullOrders(): Promise<PaginatedAdapterResult<CanonicalOrder>> {
    return { items: [], hasMore: false };
  }

  async pushFulfillment(): Promise<{ externalFulfillmentId?: string }> {
    return {};
  }

  async pushRefund(): Promise<{ externalRefundId?: string }> {
    return {};
  }

  async pullCustomers(): Promise<PaginatedAdapterResult<CanonicalCustomer>> {
    return { items: [], hasMore: false };
  }

  parseWebhookEvent(
    headers: Record<string, string | undefined>,
    payload: unknown,
  ): CanonicalWebhookEvent {
    const obj = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
    const topic = String(headers["x-mademinds-topic"] || headers["x-commerceos-topic"] || obj.topic || "unknown") as CanonicalWebhookEvent["topic"];
    return {
      topic,
      idempotencyKey: String(headers["x-idempotency-key"] || obj.eventId || `custom-${Date.now()}`),
      externalEntityId: String(obj.externalId || obj.id || ""),
      payload,
      occurredAt: String(obj.occurredAt || new Date().toISOString()),
    };
  }
}
