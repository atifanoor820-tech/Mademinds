import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { CryptoService } from "../../common/crypto.service";
import { ShopifyAdapter } from "./adapters/shopify.adapter";
import { WooCommerceAdapter } from "./adapters/woocommerce.adapter";
import { NativeDirectStoreAdapter } from "./adapters/native.adapter";
import { CustomHeadlessAdapter } from "./adapters/custom-headless.adapter";
import { CommerceAdapterRegistry } from "./commerce-adapter.registry";

test("CommerceAdapterRegistry resolves all 4 platform adapters and verifies webhooks", () => {
  const crypto = new CryptoService();
  const shopify = new ShopifyAdapter(crypto);
  const woo = new WooCommerceAdapter(crypto);
  const native = new NativeDirectStoreAdapter();
  const custom = new CustomHeadlessAdapter(crypto);
  const registry = new CommerceAdapterRegistry(native, shopify, woo, custom);

  assert.equal(registry.listSupported().length, 4);
  assert.equal(registry.get("shopify").displayName, "Shopify");
  assert.equal(registry.get("woocommerce").displayName, "WooCommerce");
  assert.equal(registry.get("native").displayName, "Native Direct Store");

  const payload = { id: 98765, name: "#1001" };
  const raw = Buffer.from(JSON.stringify(payload), "utf8");
  const secret = "shpss_test_secret";
  const sig = createHmac("sha256", secret).update(raw).digest("base64");

  assert.equal(
    shopify.verifyWebhookSignature(raw, { "x-shopify-hmac-sha256": sig }, secret),
    true,
  );
  const parsed = shopify.parseWebhookEvent(
    { "x-shopify-topic": "orders/create", "x-shopify-webhook-id": "wh_1" },
    payload,
  );
  assert.equal(parsed.topic, "order.created");
  assert.equal(parsed.idempotencyKey, "wh_1");
});

test("every adapter publishes a setup guide matching the credentials it actually reads", () => {
  const crypto = new CryptoService();
  const registry = new CommerceAdapterRegistry(
    new NativeDirectStoreAdapter(),
    new ShopifyAdapter(crypto),
    new WooCommerceAdapter(crypto),
    new CustomHeadlessAdapter(crypto),
  );

  for (const entry of registry.listSupported()) {
    assert.ok(entry.setup.tagline, `${entry.platform} needs a tagline`);
    assert.ok(entry.setup.steps.length > 0, `${entry.platform} needs setup steps`);
    if (entry.capabilities.webhooks) {
      assert.ok(entry.setup.webhookTopics.length > 0, `${entry.platform} lists webhook topics`);
    }
  }

  const keysFor = (platform: string) =>
    registry.get(platform).setup.credentialFields.filter((f) => f.required).map((f) => f.key);
  assert.deepEqual(keysFor("shopify"), ["accessToken", "webhookSecret"]);
  assert.deepEqual(keysFor("woocommerce"), ["consumerKey", "consumerSecret"]);
  assert.deepEqual(keysFor("custom_headless"), ["webhookSecret"]);
  assert.deepEqual(keysFor("native"), []);
});
