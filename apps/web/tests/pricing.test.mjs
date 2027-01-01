import test from "node:test";
import assert from "node:assert/strict";
import { PLAN_IDS, REGIONS, countryForTimezone, countryFromRequest, quoteForCountry, regionForCountry } from "../lib/pricing.js";

test("each country sees its own market's prices, everyone else US dollars", () => {
  const expected = { PK: "PK", in: "IN", AE: "AE", SA: "SA", QA: "AE", KW: "AE", DE: "EU", FR: "EU", NO: "EU", GB: "GB", US: "US", CA: "CA", AU: "AU", BR: "US", "": "US", XX: "US", T1: "US" };
  for (const [country, region] of Object.entries(expected)) assert.equal(regionForCountry(country), region, country);
  assert.equal(regionForCountry("constructor"), "US");
});

test("the country comes from the IP headers first, then the time zone", () => {
  const h = (o) => new Headers(o);
  assert.equal(countryFromRequest(h({ "x-vercel-ip-country": "SA" }), "Asia/Karachi"), "SA");
  assert.equal(countryFromRequest(h({ "cf-ipcountry": "PK", "x-vercel-ip-country": "US" }), ""), "PK");
  assert.equal(countryFromRequest(h({ "cf-ipcountry": "XX" }), "Asia/Karachi"), "PK");
  assert.equal(countryFromRequest(h({}), "Asia/Karachi"), "PK");
  assert.equal(countryFromRequest(h({}), undefined), "");
  assert.equal(countryForTimezone("Europe/Berlin"), "EU");
  assert.equal(countryForTimezone("Europe/Istanbul"), "");
  assert.equal(countryForTimezone("America/Toronto"), "CA");
  assert.equal(countryForTimezone("America/New_York"), "");
});

test("Pakistan payment steps match the offer", () => {
  const { plans, currency, zero } = quoteForCountry("PK");
  assert.equal(zero, "Rs 0");
  assert.equal(currency, "PKR");
  assert.deepEqual(plans.launch, { setup: "Rs 14,990", monthly: "Rs 2,499", annual: "Rs 39,990", saving: "Rs 4,988", firstYear: "Rs 44,978", monthlyStart: "Rs 7,495", monthlyLaunch: "Rs 7,495", freeSaving: "Rs 7,497", annualStart: "Rs 19,995", annualLaunch: "Rs 19,995" });
  assert.deepEqual([plans.growth.monthlyStart, plans.growth.monthlyLaunch, plans.growth.firstYear, plans.growth.saving], ["Rs 14,995", "Rs 14,995", "Rs 71,978", "Rs 6,988"]);
  assert.deepEqual([plans.scale.monthlyStart, plans.scale.monthlyLaunch, plans.scale.firstYear, plans.scale.saving], ["Rs 24,995", "Rs 24,995", "Rs 1,21,978", "Rs 11,988"]);
});

test("an annual bundle costs setup plus ten months' fees", () => {
  for (const [code, market] of Object.entries(REGIONS)) {
    for (const id of PLAN_IDS) {
      const { setup, monthly, annual } = market.plans[id];
      // Pakistan's bundles are rounded up to the next ...990.
      assert.equal(annual, setup + monthly * 10 + (code === "PK" ? 10 : 0), `${code} ${id}`);
    }
  }
});

test("add-ons use the market's currency, at the US ratio where there is no local list", () => {
  const landing = (c) => quoteForCountry(c).addons.find((a) => a.id === "landing").price;
  assert.deepEqual(["PK", "IN", "SA", "US", "DE", "GB", "CA", "AU"].map(landing), ["Rs 4,999", "₹1,699", "SAR 119", "$49", "€39", "£34", "CAD 64", "AUD 69"]);
});
