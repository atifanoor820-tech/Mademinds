import assert from "node:assert/strict";
import test from "node:test";
import { pickShippingOption, quoteShipping, ZoneLike } from "./shipping-engine";

const zone = (over: Partial<ZoneLike>): ZoneLike => ({
  id: over.id || "z",
  name: over.name || "Zone",
  countries: [],
  cities: [],
  rates: [],
  isActive: true,
  position: 100,
  ...over,
});

const zones: ZoneLike[] = [
  zone({
    id: "khi",
    name: "Karachi",
    countries: ["PK"],
    cities: ["Karachi"],
    rates: [{ id: "khi-std", name: "Same city", type: "flat", priceMinor: 15000 }],
  }),
  zone({
    id: "pk",
    name: "Pakistan",
    countries: ["PK"],
    rates: [
      { id: "pk-std", name: "Standard", type: "flat", priceMinor: 25000, freeAboveMinor: 500000 },
      { id: "pk-exp", name: "Express", type: "flat", priceMinor: 45000, codAvailable: false },
      { id: "pk-heavy", name: "Heavy parcel", type: "weight", minValue: 5000, priceMinor: 90000 },
    ],
  }),
  zone({
    id: "row",
    name: "Rest of world",
    rates: [{ id: "row-std", name: "International", type: "subtotal", minValue: 0, maxValue: 10000000, priceMinor: 300000 }],
  }),
];

test("no active zones means the flat store fee is used", () => {
  assert.deepEqual(quoteShipping([], { subtotalMinor: 1000 }), { configured: false });
  assert.deepEqual(quoteShipping([zone({ isActive: false })], { subtotalMinor: 1000 }), { configured: false });
  assert.equal(pickShippingOption({ configured: false }), null);
});

test("a city zone beats the country zone (case and spaces ignored)", () => {
  const q = quoteShipping(zones, { countryCode: "pk", city: "  KARACHI ", subtotalMinor: 1000 });
  assert.ok(q.configured);
  assert.equal(q.configured && q.zone?.id, "khi");
  assert.equal(pickShippingOption(q)?.priceMinor, 15000);
});

test("other cities fall back to the country zone, cheapest first", () => {
  const q = quoteShipping(zones, { countryCode: "PK", city: "Lahore", subtotalMinor: 1000 });
  assert.ok(q.configured && q.zone?.id === "pk");
  assert.deepEqual(q.configured && q.options.map((o) => o.id), ["pk-std", "pk-exp"]);
});

test("free-above threshold makes a rate free", () => {
  const q = quoteShipping(zones, { countryCode: "PK", city: "Lahore", subtotalMinor: 600000 });
  const std = q.configured ? q.options.find((o) => o.id === "pk-std") : undefined;
  assert.equal(std?.priceMinor, 0);
  assert.equal(std?.isFree, true);
});

test("weight rates only show for heavy carts", () => {
  const q = quoteShipping(zones, { countryCode: "PK", city: "Multan", subtotalMinor: 1000, weightGrams: 6000 });
  assert.ok(q.configured && q.options.some((o) => o.id === "pk-heavy"));
});

test("other countries use the rest-of-world zone", () => {
  const q = quoteShipping(zones, { countryCode: "AE", city: "Dubai", subtotalMinor: 1000 });
  assert.equal(q.configured && q.zone?.id, "row");
});

test("no matching zone means we don't ship there", () => {
  const onlyPk = zones.filter((z) => z.id !== "row");
  const q = quoteShipping(onlyPk, { countryCode: "AE", city: "Dubai", subtotalMinor: 1000 });
  assert.throws(() => pickShippingOption(q), /don't deliver/);
});

test("a picked rate id must exist in the quote", () => {
  const q = quoteShipping(zones, { countryCode: "PK", city: "Lahore", subtotalMinor: 1000 });
  assert.equal(pickShippingOption(q, "pk-exp")?.name, "Express");
  assert.equal(pickShippingOption(q, "pk-exp")?.codAvailable, false);
  assert.throws(() => pickShippingOption(q, "khi-std"), /not available/);
});
