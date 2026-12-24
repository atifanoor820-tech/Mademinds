"use client";

import { useState } from "react";
import { FlaskConical, Plus, Trash2, Trophy } from "lucide-react";
import { api, Badge, Banners, Card, Empty, Field, fmtDate, Modal, money, PlanNote, TableSkeleton, useAction, useApiResource, usePlan } from "./commerceUi";

const KEYS = ["a", "b", "c", "d"];
const blankVariant = (i) => ({ key: KEYS[i], name: i === 0 ? "No offer" : `Offer ${i}`, weight: 50, offer: "", message: "" });

function TestEditor({ options, onClose, onSaved }) {
  const [name, setName] = useState("");
  const [variants, setVariants] = useState([blankVariant(0), blankVariant(1)]);
  const { busy, error, run } = useAction();
  const setVariant = (i, patch) => setVariants((v) => v.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const total = variants.reduce((s, v) => s + Number(v.weight || 0), 0) || 1;

  function save(e) {
    e.preventDefault();
    run(async () => {
      await api("offer-tests", {
        method: "POST",
        body: {
          name,
          variants: variants.map(({ offer, ...v }) => {
            const [offerType, offerId] = offer ? offer.split(":") : ["none", null];
            return { ...v, weight: Number(v.weight), offerType, offerId };
          }),
        },
      });
      onSaved();
    });
  }
  return (
    <Modal
      title="New offer test"
      width={640}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="shopifyRowBtn" onClick={onClose}>Cancel</button>
          <button type="submit" form="pcTestForm" className="shopifyBtnPrimary" disabled={busy}>{busy ? "Saving…" : "Create test"}</button>
        </>
      }
    >
      <form id="pcTestForm" className="pcForm" onSubmit={save}>
        <Banners error={error} />
        <Field label="Name of the test"><input className="shopifyInput" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="10% off or free delivery?" /></Field>
        {variants.map((v, i) => (
          <div key={v.key} className="pcBox">
            <div className="pcVariantHead">
              <strong>Version {v.key.toUpperCase()} · {Math.round((Number(v.weight || 0) / total) * 100)}% of visitors</strong>
              {i > 1 && <button type="button" className="shopifyRowBtn danger" onClick={() => setVariants(variants.filter((_, k) => k !== i))} aria-label={`Remove version ${v.key.toUpperCase()}`}><Trash2 size={13} /></button>}
            </div>
            <div className="pcGrid2">
              <Field label="Name"><input className="shopifyInput" required maxLength={60} value={v.name} onChange={(e) => setVariant(i, { name: e.target.value })} /></Field>
              <Field label="Share (1 to 100)"><input className="shopifyInput" type="number" min="1" max="100" value={v.weight} onChange={(e) => setVariant(i, { weight: e.target.value })} /></Field>
              <Field label="Offer these visitors get">
                <select className="shopifySelect" value={v.offer} onChange={(e) => setVariant(i, { offer: e.target.value })}>
                  <option value="">No offer</option>
                  {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </Field>
              <Field label="Message on the store (optional)"><input className="shopifyInput" maxLength={160} value={v.message} onChange={(e) => setVariant(i, { message: e.target.value })} placeholder="Today: 10% off everything" /></Field>
            </div>
          </div>
        ))}
        {variants.length < 4 && <div><button type="button" className="shopifyRowBtn" onClick={() => setVariants([...variants, blankVariant(variants.length)])}><Plus size={13} /> Add a version</button></div>}
        <p className="pcHint">Only offers that are switched on can be tested. While the test runs, each visitor always sees the same version and nobody else gets these offers.</p>
      </form>
    </Modal>
  );
}

function TestCard({ test, currency, busy, onStart, onFinish, onDelete }) {
  const results = test.results || [];
  const rate = (r) => (r.visitors ? (r.buyers / r.visitors) * 100 : 0);
  const best = results.reduce((a, b) => (rate(b) > rate(a) ? b : a), results[0]);
  return (
    <Card
      title={test.name}
      subtitle={test.startedAt ? `${fmtDate(test.startedAt)} → ${test.finishedAt ? fmtDate(test.finishedAt) : "running"}` : "Not started"}
      actions={
        <>
          <Badge status={test.status === "running" ? "active" : test.status === "finished" ? "completed" : "draft"}>{test.status}</Badge>
          {test.status === "draft" && <button type="button" className="shopifyBtnPrimary" disabled={busy} onClick={onStart}>Start test</button>}
          {test.status === "running" && <button type="button" className="shopifyRowBtn" disabled={busy} onClick={() => onFinish("")}>End without a winner</button>}
          {test.status !== "running" && <button type="button" className="shopifyRowBtn danger" disabled={busy} aria-label={`Delete ${test.name}`} onClick={onDelete}><Trash2 size={13} /></button>}
        </>
      }
    >
      <div className="adminTableWrap">
        <table className="adminTable">
          <thead><tr><th>Version</th><th>Visitors</th><th>Buyers</th><th>Conversion</th><th>Sales per visitor</th><th>Compared to A</th><th /></tr></thead>
          <tbody>
            {test.variants.map((v, i) => {
              const r = results[i] || { visitors: 0, buyers: 0, revenueMinor: 0 };
              return (
                <tr key={v.key}>
                  <td><b>{v.key.toUpperCase()}</b> · {v.name} {test.winnerKey === v.key && <Trophy size={13} aria-label="Winner" />}</td>
                  <td>{r.visitors}</td>
                  <td>{r.buyers}</td>
                  <td>{rate(r).toFixed(1)}%</td>
                  <td>{money(r.visitors ? Math.round(r.revenueMinor / r.visitors) : 0, currency)}</td>
                  <td className="pcMuted">{i === 0 ? "—" : r.visitors < 100 ? "Needs 100+ visitors" : `${rate(r) >= rate(results[0]) ? "Better" : "Worse"}, ${Math.min(99, Math.round((r.confidence || 0) * 100))}% sure`}</td>
                  <td className="pcRight">{test.status === "running" && <button type="button" className="shopifyRowBtn" disabled={busy} onClick={() => onFinish(v.key)}>Pick as winner</button>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {test.status === "running" && best && <p className="pcHint">Wait until a version is at least 95% sure before you pick it. Below that, the difference can still be luck.</p>}
    </Card>
  );
}

export default function OfferTestsPanel({ currency, automatic }) {
  const plan = usePlan();
  const { data, loading, error, reload } = useApiResource("offer-tests");
  const { data: offerData } = useApiResource("offers");
  const [creating, setCreating] = useState(false);
  const action = useAction(reload);
  const tests = data?.tests || [];
  const options = [
    ...automatic.filter((d) => d.isActive).map((d) => ({ value: `automatic:${d.id}`, label: `Discount: ${d.title}` })),
    ...(offerData?.offers || []).filter((o) => o.isActive).map((o) => ({ value: `offer:${o.id}`, label: `Bundle: ${o.title}` })),
  ];
  function finish(test, winnerKey) {
    const winner = test.variants.find((v) => v.key === winnerKey);
    const text = winner ? `End the test with “${winner.name}”? Everyone gets this version and the other offers are switched off.` : "End the test? All its offers stay on for everyone.";
    if (window.confirm(text)) action.run(() => api(`offer-tests/${test.id}/finish`, { method: "POST", body: { winnerKey } }), "Test ended.");
  }
  return (
    <>
      <PlanNote plan={plan} feature="offerTesting">Offer testing is in the Scale plan.</PlanNote>
      <Banners error={error || action.error} notice={action.notice} onClear={action.clear} />
      <div className="pcRowBetween">
        <span className="pcMuted pcSmall">Show different offers to different visitors and see which one sells more. One test runs at a time.</span>
        <button type="button" className="shopifyBtnPrimary" onClick={() => setCreating(true)}><Plus size={14} /> New test</button>
      </div>
      {loading && !data ? (
        <Card><TableSkeleton rows={3} cols={5} /></Card>
      ) : tests.length === 0 ? (
        <Card><Empty icon={FlaskConical} title="No tests yet" text="Create two offers first, for example 10% off and free delivery, then test them against each other." /></Card>
      ) : (
        tests.map((t) => (
          <TestCard
            key={t.id}
            test={t}
            currency={currency}
            busy={action.busy}
            onStart={() => action.run(() => api(`offer-tests/${t.id}/start`, { method: "POST", body: {} }), "The test is running.")}
            onFinish={(key) => finish(t, key)}
            onDelete={() => window.confirm(`Delete “${t.name}” and its results?`) && action.run(() => api(`offer-tests/${t.id}`, { method: "DELETE" }), "Test deleted.")}
          />
        ))
      )}
      {creating && (
        <TestEditor
          options={options}
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            action.run(async () => {}, "Test created. Start it when you are ready.");
          }}
        />
      )}
    </>
  );
}
