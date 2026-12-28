import "reflect-metadata";
import { createHmac } from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import { ForbiddenException } from "@nestjs/common";
import { PATH_METADATA } from "@nestjs/common/constants";
import {
  computeNextPeriodEnd,
  evaluateQuotaMetric,
  getSaasPlan,
  isUnlimited,
  planRegionForCountry,
  quotePlanInvoice,
  resolveEntitlements,
  SAAS_PLAN_LIST,
} from "@commerce-os/shared";
import { BillingController, verifyStripeWebhookSignature } from "./modules/billing/billing.controller";
import { PlatformAdminController } from "./modules/platform/platform-admin.controller";
import { IS_PUBLIC_ROUTE_KEY, PERMISSIONS_METADATA_KEY } from "./common/decorators/permissions.decorator";

test("Phase 8 / Shared Billing Plans: plan pricing by region, period end & quota evaluation", () => {
  assert.deepEqual(SAAS_PLAN_LIST.map((p) => p.code), ["launch", "growth", "scale"]);
  const growth = getSaasPlan("growth");
  assert.equal(growth.limits.maxStores, 5);
  assert.equal(growth.limits.maxMembers, 5);
  assert.equal(growth.limits.maxMonthlyOrders, 1500);
  assert.ok(isUnlimited(getSaasPlan("scale").limits.maxMonthlyOrders));
  assert.equal(getSaasPlan("starter").code, "launch", "the old plan name still works");

  // The setup fee is charged once; an upgrade pays the difference.
  const region = planRegionForCountry("PK");
  const first = quotePlanInvoice({ planCode: "launch", cycle: "monthly", region, setupPaidPlan: "" });
  assert.equal(first.currencyCode, "PKR");
  assert.equal(first.amountMinor, first.setupMinor + first.recurringMinor);
  assert.ok(first.setupMinor > 0);
  assert.equal(quotePlanInvoice({ planCode: "launch", cycle: "monthly", region, setupPaidPlan: "launch" }).setupMinor, 0);
  const upgrade = quotePlanInvoice({ planCode: "growth", cycle: "monthly", region, setupPaidPlan: "launch" });
  const fresh = quotePlanInvoice({ planCode: "growth", cycle: "monthly", region, setupPaidPlan: "" });
  assert.equal(upgrade.setupMinor, fresh.setupMinor - first.setupMinor);

  assert.equal(resolveEntitlements("launch", {}).maxCartReminders, 1);
  assert.equal(resolveEntitlements("growth", {}).maxCartReminders, 3);
  assert.equal(resolveEntitlements("launch", {}).offerTesting, false);
  assert.equal(resolveEntitlements("scale", {}).offerTesting, true);
  assert.equal(resolveEntitlements("launch", { grandfathered: true }).offerTesting, true, "workspaces from before the limits keep everything");

  const start = new Date("2026-01-01T00:00:00Z");
  const nextMonth = computeNextPeriodEnd(start, "monthly");
  const nextYear = computeNextPeriodEnd(start, "yearly");
  assert.equal(Math.round((nextMonth.getTime() - start.getTime()) / 86400000), 30);
  assert.equal(Math.round((nextYear.getTime() - start.getTime()) / 86400000), 365);

  assert.equal(evaluateQuotaMetric("Stores", 1, 5).status, "ok");
  assert.equal(evaluateQuotaMetric("Stores", 4, 5).status, "warning");
  assert.equal(evaluateQuotaMetric("Stores", 5, 5).status, "blocked");
  assert.equal(
    evaluateQuotaMetric("Monthly orders", 1500, 1500, { softOverage: true }).status,
    "grace_overage",
  );
});

test("Phase 8 / Stripe Webhook HMAC verification accepts valid signatures and rejects tampered/stale payloads", () => {
  const secret = "whsec_test_phase8_billing_secret";
  const payload = JSON.stringify({ id: "evt_123", type: "checkout.session.completed" });
  const nowSec = Math.floor(Date.now() / 1000);
  const validSig = createHmac("sha256", secret).update(`${nowSec}.${payload}`).digest("hex");

  assert.equal(
    verifyStripeWebhookSignature(payload, `t=${nowSec},v1=${validSig}`, secret),
    true,
  );
  assert.equal(
    verifyStripeWebhookSignature(`${payload} `, `t=${nowSec},v1=${validSig}`, secret),
    false,
  );
  const staleSec = nowSec - 600;
  const staleSig = createHmac("sha256", secret).update(`${staleSec}.${payload}`).digest("hex");
  assert.equal(
    verifyStripeWebhookSignature(payload, `t=${staleSec},v1=${staleSig}`, secret),
    false,
  );
});

test("Phase 8 / BillingController & PlatformAdminController routes, RBAC & Super-Admin isolation", async () => {
  const cardPerms = Reflect.getMetadata(
    PERMISSIONS_METADATA_KEY,
    BillingController.prototype.checkoutWithCard,
  );
  const bankPerms = Reflect.getMetadata(
    PERMISSIONS_METADATA_KEY,
    BillingController.prototype.submitBankTransfer,
  );
  const webhookPublic = Reflect.getMetadata(
    IS_PUBLIC_ROUTE_KEY,
    BillingController.prototype.handleStripeWebhook,
  );
  const webhookPath = Reflect.getMetadata(
    PATH_METADATA,
    BillingController.prototype.handleStripeWebhook,
  );

  assert.equal(Reflect.getMetadata(PATH_METADATA, BillingController), "api/v1");
  assert.equal(Reflect.getMetadata(PATH_METADATA, PlatformAdminController), "api/v1/platform");
  assert.deepEqual(cardPerms, ["settings:manage"]);
  assert.deepEqual(bankPerms, ["settings:manage"]);
  assert.equal(webhookPublic, true);
  assert.equal(webhookPath, "webhooks/billing/stripe");

  // Non-super-admin workspace owner MUST be rejected with 403 Forbidden on every /platform route
  const platformCtrl = new PlatformAdminController({} as any, {} as any);
  const regularOwnerTenant = {
    userId: "u-1",
    email: "owner@brand.com",
    name: "Brand Owner",
    isPlatformSuperAdmin: false,
    workspaceId: "ws-1",
    workspaceSlug: "brand",
    workspaceName: "Brand",
    defaultCurrency: "USD",
    storeId: "st-1",
    storeCurrency: "USD",
    roleSlug: "owner",
    roleName: "Owner",
    permissions: ["settings:manage"],
    allowedStoreIds: null,
    requestId: "req-1",
    ipAddress: "127.0.0.1",
  };

  await assert.rejects(
    () => platformCtrl.getPlatformOverview(regularOwnerTenant),
    (err: unknown) => err instanceof ForbiddenException,
  );
  await assert.rejects(
    () => platformCtrl.listAllUsers(regularOwnerTenant),
    (err: unknown) => err instanceof ForbiddenException,
  );
  await assert.rejects(
    () => platformCtrl.reviewBankTransferInvoice(regularOwnerTenant, "inv-1", { action: "approve" }),
    (err: unknown) => err instanceof ForbiddenException,
  );
});
