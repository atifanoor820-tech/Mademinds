import assert from "node:assert/strict";
import test from "node:test";
import { deviceOf, funnelSteps, isBot, visitorKey } from "./store-funnel";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const secret = "x".repeat(32);

test("a visitor has one key per store and day, and it does not hold who they are", () => {
  const visitor = { visitorId: "abcdefabcdefabcdef", ip: "1.2.3.4", userAgent: IPHONE };
  const key = visitorKey("store-a", "2027-01-01", visitor, secret);
  assert.equal(key, visitorKey("store-a", "2027-01-01", { ...visitor, ip: "9.9.9.9" }, secret), "same browser on another network");
  assert.notEqual(key, visitorKey("store-a", "2027-01-02", visitor, secret));
  assert.notEqual(key, visitorKey("store-b", "2027-01-01", visitor, secret));
  assert.match(key, /^[0-9a-f]{32}$/);
  const anonymous = visitorKey("store-a", "2027-01-01", { ip: "1.2.3.4", userAgent: IPHONE }, secret);
  assert.notEqual(anonymous, visitorKey("store-a", "2027-01-01", { ip: "1.2.3.5", userAgent: IPHONE }, secret));
});

test("bots are left out and phones told apart", () => {
  assert.ok(isBot("") && isBot("Mozilla/5.0 (compatible; Googlebot/2.1)") && isBot("WhatsApp/2.2"));
  assert.equal(isBot(IPHONE), false);
  assert.deepEqual([deviceOf(IPHONE), deviceOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130")], ["mobile", "desktop"]);
});

test("each step is compared with all visitors and with the step before", () => {
  const steps = funnelSteps({ visit: 200, product: 100, cart: 25, checkout: 10, order: 5 });
  assert.deepEqual(steps.map((s) => s.ofVisitsPct), [100, 50, 12.5, 5, 2.5]);
  assert.deepEqual(steps.map((s) => s.ofPreviousPct), [100, 50, 25, 40, 50]);
  assert.deepEqual(funnelSteps({ visit: 0, product: 0, cart: 0, checkout: 0, order: 0 }).map((s) => s.ofPreviousPct), [0, 0, 0, 0, 0]);
});
