"use client";

import { useState } from "react";
import { Download, Gift, Plus } from "lucide-react";
import { api, Banners, Card, downloadFile, Empty, Field, fmtDate, localInputToIso, Modal, money, PlanNote, TableSkeleton, toMinor, useAction, useApiResource, usePlan } from "./commerceUi";

/** "name, email, value" per line, as pasted from a sheet. Order of the columns does not matter. */
export function parseRecipients(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.split(/[,;\t]/).map((c) => c.trim()).filter(Boolean))
    .filter((cells) => cells.some((c) => c.includes("@")))
    .map((cells) => {
      const email = cells.find((c) => c.includes("@"));
      const rest = cells.filter((c) => c !== email);
      const value = rest.find((c) => /^\d+(\.\d+)?$/.test(c));
      return { name: rest.filter((c) => c !== value).join(" "), email, ...(value ? { valueMinor: toMinor(value) } : {}) };
    });
}

function BatchModal({ currency, onClose, onSaved }) {
  const [form, setForm] = useState({ name: "", mode: "count", value: "1000", quantity: "50", list: "", expiresAt: "", note: "", sendEmail: true });
  const { busy, error, run } = useAction();
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const recipients = parseRecipients(form.list);
  const count = form.mode === "count" ? Number(form.quantity || 0) : recipients.length;
  const total = form.mode === "count" ? toMinor(form.value) * count : recipients.reduce((s, r) => s + (r.valueMinor ?? toMinor(form.value)), 0);
  function save(e) {
    e.preventDefault();
    run(async () => {
      const res = await api("gift-card-batches", {
        method: "POST",
        body: {
          name: form.name,
          valueMinor: toMinor(form.value),
          ...(form.mode === "count" ? { quantity: count } : { recipients }),
          expiresAt: localInputToIso(form.expiresAt),
          note: form.note,
          sendEmail: form.mode === "list" && form.sendEmail,
        },
      });
      onSaved(res);
    });
  }
  return (
    <Modal
      title="Create gift cards in bulk"
      width={620}
      onClose={onClose}
      footer={<button type="submit" form="pcBatchForm" className="shopifyBtnPrimary" disabled={busy || !count}>{busy ? "Creating…" : `Create ${count} card${count === 1 ? "" : "s"}`}</button>}
    >
      <form id="pcBatchForm" className="pcForm" onSubmit={save}>
        <Banners error={error} />
        <div className="pcGrid2">
          <Field label="Name of this batch"><input className="shopifyInput" required maxLength={100} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Eid giveaway" /></Field>
          <Field label={`Value of each card (${currency || ""})`}><input className="shopifyInput" type="number" min="0.01" step="0.01" required value={form.value} onChange={(e) => set({ value: e.target.value })} /></Field>
          <Field label="Who gets them">
            <select className="shopifySelect" value={form.mode} onChange={(e) => set({ mode: e.target.value })}>
              <option value="count">Nobody yet, only make the codes</option>
              <option value="list">A list of people</option>
            </select>
          </Field>
          {form.mode === "count" && <Field label="How many"><input className="shopifyInput" type="number" min="1" max="1000" value={form.quantity} onChange={(e) => set({ quantity: e.target.value })} /></Field>}
          <Field label="Valid until (optional)"><input className="shopifyInput" type="datetime-local" value={form.expiresAt} onChange={(e) => set({ expiresAt: e.target.value })} /></Field>
          <Field label="Note for your team (optional)"><input className="shopifyInput" value={form.note} onChange={(e) => set({ note: e.target.value })} /></Field>
        </div>
        {form.mode === "list" && (
          <>
            <Field label={`People (${recipients.length} found)`} hint="One person per line: name, email, and a value if it is different. You can paste rows from a sheet.">
              <textarea className="shopifyInput" rows={7} value={form.list} onChange={(e) => set({ list: e.target.value })} placeholder={"Sara Khan, sara@example.com\nAli Raza, ali@example.com, 2500"} />
            </Field>
            <label className="pcSwitch"><input type="checkbox" checked={form.sendEmail} onChange={(e) => set({ sendEmail: e.target.checked })} /> Email each person their code</label>
          </>
        )}
        <p className="pcHint">Total value: <b>{money(total, currency)}</b>. You can download the file with all codes afterwards.</p>
      </form>
    </Modal>
  );
}

export default function GiftCardBatchesPanel({ currency, onCreated }) {
  const plan = usePlan();
  const { data, loading, error, reload } = useApiResource("gift-card-batches");
  const [creating, setCreating] = useState(false);
  const action = useAction(reload);
  const batches = data?.batches || [];
  const button = <button type="button" className="shopifyBtnPrimary" onClick={() => setCreating(true)}><Plus size={14} /> Create in bulk</button>;
  return (
    <>
      <PlanNote plan={plan} feature="bulkGiftCards">Making gift cards in bulk is in the Scale plan.</PlanNote>
      <Banners error={error || action.error} notice={action.notice} onClear={action.clear} />
      <Card title="Batches" subtitle="Many gift cards at once, for giveaways, staff or resellers." actions={button}>
        {loading && !data ? (
          <TableSkeleton rows={3} cols={5} />
        ) : batches.length === 0 ? (
          <Empty icon={Gift} title="No batches yet" text="Make up to 1,000 codes at once, or paste a list of people and we email each one a card." />
        ) : (
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead><tr><th>Batch</th><th>Cards</th><th>Total value</th><th>Emailed</th><th>Created</th><th /></tr></thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.id}>
                    <td><b>{b.name}</b></td>
                    <td>{b.cardCount}</td>
                    <td>{money(b.totalMinor, b.currencyCode)}</td>
                    <td>{b.emailedCount || "—"}</td>
                    <td>{fmtDate(b.createdAt, true)}</td>
                    <td className="pcRight"><button type="button" className="shopifyRowBtn" disabled={action.busy} onClick={() => action.run(() => downloadFile(`gift-card-batches/${b.id}/download`))}><Download size={13} /> Codes</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {creating && (
        <BatchModal
          currency={currency}
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            onCreated?.();
            action.run(async () => {}, "The gift cards are ready. Download the file to get the codes.");
          }}
        />
      )}
    </>
  );
}
