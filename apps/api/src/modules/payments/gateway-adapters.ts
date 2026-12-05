/**
 * Merchant payment gateway adapters.
 *
 * Every store connects its own account by pasting its API keys. Each adapter knows how to
 *   1. start a payment (return a redirect URL or a form the browser auto-submits), and
 *   2. confirm it — only from a signed callback or a server-to-server lookup, never from
 *      an unsigned "success" query string. If confirmation fails, the order simply stays unpaid.
 *
 * Pure module: network calls go through an injectable `fetch`, so it is unit-testable.
 */
import { createCipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { PaymentAction, PaymentProvider } from "../../db/schema/payments";

export type Mode = "test" | "live";
export type Creds = Record<string, string>;
export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export interface StartContext {
  sessionId: string;
  orderNumber: string;
  amountMinor: number;
  currencyCode: string;
  description: string;
  customer: { name: string; email?: string | null; phone?: string | null };
  /** Our endpoint the gateway sends the shopper (or a callback) back to. */
  returnUrl: string;
  /** Where the shopper lands if they cancel. */
  cancelUrl: string;
  mode: Mode;
  storeName: string;
  now?: Date;
}

export interface StartResult {
  action: PaymentAction;
  providerRef?: string | null;
}

export interface SessionLike {
  id: string;
  providerRef: string | null;
  amountMinor: number;
  currencyCode: string;
  mode: Mode;
}

export type VerifyResult =
  | { status: "paid"; providerPaymentId?: string | null; raw?: Record<string, unknown> }
  | { status: "failed"; reason: string; raw?: Record<string, unknown> }
  | { status: "pending"; raw?: Record<string, unknown> }
  /** The gateway needs one more browser step (Easypaisa's confirm hop). */
  | { status: "continue"; action: PaymentAction };

export interface WebhookResult {
  providerRef: string;
  status: "paid" | "failed";
  providerPaymentId?: string | null;
  raw?: Record<string, unknown>;
}

export interface CredentialField {
  key: string;
  label: string;
  secret: boolean;
  required: boolean;
  help?: string;
}

export interface GatewayAdapter {
  provider: PaymentProvider;
  label: string;
  tagline: string;
  /** null = any currency the gateway account supports. */
  currencies: string[] | null;
  fields: CredentialField[];
  docsUrl: string;
  start(creds: Creds, ctx: StartContext, fetchImpl: FetchLike): Promise<StartResult>;
  verifyReturn(creds: Creds, session: SessionLike, params: Record<string, string>, fetchImpl: FetchLike): Promise<VerifyResult>;
  verifyWebhook?(creds: Creds, rawBody: string, headers: Record<string, string | undefined>, now?: Date): WebhookResult | null;
  testConnection?(creds: Creds, mode: Mode, fetchImpl: FetchLike): Promise<void>;
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};
const major = (minor: number) => (Math.round(minor) / 100).toFixed(2);
const req = (creds: Creds, key: string, label: string) => {
  const v = String(creds[key] || "").trim();
  if (!v) throw new Error(`${label} is missing. Add it in Settings → Payments.`);
  return v;
};

async function readJson(res: Response): Promise<any> {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { _raw: text.slice(0, 500) };
  }
}

/** Wall-clock parts in Pakistan time (JazzCash / Easypaisa / PayFast expect PKT). */
function pkt(date: Date) {
  const d = new Date(date.getTime() + 5 * 60 * 60 * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return {
    y: d.getUTCFullYear(),
    m: p(d.getUTCMonth() + 1),
    d: p(d.getUTCDate()),
    H: p(d.getUTCHours()),
    M: p(d.getUTCMinutes()),
    S: p(d.getUTCSeconds()),
  };
}

const ZERO_DECIMAL = new Set(["BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"]);

// ---------------------------------------------------------------------------
// Stripe — Checkout Sessions (cards, Apple Pay, Google Pay…)
// ---------------------------------------------------------------------------
const STRIPE_API = "https://api.stripe.com/v1";

function stripeAuth(creds: Creds) {
  return { Authorization: `Bearer ${req(creds, "secretKey", "Stripe secret key")}` };
}

export function verifyStripeSignature(rawBody: string, header: string | undefined, secret: string, now = new Date(), toleranceSec = 300): boolean {
  if (!header || !secret) return false;
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = parts.find(([k]) => k === "t")?.[1];
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || sigs.length === 0) return false;
  if (Math.abs(now.getTime() / 1000 - Number(t)) > toleranceSec) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  return sigs.some((s) => safeEqual(s, expected));
}

const stripe: GatewayAdapter = {
  provider: "stripe",
  label: "Stripe",
  tagline: "Cards, Apple Pay & Google Pay worldwide.",
  currencies: null,
  docsUrl: "https://dashboard.stripe.com/apikeys",
  fields: [
    { key: "secretKey", label: "Secret key (sk_test_… / sk_live_…)", secret: true, required: true },
    {
      key: "webhookSecret",
      label: "Webhook signing secret (whsec_…)",
      secret: true,
      required: false,
      help: "Optional. Add the webhook URL shown below in Stripe → Developers → Webhooks (event: checkout.session.completed).",
    },
  ],
  async start(creds, ctx, fetchImpl) {
    const cur = ctx.currencyCode.toUpperCase();
    const unitAmount = ZERO_DECIMAL.has(cur) ? Math.round(ctx.amountMinor / 100) : Math.round(ctx.amountMinor);
    const body = new URLSearchParams({
      mode: "payment",
      success_url: ctx.returnUrl,
      cancel_url: `${ctx.returnUrl}${ctx.returnUrl.includes("?") ? "&" : "?"}cancelled=1`,
      client_reference_id: ctx.sessionId,
      "metadata[payment_session_id]": ctx.sessionId,
      "metadata[order_number]": ctx.orderNumber,
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": cur.toLowerCase(),
      "line_items[0][price_data][unit_amount]": String(unitAmount),
      "line_items[0][price_data][product_data][name]": `${ctx.storeName} — Order ${ctx.orderNumber}`.slice(0, 250),
    });
    if (ctx.customer.email) body.set("customer_email", ctx.customer.email);
    const res = await fetchImpl(`${STRIPE_API}/checkout/sessions`, {
      method: "POST",
      headers: { ...stripeAuth(creds), "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": `mm-${ctx.sessionId}` },
      body: body.toString(),
    });
    const data = await readJson(res);
    if (!res.ok || !data?.url) throw new Error(data?.error?.message || "Stripe could not start the payment.");
    return { providerRef: String(data.id), action: { kind: "redirect", url: String(data.url) } };
  },
  async verifyReturn(creds, session, params, fetchImpl) {
    if (!session.providerRef) return { status: "failed", reason: "Missing Stripe session." };
    const res = await fetchImpl(`${STRIPE_API}/checkout/sessions/${encodeURIComponent(session.providerRef)}`, {
      headers: stripeAuth(creds),
    });
    const data = await readJson(res);
    if (!res.ok) return { status: "pending", raw: { error: data?.error?.message } };
    const raw = { id: data.id, payment_status: data.payment_status, status: data.status, amount_total: data.amount_total };
    if (data.payment_status === "paid" || data.payment_status === "no_payment_required") {
      return { status: "paid", providerPaymentId: data.payment_intent ? String(data.payment_intent) : String(data.id), raw };
    }
    if (data.status === "expired") return { status: "failed", reason: "The payment session expired.", raw };
    if (params.cancelled) return { status: "failed", reason: "Payment was cancelled.", raw };
    return { status: "pending", raw };
  },
  verifyWebhook(creds, rawBody, headers, now) {
    const secret = String(creds.webhookSecret || "").trim();
    if (!verifyStripeSignature(rawBody, headers["stripe-signature"], secret, now)) return null;
    const event = JSON.parse(rawBody);
    const obj = event?.data?.object || {};
    if (!obj.id) return null;
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      if (obj.payment_status !== "paid" && obj.payment_status !== "no_payment_required") return null;
      return { providerRef: String(obj.id), status: "paid", providerPaymentId: obj.payment_intent ? String(obj.payment_intent) : null, raw: { type: event.type } };
    }
    if (event.type === "checkout.session.async_payment_failed" || event.type === "checkout.session.expired") {
      return { providerRef: String(obj.id), status: "failed", raw: { type: event.type } };
    }
    return null;
  },
  async testConnection(creds, _mode, fetchImpl) {
    const res = await fetchImpl(`${STRIPE_API}/balance`, { headers: stripeAuth(creds) });
    if (!res.ok) throw new Error((await readJson(res))?.error?.message || "Stripe rejected this key.");
  },
};

// ---------------------------------------------------------------------------
// Safepay (Pakistan) — hosted checkout, signed redirect back
// ---------------------------------------------------------------------------
const safepayBase = (mode: Mode) => (mode === "live" ? "https://api.getsafepay.com" : "https://sandbox.api.getsafepay.com");
const safepayCheckout = (mode: Mode) =>
  mode === "live" ? "https://www.getsafepay.com/components" : "https://sandbox.api.getsafepay.com/components";

const safepay: GatewayAdapter = {
  provider: "safepay",
  label: "Safepay",
  tagline: "Cards & bank accounts in Pakistan.",
  currencies: ["PKR", "USD"],
  docsUrl: "https://getsafepay.com",
  fields: [
    { key: "apiKey", label: "API key (public)", secret: false, required: true },
    { key: "secretKey", label: "Secret key", secret: true, required: true, help: "Used to verify the signature Safepay sends back." },
  ],
  async start(creds, ctx, fetchImpl) {
    const res = await fetchImpl(`${safepayBase(ctx.mode)}/order/v1/init`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client: req(creds, "apiKey", "Safepay API key"),
        amount: Number(major(ctx.amountMinor)),
        currency: ctx.currencyCode.toUpperCase(),
        environment: ctx.mode === "live" ? "production" : "sandbox",
      }),
    });
    const data = await readJson(res);
    const token = data?.data?.token;
    if (!res.ok || !token) throw new Error(data?.status?.message || data?.message || "Safepay could not start the payment.");
    const qs = new URLSearchParams({
      env: ctx.mode === "live" ? "production" : "sandbox",
      beacon: String(token),
      source: "custom",
      order_id: ctx.orderNumber,
      redirect_url: ctx.returnUrl,
      cancel_url: `${ctx.returnUrl}${ctx.returnUrl.includes("?") ? "&" : "?"}cancelled=1`,
    });
    return { providerRef: String(token), action: { kind: "redirect", url: `${safepayCheckout(ctx.mode)}?${qs}` } };
  },
  async verifyReturn(creds, session, params) {
    if (params.cancelled) return { status: "failed", reason: "Payment was cancelled." };
    const tracker = String(params.tracker || "");
    const sig = String(params.sig || "");
    if (!tracker || !sig) return { status: "pending" };
    if (tracker !== session.providerRef) return { status: "failed", reason: "Payment reference mismatch." };
    const expected = createHmac("sha256", req(creds, "secretKey", "Safepay secret key")).update(tracker).digest("hex");
    if (!safeEqual(sig.toLowerCase(), expected)) return { status: "failed", reason: "Safepay signature could not be verified." };
    return { status: "paid", providerPaymentId: String(params.reference || tracker), raw: { tracker, reference: params.reference } };
  },
};

// ---------------------------------------------------------------------------
// JazzCash — Hosted Checkout (page redirection, v1.1), HMAC-SHA256 secure hash
// ---------------------------------------------------------------------------
const jazzcashUrl = (mode: Mode) =>
  mode === "live"
    ? "https://payments.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/"
    : "https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/";

/** JazzCash secure hash: salt & non-empty pp_/ppmpf_ values sorted by field name, HMAC-SHA256(salt), upper hex. */
export function jazzcashHash(fields: Record<string, string>, salt: string): string {
  const values = Object.keys(fields)
    .filter((k) => /^(pp_|ppmpf_)/i.test(k) && k !== "pp_SecureHash" && String(fields[k] ?? "") !== "")
    .sort()
    .map((k) => String(fields[k]));
  return createHmac("sha256", salt).update([salt, ...values].join("&")).digest("hex").toUpperCase();
}

const jazzcash: GatewayAdapter = {
  provider: "jazzcash",
  label: "JazzCash",
  tagline: "JazzCash wallet, cards & vouchers.",
  currencies: ["PKR"],
  docsUrl: "https://sandbox.jazzcash.com.pk",
  fields: [
    { key: "merchantId", label: "Merchant ID", secret: false, required: true },
    { key: "password", label: "Password", secret: true, required: true },
    { key: "integritySalt", label: "Integrity salt", secret: true, required: true },
  ],
  async start(creds, ctx) {
    const salt = req(creds, "integritySalt", "JazzCash integrity salt");
    const now = ctx.now || new Date();
    const t = pkt(now);
    const e = pkt(new Date(now.getTime() + 24 * 60 * 60 * 1000));
    const stamp = `${t.y}${t.m}${t.d}${t.H}${t.M}${t.S}`;
    const txnRef = `T${stamp}${randomBytes(2).toString("hex").toUpperCase()}`.slice(0, 20);
    const fields: Record<string, string> = {
      pp_Version: "1.1",
      pp_TxnType: "",
      pp_Language: "EN",
      pp_MerchantID: req(creds, "merchantId", "JazzCash merchant ID"),
      pp_SubMerchantID: "",
      pp_Password: req(creds, "password", "JazzCash password"),
      pp_BankID: "",
      pp_ProductID: "",
      pp_TxnRefNo: txnRef,
      pp_Amount: String(Math.round(ctx.amountMinor)), // paisa
      pp_TxnCurrency: "PKR",
      pp_TxnDateTime: stamp,
      pp_BillReference: ctx.orderNumber.replace(/[^a-zA-Z0-9]/g, "").slice(0, 20) || "order",
      pp_Description: `${ctx.storeName} order ${ctx.orderNumber}`.replace(/[^a-zA-Z0-9 .-]/g, "").slice(0, 100),
      pp_TxnExpiryDateTime: `${e.y}${e.m}${e.d}${e.H}${e.M}${e.S}`,
      pp_ReturnURL: ctx.returnUrl,
      ppmpf_1: ctx.sessionId,
      ppmpf_2: "",
      ppmpf_3: "",
      ppmpf_4: "",
      ppmpf_5: "",
    };
    fields.pp_SecureHash = jazzcashHash(fields, salt);
    return { providerRef: txnRef, action: { kind: "form", method: "POST", url: jazzcashUrl(ctx.mode), fields } };
  },
  async verifyReturn(creds, session, params) {
    if (!params.pp_TxnRefNo) return { status: "pending" };
    const salt = req(creds, "integritySalt", "JazzCash integrity salt");
    if (!params.pp_SecureHash || !safeEqual(String(params.pp_SecureHash).toUpperCase(), jazzcashHash(params, salt))) {
      return { status: "failed", reason: "JazzCash response signature could not be verified." };
    }
    if (params.pp_TxnRefNo !== session.providerRef) return { status: "failed", reason: "Payment reference mismatch." };
    if (Number(params.pp_Amount) !== Math.round(session.amountMinor)) return { status: "failed", reason: "Paid amount does not match the order." };
    const raw = { code: params.pp_ResponseCode, message: params.pp_ResponseMessage, ref: params.pp_TxnRefNo };
    if (params.pp_ResponseCode === "000" || params.pp_ResponseCode === "121") {
      return { status: "paid", providerPaymentId: params.pp_RetreivalReferenceNo || params.pp_TxnRefNo, raw };
    }
    if (params.pp_ResponseCode === "124" || params.pp_ResponseCode === "157") return { status: "pending", raw };
    return { status: "failed", reason: params.pp_ResponseMessage || `JazzCash code ${params.pp_ResponseCode}`, raw };
  },
};

// ---------------------------------------------------------------------------
// Easypaisa — Easypay hosted checkout; confirmed with the Inquire Transaction API
// ---------------------------------------------------------------------------
const easypaisaBase = (mode: Mode) => (mode === "live" ? "https://easypay.easypaisa.com.pk" : "https://easypaystg.easypaisa.com.pk");

/** merchantHashedReq: AES-128-ECB(PKCS5) of the alphabetically ordered query string, base64. */
export function easypaisaHashedRequest(fields: Record<string, string>, hashKey: string): string {
  const plain = Object.keys(fields)
    .filter((k) => String(fields[k] ?? "") !== "")
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join("&");
  const key = Buffer.from(hashKey, "utf8");
  if (key.length !== 16) throw new Error("Easypaisa hash key must be 16 characters.");
  const cipher = createCipheriv("aes-128-ecb", key, null);
  return Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]).toString("base64");
}

const easypaisa: GatewayAdapter = {
  provider: "easypaisa",
  label: "Easypaisa",
  tagline: "Easypaisa wallet, cards & OTC.",
  currencies: ["PKR"],
  docsUrl: "https://easypay.easypaisa.com.pk",
  fields: [
    { key: "storeId", label: "Store ID", secret: false, required: true },
    { key: "hashKey", label: "Hash key (16 characters)", secret: true, required: true },
    { key: "accountNum", label: "Merchant account number", secret: false, required: true },
    { key: "username", label: "API username", secret: false, required: true, help: "Used to confirm payments with Easypaisa." },
    { key: "password", label: "API password", secret: true, required: true },
  ],
  async start(creds, ctx) {
    const now = ctx.now || new Date();
    const e = pkt(new Date(now.getTime() + 24 * 60 * 60 * 1000));
    const fields: Record<string, string> = {
      amount: (Math.round(ctx.amountMinor) / 100).toFixed(1),
      autoRedirect: "1",
      emailAddr: String(ctx.customer.email || ""),
      expiryDate: `${e.y}${e.m}${e.d} ${e.H}${e.M}${e.S}`,
      mobileNum: String(ctx.customer.phone || "").replace(/[^0-9]/g, "").replace(/^92/, "0").slice(0, 11),
      orderRefNum: ctx.sessionId.replace(/-/g, "").slice(0, 20),
      postBackURL: ctx.returnUrl,
      storeId: req(creds, "storeId", "Easypaisa store ID"),
    };
    fields.merchantHashedReq = easypaisaHashedRequest(fields, req(creds, "hashKey", "Easypaisa hash key"));
    return {
      providerRef: fields.orderRefNum,
      action: { kind: "form", method: "POST", url: `${easypaisaBase(ctx.mode)}/easypay/Index.jsf`, fields },
    };
  },
  async verifyReturn(creds, session, params, fetchImpl) {
    // Step 1: Easypaisa returns an auth_token that must be posted to Confirm.jsf by the browser.
    if (params.auth_token) {
      const returnUrl = String(params.__returnUrl || "");
      return {
        status: "continue",
        action: {
          kind: "form",
          method: "POST",
          url: `${easypaisaBase(session.mode)}/easypay/Confirm.jsf`,
          fields: { auth_token: String(params.auth_token), postBackURL: returnUrl },
        },
      };
    }
    // Step 2: the query string is unsigned, so ask Easypaisa directly.
    const credentials = Buffer.from(`${req(creds, "username", "Easypaisa username")}:${req(creds, "password", "Easypaisa password")}`).toString("base64");
    const res = await fetchImpl(`${easypaisaBase(session.mode)}/easypay-service/rest/v4/inquire-transaction`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Credentials: credentials },
      body: JSON.stringify({
        orderId: session.providerRef,
        storeId: req(creds, "storeId", "Easypaisa store ID"),
        accountNum: req(creds, "accountNum", "Easypaisa account number"),
      }),
    });
    const data = await readJson(res);
    const raw = { responseCode: data?.responseCode, transactionStatus: data?.transactionStatus, amount: data?.transactionAmount };
    const status = String(data?.transactionStatus || "").toUpperCase();
    if (res.ok && data?.responseCode === "0000" && status === "PAID") {
      const paidMinor = Math.round(Number(data.transactionAmount || 0) * 100);
      if (paidMinor && paidMinor !== Math.round(session.amountMinor)) return { status: "failed", reason: "Paid amount does not match the order.", raw };
      return { status: "paid", providerPaymentId: String(data.transactionId || session.providerRef), raw };
    }
    if (status === "FAILED" || status === "REVERSED" || status === "EXPIRED") {
      return { status: "failed", reason: `Easypaisa: ${status.toLowerCase()}`, raw };
    }
    return { status: "pending", raw };
  },
};

// ---------------------------------------------------------------------------
// PayFast (Pakistan, gopayfast.com) — token + hosted page, validation_hash on return
// ---------------------------------------------------------------------------
const payfastBase = (mode: Mode) => (mode === "live" ? "https://ipg1.apps.net.pk" : "https://ipguat.apps.net.pk");

export function payfastValidationHash(basketId: string, securedKey: string, merchantId: string, errCode: string) {
  return createHash("sha256").update(`${basketId}|${securedKey}|${merchantId}|${errCode}`).digest("hex");
}

const payfast: GatewayAdapter = {
  provider: "payfast",
  label: "PayFast",
  tagline: "Cards, bank accounts & wallets in Pakistan.",
  currencies: ["PKR"],
  docsUrl: "https://gopayfast.com",
  fields: [
    { key: "merchantId", label: "Merchant ID", secret: false, required: true },
    { key: "securedKey", label: "Secured key", secret: true, required: true },
    { key: "merchantName", label: "Merchant name (shown on PayFast)", secret: false, required: false },
  ],
  async start(creds, ctx, fetchImpl) {
    const merchantId = req(creds, "merchantId", "PayFast merchant ID");
    const securedKey = req(creds, "securedKey", "PayFast secured key");
    const basketId = ctx.sessionId.replace(/-/g, "").slice(0, 30);
    const amount = major(ctx.amountMinor);
    const tokenRes = await fetchImpl(`${payfastBase(ctx.mode)}/Ecommerce/api/Transaction/GetAccessToken`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ MERCHANT_ID: merchantId, SECURED_KEY: securedKey, BASKET_ID: basketId, TXNAMT: amount, CURRENCY_CODE: "PKR" }).toString(),
    });
    const tokenData = await readJson(tokenRes);
    if (!tokenRes.ok || !tokenData?.ACCESS_TOKEN) throw new Error(tokenData?.errorDescription || "PayFast could not start the payment.");
    const t = pkt(ctx.now || new Date());
    const fields: Record<string, string> = {
      MERCHANT_ID: merchantId,
      MERCHANT_NAME: String(creds.merchantName || ctx.storeName).slice(0, 60),
      TOKEN: String(tokenData.ACCESS_TOKEN),
      PROCCODE: "00",
      TXNAMT: amount,
      CURRENCY_CODE: "PKR",
      BASKET_ID: basketId,
      ORDER_DATE: `${t.y}-${t.m}-${t.d} ${t.H}:${t.M}:${t.S}`,
      CUSTOMER_MOBILE_NO: String(ctx.customer.phone || ""),
      CUSTOMER_EMAIL_ADDRESS: String(ctx.customer.email || ""),
      SIGNATURE: randomBytes(8).toString("hex"),
      VERSION: "MADEMINDS-1.0",
      TXNDESC: `Order ${ctx.orderNumber}`,
      SUCCESS_URL: ctx.returnUrl,
      FAILURE_URL: ctx.returnUrl,
      CHECKOUT_URL: `${ctx.returnUrl}${ctx.returnUrl.includes("?") ? "&" : "?"}ipn=1`,
      TRAN_TYPE: "ECOMM_PURCHASE",
    };
    return {
      providerRef: basketId,
      action: { kind: "form", method: "POST", url: `${payfastBase(ctx.mode)}/Ecommerce/api/Transaction/PostTransaction`, fields },
    };
  },
  async verifyReturn(creds, session, params) {
    const basketId = String(params.basket_id || params.BASKET_ID || "");
    const errCode = String(params.err_code ?? params.ERR_CODE ?? "");
    const hash = String(params.validation_hash || params.VALIDATION_HASH || "");
    if (!basketId || !hash) return { status: "pending" };
    if (basketId !== session.providerRef) return { status: "failed", reason: "Payment reference mismatch." };
    const expected = payfastValidationHash(basketId, req(creds, "securedKey", "PayFast secured key"), req(creds, "merchantId", "PayFast merchant ID"), errCode);
    if (!safeEqual(hash.toLowerCase(), expected)) return { status: "failed", reason: "PayFast signature could not be verified." };
    const raw = { err_code: errCode, err_msg: params.err_msg, transaction_id: params.transaction_id };
    if (errCode === "000" || errCode === "00") return { status: "paid", providerPaymentId: String(params.transaction_id || basketId), raw };
    return { status: "failed", reason: String(params.err_msg || `PayFast code ${errCode}`), raw };
  },
};

export const GATEWAYS: Record<PaymentProvider, GatewayAdapter> = { stripe, safepay, jazzcash, easypaisa, payfast };
export const PROVIDERS = Object.keys(GATEWAYS) as PaymentProvider[];

export function gatewayCatalog() {
  return PROVIDERS.map((p) => {
    const g = GATEWAYS[p];
    return { provider: p, label: g.label, tagline: g.tagline, currencies: g.currencies, fields: g.fields, docsUrl: g.docsUrl, hasWebhook: Boolean(g.verifyWebhook) };
  });
}

export function supportsCurrency(provider: PaymentProvider, currencyCode: string) {
  const list = GATEWAYS[provider].currencies;
  return !list || list.includes(String(currencyCode || "").toUpperCase());
}

/** Masked credential values for display ("sk_test_…4f2a"). */
export function credentialHints(provider: PaymentProvider, creds: Creds): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of GATEWAYS[provider].fields) {
    const v = String(creds[f.key] || "");
    if (!v) continue;
    out[f.key] = f.secret ? (v.length <= 8 ? "••••" : `${v.slice(0, 4)}…${v.slice(-4)}`) : v;
  }
  return out;
}

/** An auto-submitting HTML form (used to post the shopper to a gateway). */
export function autoSubmitHtml(action: PaymentAction, title = "Redirecting to payment…"): string {
  const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  if (action.kind === "redirect") {
    return `<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><meta http-equiv="refresh" content="0;url=${esc(action.url)}"><p style="font-family:sans-serif">${esc(title)} <a href="${esc(action.url)}">Continue</a></p>`;
  }
  const inputs = Object.entries(action.fields)
    .map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`)
    .join("");
  return `<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><body style="font-family:sans-serif;display:grid;place-items:center;min-height:90vh"><form id="f" method="${action.method}" action="${esc(action.url)}">${inputs}<p>${esc(title)}</p><button type="submit">Continue</button></form><script>document.getElementById("f").submit()</script></body>`;
}
