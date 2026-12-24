"use client";

import { useCallback, useEffect, useState } from "react";
import { Globe2, Loader2, MapPin, Pencil, Plus, Trash2, Truck } from "lucide-react";
import { apiFetch, extractApiError } from "../../lib/apiClient";
import { formatTenantMoney } from "../../lib/formatCurrency";

/* Shipping zones & rates: where the store ships and what each destination pays. */

const toMinor = (major) => Math.max(0, Math.round(Number(major || 0) * 100));
const toMajor = (minor) => (minor == null ? "" : String(Number(minor) / 100));
const splitList = (raw) =>
  String(raw || "")
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);

const newRate = () => ({
  id: "",
  name: "Standard delivery",
  type: "flat",
  minValue: "",
  maxValue: "",
  price: "",
  freeAbove: "",
  etaLabel: "2–4 business days",
  codAvailable: true,
});

function zoneToForm(zone) {
  return {
    id: zone?.id || "",
    name: zone?.name || "",
    countries: (zone?.countries || []).join(", "),
    cities: (zone?.cities || []).join(", "),
    isActive: zone ? zone.isActive : true,
    position: zone?.position ?? 100,
    rates: zone
      ? zone.rates.map((r) => ({
          id: r.id,
          name: r.name,
          type: r.type,
          // weight values are grams; subtotal values are money (stored in minor units)
          minValue: r.minValue == null ? "" : r.type === "subtotal" ? toMajor(r.minValue) : String(r.minValue),
          maxValue: r.maxValue == null ? "" : r.type === "subtotal" ? toMajor(r.maxValue) : String(r.maxValue),
          price: toMajor(r.priceMinor),
          freeAbove: r.freeAboveMinor ? toMajor(r.freeAboveMinor) : "",
          etaLabel: r.etaLabel || "",
          codAvailable: r.codAvailable !== false,
        }))
      : [newRate()],
  };
}

function formToPayload(form) {
  const bound = (v, type) => (v === "" || v == null ? null : type === "subtotal" ? toMinor(v) : Math.max(0, Math.round(Number(v))));
  return {
    name: form.name.trim(),
    countries: splitList(form.countries).map((c) => c.toUpperCase()),
    cities: splitList(form.cities),
    isActive: form.isActive,
    position: Number(form.position) || 100,
    rates: form.rates.map((r) => ({
      ...(r.id ? { id: r.id } : {}),
      name: r.name.trim(),
      type: r.type,
      minValue: r.type === "flat" ? null : bound(r.minValue, r.type),
      maxValue: r.type === "flat" ? null : bound(r.maxValue, r.type),
      priceMinor: toMinor(r.price),
      freeAboveMinor: r.freeAbove === "" ? null : toMinor(r.freeAbove),
      etaLabel: r.etaLabel.trim(),
      codAvailable: Boolean(r.codAvailable),
    })),
  };
}

const card = { background: "#ffffff", border: "1px solid #e3e3e3", borderRadius: "12px", padding: "20px 22px", display: "grid", gap: "14px" };
const input = { height: 36, borderRadius: 8, border: "1px solid #ddd5c9", padding: "0 10px", fontSize: 13, width: "100%", boxSizing: "border-box" };
const lbl = { display: "grid", gap: 5, fontSize: 12.5, fontWeight: 600, color: "#353431" };

export default function ShippingZonesPanel() {
  const [zones, setZones] = useState([]);
  const [currency, setCurrency] = useState("USD");
  const [storeCountry, setStoreCountry] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState(null);
  const [test, setTest] = useState({ city: "", countryCode: "", subtotal: "", weight: "" });
  const [testResult, setTestResult] = useState(null);

  const money = (minor) => formatTenantMoney(Number(minor || 0) / 100, currency);

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await apiFetch("/api/v1/shipping-zones");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Could not load shipping zones."));
      setZones(data.zones || []);
      setCurrency(data.currencyCode || "USD");
      setStoreCountry(data.countryCode || "");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = formToPayload(form);
      const res = await apiFetch(form.id ? `/api/v1/shipping-zones/${form.id}` : "/api/v1/shipping-zones", {
        method: form.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Could not save the zone."));
      setNotice(`Zone “${payload.name}” saved.`);
      setForm(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(zone) {
    if (!window.confirm(`Delete the shipping zone “${zone.name}”? Customers in it will fall back to other zones.`)) return;
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch(`/api/v1/shipping-zones/${zone.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Could not delete the zone."));
      setNotice(`Zone “${zone.name}” deleted.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function runTest(e) {
    e.preventDefault();
    setTestResult(null);
    try {
      const res = await apiFetch("/api/v1/shipping-zones/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city: test.city,
          countryCode: test.countryCode || storeCountry,
          subtotalMinor: toMinor(test.subtotal),
          weightGrams: Math.round(Number(test.weight || 0)),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Preview failed."));
      setTestResult(data.quote);
    } catch (err) {
      setTestResult({ error: err.message });
    }
  }

  const setRate = (i, k, v) => setForm((f) => ({ ...f, rates: f.rates.map((r, idx) => (idx === i ? { ...r, [k]: v } : r)) }));

  if (loading) {
    return (
      <div style={card} aria-busy="true">
        <div className="adminSkeleton" style={{ height: 22, width: "40%" }} />
        <div className="adminSkeleton" style={{ height: 120, borderRadius: 10 }} />
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 20 }}>
      {error && <div className="adminErrorBanner">{error}</div>}
      {notice && (
        <div style={{ background: "var(--dash-accent-soft, #fbf1eb)", border: "1px solid var(--dash-border, #f4d9ca)", color: "var(--dash-accent-ink, #9a3d15)", padding: "11px 14px", borderRadius: 10, fontSize: 13, fontWeight: 600 }}>
          {notice}
        </div>
      )}

      <section style={card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 750, color: "var(--dash-ink, #141413)", display: "flex", alignItems: "center", gap: 8 }}>
              <Truck size={17} color="#c4511f" /> Shipping zones &amp; rates
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--dash-muted, #66645e)", maxWidth: 640 }}>
              Charge different delivery fees by city or country. At checkout the most specific zone wins (city → country → rest of
              world). With no zones, your flat fee from <b>Shipping Defaults</b> is used. Customers outside every zone can’t check out.
            </p>
          </div>
          {!form && (
            <button type="button" className="shopifyBtnPrimary" onClick={() => setForm(zoneToForm(null))}>
              <Plus size={14} /> Add zone
            </button>
          )}
        </div>

        {zones.length === 0 && !form && (
          <div style={{ padding: "22px", border: "1px dashed var(--dash-border-strong, #ddd5c9)", borderRadius: 10, fontSize: 13, color: "var(--dash-muted, #66645e)", textAlign: "center" }}>
            No zones yet — every order uses your flat delivery fee.
          </div>
        )}

        {zones.map((z) => (
          <div key={z.id} style={{ border: "1px solid var(--dash-border, #e9e2d8)", borderRadius: 10, padding: "14px 16px", display: "grid", gap: 8, opacity: z.isActive ? 1 : 0.6 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
              <div>
                <strong style={{ fontSize: 14.5 }}>{z.name}</strong>
                {!z.isActive && <span style={{ marginLeft: 8, fontSize: 11, color: "var(--dash-accent-ink, #9a3d15)", fontWeight: 700 }}>INACTIVE</span>}
                <div style={{ fontSize: 12.5, color: "var(--dash-muted, #66645e)", display: "flex", gap: 12, flexWrap: "wrap", marginTop: 3 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <Globe2 size={12} /> {z.countries.length ? z.countries.join(", ") : "All countries"}
                  </span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <MapPin size={12} /> {z.cities.length ? z.cities.join(", ") : "All cities"}
                  </span>
                </div>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className="shopifyRowBtn" disabled={busy} onClick={() => setForm(zoneToForm(z))}>
                  <Pencil size={12} /> Edit
                </button>
                <button type="button" className="shopifyRowBtn" disabled={busy} onClick={() => remove(z)} aria-label={`Delete ${z.name}`}>
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
            <div style={{ display: "grid", gap: 4 }}>
              {z.rates.map((r) => (
                <div key={r.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13, background: "var(--dash-surface-2, #faf8f4)", borderRadius: 8, padding: "7px 10px" }}>
                  <span>
                    {r.name}
                    {r.etaLabel ? <span style={{ color: "var(--dash-muted, #66645e)" }}> · {r.etaLabel}</span> : null}
                    {r.type === "weight" && (
                      <span style={{ color: "var(--dash-muted, #66645e)" }}> · {r.minValue ?? 0}–{r.maxValue ?? "∞"} g</span>
                    )}
                    {r.type === "subtotal" && (
                      <span style={{ color: "var(--dash-muted, #66645e)" }}> · orders {money(r.minValue ?? 0)}–{r.maxValue == null ? "∞" : money(r.maxValue)}</span>
                    )}
                    {r.codAvailable === false && <span style={{ color: "var(--dash-accent-ink, #9a3d15)" }}> · no COD</span>}
                  </span>
                  <span style={{ fontWeight: 700 }}>
                    {Number(r.priceMinor) === 0 ? "Free" : money(r.priceMinor)}
                    {r.freeAboveMinor ? <span style={{ fontWeight: 500, color: "var(--dash-muted, #66645e)" }}> (free over {money(r.freeAboveMinor)})</span> : null}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {form && (
        <form onSubmit={save} style={card}>
          <h3 style={{ margin: 0, fontSize: 15 }}>{form.id ? `Edit “${form.name}”` : "New shipping zone"}</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
            <label style={lbl}>
              Zone name
              <input style={input} required value={form.name} placeholder="e.g. Karachi, Punjab, Rest of Pakistan" onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label style={lbl}>
              Countries (2-letter codes)
              <input style={input} value={form.countries} placeholder={`e.g. ${storeCountry || "PK"} — empty = all countries`} onChange={(e) => setForm({ ...form, countries: e.target.value })} />
            </label>
            <label style={lbl}>
              Priority (lower checked first)
              <input style={input} type="number" min={0} value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
            </label>
          </div>
          <label style={lbl}>
            Cities (comma or one per line — empty = every city in the countries)
            <textarea
              style={{ ...input, height: 64, padding: "8px 10px", resize: "vertical" }}
              value={form.cities}
              placeholder="Karachi, Hyderabad"
              onChange={(e) => setForm({ ...form, cities: e.target.value })}
            />
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Zone is active
          </label>

          <div style={{ display: "grid", gap: 10 }}>
            <strong style={{ fontSize: 13.5 }}>Rates ({currency})</strong>
            {form.rates.map((r, i) => (
              <div key={i} style={{ border: "1px solid var(--dash-border, #e9e2d8)", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
                  <label style={lbl}>Name<input style={input} required value={r.name} onChange={(e) => setRate(i, "name", e.target.value)} /></label>
                  <label style={lbl}>
                    Applies
                    <select style={input} value={r.type} onChange={(e) => setRate(i, "type", e.target.value)}>
                      <option value="flat">Always</option>
                      <option value="weight">By cart weight (g)</option>
                      <option value="subtotal">By order value</option>
                    </select>
                  </label>
                  {r.type !== "flat" && (
                    <>
                      <label style={lbl}>{r.type === "weight" ? "Min grams" : "Min order"}<input style={input} type="number" min={0} step="any" value={r.minValue} onChange={(e) => setRate(i, "minValue", e.target.value)} /></label>
                      <label style={lbl}>{r.type === "weight" ? "Max grams" : "Max order"}<input style={input} type="number" min={0} step="any" placeholder="No limit" value={r.maxValue} onChange={(e) => setRate(i, "maxValue", e.target.value)} /></label>
                    </>
                  )}
                  <label style={lbl}>Price<input style={input} type="number" min={0} step="any" required value={r.price} placeholder="0 = free" onChange={(e) => setRate(i, "price", e.target.value)} /></label>
                  <label style={lbl}>Free over (optional)<input style={input} type="number" min={0} step="any" value={r.freeAbove} onChange={(e) => setRate(i, "freeAbove", e.target.value)} /></label>
                  <label style={lbl}>Delivery time<input style={input} value={r.etaLabel} onChange={(e) => setRate(i, "etaLabel", e.target.value)} /></label>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                    <input type="checkbox" checked={r.codAvailable} onChange={(e) => setRate(i, "codAvailable", e.target.checked)} /> Cash on delivery allowed
                  </label>
                  {form.rates.length > 1 && (
                    <button type="button" className="shopifyRowBtn" onClick={() => setForm((f) => ({ ...f, rates: f.rates.filter((_, idx) => idx !== i) }))}>
                      <Trash2 size={12} /> Remove rate
                    </button>
                  )}
                </div>
              </div>
            ))}
            {form.rates.length < 20 && (
              <button type="button" className="shopifyRowBtn" style={{ justifySelf: "start" }} onClick={() => setForm((f) => ({ ...f, rates: [...f.rates, newRate()] }))}>
                <Plus size={12} /> Add rate
              </button>
            )}
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" className="shopifyBtnPrimary" disabled={busy}>
              {busy ? <Loader2 size={14} /> : null} Save zone
            </button>
            <button type="button" className="shopifyBtnSecondary" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      <form onSubmit={runTest} style={card}>
        <h3 style={{ margin: 0, fontSize: 15 }}>Test a delivery address</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, alignItems: "end" }}>
          <label style={lbl}>City<input style={input} value={test.city} onChange={(e) => setTest({ ...test, city: e.target.value })} /></label>
          <label style={lbl}>Country<input style={input} maxLength={2} placeholder={storeCountry} value={test.countryCode} onChange={(e) => setTest({ ...test, countryCode: e.target.value })} /></label>
          <label style={lbl}>Order value<input style={input} type="number" min={0} step="any" value={test.subtotal} onChange={(e) => setTest({ ...test, subtotal: e.target.value })} /></label>
          <label style={lbl}>Weight (g)<input style={input} type="number" min={0} value={test.weight} onChange={(e) => setTest({ ...test, weight: e.target.value })} /></label>
          <button type="submit" className="shopifyBtnSecondary">Check rates</button>
        </div>
        {testResult && (
          <div style={{ fontSize: 13, background: "var(--dash-surface-2, #faf8f4)", border: "1px solid var(--dash-border, #e9e2d8)", borderRadius: 8, padding: "10px 12px" }}>
            {testResult.error
              ? testResult.error
              : !testResult.configured
                ? "No zones — the flat fee from Shipping Defaults applies."
                : !testResult.zone || !testResult.options.length
                  ? "No zone covers this address: checkout will be blocked."
                  : (
                    <>
                      Zone <b>{testResult.zone.name}</b>:{" "}
                      {testResult.options.map((o) => `${o.name} ${o.priceMinor === 0 ? "Free" : money(o.priceMinor)}`).join(" · ")}
                    </>
                  )}
          </div>
        )}
      </form>
    </div>
  );
}
