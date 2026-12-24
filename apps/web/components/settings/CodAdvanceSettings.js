"use client";

import { Plus, Trash2 } from "lucide-react";
import { Field, PlanNote, toMajor, toMinor, usePlan } from "../commerce/commerceUi";

/** Which COD orders must pay a part online first. Part of the Payments & COD form, which saves it. */
export default function CodAdvanceSettings({ value, currency, onChange }) {
  const plan = usePlan();
  const config = { enabled: false, rules: [], ...(value || {}) };
  const setRules = (rules) => onChange({ ...config, rules });
  const setRule = (i, patch) => setRules(config.rules.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const newRule = { id: `r${Date.now().toString(36)}`, cities: [], minTotalMinor: 0, kind: "percentage", value: 10 };
  return (
    <div className="pcBox">
      <strong>Advance on COD orders</strong>
      <small className="pcHint">The customer pays a part online to confirm the order, and the rest to the rider. They pay it with your gateway from Online Payments, or by bank transfer when you accept that.</small>
      <PlanNote plan={plan} feature="codAdvance">COD advance starts on the Growth plan.</PlanNote>
      <label className="pcSwitch">
        <input type="checkbox" checked={config.enabled} onChange={(e) => onChange({ enabled: e.target.checked, rules: e.target.checked && !config.rules.length ? [newRule] : config.rules })} /> Ask for an advance
      </label>
      {config.enabled &&
        config.rules.map((r, i) => (
          <div key={r.id} className="pcGrid6">
            <Field label="Cities (empty = all)" span={2}>
              <input className="shopifyInput" defaultValue={r.cities.join(", ")} onBlur={(e) => setRule(i, { cities: e.target.value.split(",").map((c) => c.trim()).filter(Boolean) })} placeholder="Quetta, Gilgit" />
            </Field>
            <Field label={`Orders from (${currency})`}><input className="shopifyInput" type="number" min="0" value={toMajor(r.minTotalMinor)} onChange={(e) => setRule(i, { minTotalMinor: toMinor(e.target.value) })} /></Field>
            <Field label="Advance">
              <select className="shopifySelect" value={r.kind} onChange={(e) => setRule(i, { kind: e.target.value, value: e.target.value === "percentage" ? 10 : 20000 })}>
                <option value="percentage">Percent of the order</option>
                <option value="fixed">Fixed amount</option>
              </select>
            </Field>
            <Field label={r.kind === "percentage" ? "Percent" : `Amount (${currency})`}>
              <input className="shopifyInput" type="number" min="1" max={r.kind === "percentage" ? 100 : undefined} value={r.kind === "percentage" ? r.value : toMajor(r.value)} onChange={(e) => setRule(i, { value: r.kind === "percentage" ? Math.round(Number(e.target.value)) : toMinor(e.target.value) })} />
            </Field>
            <button type="button" className="shopifyRowBtn danger" aria-label="Remove rule" onClick={() => setRules(config.rules.filter((_, k) => k !== i))}><Trash2 size={13} /></button>
          </div>
        ))}
      {config.enabled && config.rules.length < 20 && (
        <div className="pcRowWrap">
          <button type="button" className="shopifyRowBtn" onClick={() => setRules([...config.rules, newRule])}><Plus size={13} /> Add a rule</button>
          {config.rules.length > 1 && <small className="pcHint">The first rule that fits an order is used.</small>}
        </div>
      )}
    </div>
  );
}
