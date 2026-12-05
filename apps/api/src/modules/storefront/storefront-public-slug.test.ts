import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateCouponDiscount,
  getStorePublicSlug,
  isAmbiguousPublicStoreKey,
} from "./storefront.controller";

test("isAmbiguousPublicStoreKey blocks shared generic store slugs", () => {
  assert.equal(isAmbiguousPublicStoreKey(""), true);
  assert.equal(isAmbiguousPublicStoreKey("primary-store"), true);
  assert.equal(isAmbiguousPublicStoreKey("Primary-Store"), true);
  assert.equal(isAmbiguousPublicStoreKey("default"), true);
  assert.equal(isAmbiguousPublicStoreKey("store"), true);

  assert.equal(isAmbiguousPublicStoreKey("khaadi-k9a2-store"), false);
  assert.equal(isAmbiguousPublicStoreKey("flagship-direct"), false);
});

test("getStorePublicSlug falls back to workspace slug for legacy primary-store rows", () => {
  assert.equal(
    getStorePublicSlug({ slug: "primary-store" }, { slug: "emerald-apparel-x12z" }),
    "emerald-apparel-x12z",
  );
  assert.equal(
    getStorePublicSlug({ slug: "emerald-apparel-x12z-store" }, { slug: "emerald-apparel-x12z" }),
    "emerald-apparel-x12z-store",
  );
  assert.equal(
    getStorePublicSlug({ slug: "flagship-direct" }, { slug: "demo-commerce" }),
    "flagship-direct",
  );
});

test("calculateCouponDiscount handles percentage cap, fixed discounts, and inactive/expired rules", () => {
  const now = new Date("2026-12-01T12:00:00Z");

  const pct = calculateCouponDiscount(
    {
      code: "WINTER20",
      discountType: "percentage",
      discountValue: 20,
      minOrderMinor: 100000,
      maxDiscountMinor: 50000,
      usedCount: 0,
      isActive: true,
    },
    400000,
    now,
  );
  assert.equal(pct.valid, true);
  if (pct.valid) {
    assert.equal(pct.discountMinor, 50000);
  }

  const fixed = calculateCouponDiscount(
    {
      code: "FLAT500",
      discountType: "fixed",
      discountValue: 50000,
      minOrderMinor: 100000,
      usedCount: 2,
      usageLimit: 5,
      isActive: true,
    },
    120000,
    now,
  );
  assert.equal(fixed.valid, true);
  if (fixed.valid) {
    assert.equal(fixed.discountMinor, 50000);
  }

  const expired = calculateCouponDiscount(
    {
      code: "OLD10",
      discountType: "percentage",
      discountValue: 10,
      minOrderMinor: 0,
      usedCount: 0,
      isActive: true,
      expiresAt: new Date("2026-11-01T00:00:00Z"),
    },
    100000,
    now,
  );
  assert.equal(expired.valid, false);
});
