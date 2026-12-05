import assert from "node:assert/strict";
import { createCipheriv, createDecipheriv, createHmac } from "node:crypto";
import test from "node:test";
import {
  autoSubmitHtml,
  credentialHints,
  easypaisaHashedRequest,
  GATEWAYS,
  jazzcashHash,
  payfastValidationHash,
  StartContext,
  verifyStripeSignature,
} from "./gateway-adapters";

const ctx: StartContext = {
  sessionId: "11111111-2222-3333-4444-555555555555",
  orderNumber: "ORD-AB12C-123",
  amountMinor: 250000,
  currencyCode: "PKR",
  description: "Order ORD-AB12C-123",
  customer: { name: "Ali", email: "ali@example.com", phone: "+923001234567" },
  returnUrl: "https://shop.test/api/v1/public/payments/s1/return",
  cancelUrl: "https://shop.test/payment/s1",
  mode: "test",
  storeName: "Nikey",
  now: new Date("2026-12-05T10:00:00Z"),
};
const session = { id: ctx.sessionId, providerRef: null as string | null, amountMinor: ctx.amountMinor, currencyCode: "PKR", mode: "test" as const };
const noFetch = async () => {
  throw new Error("network not expected");
};

test("stripe webhook signature: valid, tampered, stale", () => {
  const secret = "whsec_test";
  const body = '{"id":"evt_1"}';
  const now = new Date("2026-12-05T10:00:00Z");
  const t = Math.floor(now.getTime() / 1000);
  const sig = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
  assert.equal(verifyStripeSignature(body, `t=${t},v1=${sig}`, secret, now), true);
  assert.equal(verifyStripeSignature(body + " ", `t=${t},v1=${sig}`, secret, now), false);
  assert.equal(verifyStripeSignature(body, `t=${t},v1=${sig}`, "other", now), false);
  assert.equal(verifyStripeSignature(body, `t=${t - 3600},v1=${sig}`, secret, now), false);
});

test("stripe start sends minor units and returns the hosted URL", async () => {
  let sent = "";
  const fetchMock = async (url: string, init?: RequestInit) => {
    assert.match(url, /checkout\/sessions$/);
    sent = String(init?.body);
    return new Response(JSON.stringify({ id: "cs_test_1", url: "https://checkout.stripe.com/c/pay/cs_test_1" }), { status: 200 });
  };
  const r = await GATEWAYS.stripe.start({ secretKey: "sk_test_x" }, { ...ctx, currencyCode: "USD" }, fetchMock);
  assert.equal(r.providerRef, "cs_test_1");
  assert.deepEqual(r.action, { kind: "redirect", url: "https://checkout.stripe.com/c/pay/cs_test_1" });
  assert.match(sent, /unit_amount%5D=250000/);
  assert.match(sent, /currency%5D=usd/);
});

test("stripe confirms only when the session is really paid", async () => {
  const mk = (payment_status: string) => async () => new Response(JSON.stringify({ id: "cs_1", payment_status, status: "complete", payment_intent: "pi_1" }));
  const s = { ...session, providerRef: "cs_1" };
  assert.equal((await GATEWAYS.stripe.verifyReturn({ secretKey: "sk_test_x" }, s, {}, mk("paid"))).status, "paid");
  assert.equal((await GATEWAYS.stripe.verifyReturn({ secretKey: "sk_test_x" }, s, {}, mk("unpaid"))).status, "pending");
});

test("jazzcash: form is signed and a forged response is rejected", async () => {
  const creds = { merchantId: "MC123", password: "pw", integritySalt: "salt123" };
  const r = await GATEWAYS.jazzcash.start(creds, ctx, noFetch);
  assert.equal(r.action.kind, "form");
  const fields = r.action.kind === "form" ? r.action.fields : {};
  assert.equal(fields.pp_Amount, "250000");
  assert.equal(fields.pp_TxnDateTime, "20261205150000"); // Pakistan time
  assert.equal(fields.pp_SecureHash, jazzcashHash(fields, "salt123"));

  const s = { ...session, providerRef: r.providerRef || null };
  const resp: Record<string, string> = {
    pp_TxnRefNo: String(r.providerRef),
    pp_Amount: "250000",
    pp_ResponseCode: "000",
    pp_ResponseMessage: "Success",
    pp_RetreivalReferenceNo: "RRN1",
  };
  resp.pp_SecureHash = jazzcashHash(resp, "salt123");
  assert.equal((await GATEWAYS.jazzcash.verifyReturn(creds, s, resp, noFetch)).status, "paid");

  const forged = { ...resp, pp_ResponseCode: "000", pp_Amount: "100" };
  assert.equal((await GATEWAYS.jazzcash.verifyReturn(creds, s, forged, noFetch)).status, "failed");

  const cheaper: Record<string, string> = { ...resp, pp_Amount: "100" };
  cheaper.pp_SecureHash = jazzcashHash(cheaper, "salt123");
  const res = await GATEWAYS.jazzcash.verifyReturn(creds, s, cheaper, noFetch);
  assert.equal(res.status, "failed");
});

test("payfast: validation hash must match", async () => {
  const creds = { merchantId: "102", securedKey: "key" };
  const s = { ...session, providerRef: "basket1" };
  const ok = { basket_id: "basket1", err_code: "000", transaction_id: "tx9", validation_hash: payfastValidationHash("basket1", "key", "102", "000") };
  assert.equal((await GATEWAYS.payfast.verifyReturn(creds, s, ok, noFetch)).status, "paid");
  assert.equal((await GATEWAYS.payfast.verifyReturn(creds, s, { ...ok, validation_hash: "00" }, noFetch)).status, "failed");
  // a failure code signed by PayFast is a failure, not a payment
  const declined = { ...ok, err_code: "002", validation_hash: payfastValidationHash("basket1", "key", "102", "002") };
  assert.equal((await GATEWAYS.payfast.verifyReturn(creds, s, declined, noFetch)).status, "failed");
});

test("safepay: tracker signature", async () => {
  const creds = { apiKey: "pub", secretKey: "sec" };
  const s = { ...session, providerRef: "track_1" };
  const sig = createHmac("sha256", "sec").update("track_1").digest("hex");
  assert.equal((await GATEWAYS.safepay.verifyReturn(creds, s, { tracker: "track_1", sig }, noFetch)).status, "paid");
  assert.equal((await GATEWAYS.safepay.verifyReturn(creds, s, { tracker: "track_1", sig: "bad" }, noFetch)).status, "failed");
  assert.equal((await GATEWAYS.safepay.verifyReturn(creds, s, { tracker: "track_2", sig }, noFetch)).status, "failed");
});

test("easypaisa: hashed request decrypts to the sorted query; status comes from the inquiry API", async () => {
  const key = "0123456789abcdef";
  const enc = easypaisaHashedRequest({ storeId: "9", amount: "10.0", orderRefNum: "A1" }, key);
  const d = createDecipheriv("aes-128-ecb", Buffer.from(key), null);
  assert.equal(Buffer.concat([d.update(Buffer.from(enc, "base64")), d.final()]).toString(), "amount=10.0&orderRefNum=A1&storeId=9");
  void createCipheriv;

  const creds = { storeId: "9", hashKey: key, accountNum: "123", username: "u", password: "p" };
  const s = { ...session, providerRef: "A1" };
  const cont = await GATEWAYS.easypaisa.verifyReturn(creds, s, { auth_token: "tok", __returnUrl: "https://x/return" }, noFetch);
  assert.equal(cont.status, "continue");
  // An unsigned "status=0000" in the URL is not trusted: the inquiry says unpaid.
  const unpaid = async () => new Response(JSON.stringify({ responseCode: "0000", transactionStatus: "PENDING" }));
  assert.equal((await GATEWAYS.easypaisa.verifyReturn(creds, s, { status: "0000" }, unpaid)).status, "pending");
  const paid = async () => new Response(JSON.stringify({ responseCode: "0000", transactionStatus: "PAID", transactionAmount: "2500.0", transactionId: "E1" }));
  assert.equal((await GATEWAYS.easypaisa.verifyReturn(creds, s, {}, paid)).status, "paid");
});

test("secrets are masked and forms are escaped", () => {
  const hints = credentialHints("stripe", { secretKey: "sk_test_abcdefghijkl", webhookSecret: "" });
  assert.equal(hints.secretKey, "sk_t…ijkl");
  assert.equal(hints.webhookSecret, undefined);
  const html = autoSubmitHtml({ kind: "form", method: "POST", url: "https://pay.test", fields: { a: '"><script>x</script>' } });
  assert.ok(!html.includes("<script>x</script>"));
});
