"use client";

import "../../app/email-campaigns.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Copy, ImagePlus, Mail, Plus, RefreshCw, Send, Trash2 } from "lucide-react";
import { resolveRealAssetUrl } from "../../lib/brandHelpers";
import { uploadBrandImage } from "../../lib/brandUpload";
import { AUDIENCE_LABEL, AUDIENCES, BLOCK_LABEL, BLOCKS, CAMPAIGN_TEMPLATES } from "../../lib/campaignTemplates";
import { api, Badge, Banners, Card, Empty, Field, fmtDate, isoToLocalInput, localInputToIso, Modal, money, PageHeader, ProductPicker, Stat, TableSkeleton, useAction, useApiResource, useCatalogProducts } from "./commerceUi";

const pct = (part, whole) => (whole ? `${Math.round((part / whole) * 1000) / 10}%` : "—");
const n = (v) => Number(v || 0).toLocaleString();
const people = (v) => `${n(v)} ${Number(v) === 1 ? "person" : "people"}`;
const STATUS = { draft: ["draft", "Draft"], scheduled: ["scheduled", "Planned"], sending: ["pending", "Sending"], sent: ["completed", "Sent"], cancelled: ["cancelled", "Stopped"] };

function PictureField({ url, onChange }) {
  const file = useRef(null);
  const { busy, error, run } = useAction();
  const src = resolveRealAssetUrl(url);
  return (
    <div className="ecPicture">
      {src ? <img src={src} alt="" /> : <span aria-hidden="true"><ImagePlus size={18} /></span>}
      <button type="button" className="shopifyRowBtn" disabled={busy} onClick={() => file.current?.click()}>{busy ? "Uploading…" : src ? "Change picture" : "Upload picture"}</button>
      <input
        ref={file}
        type="file"
        hidden
        accept="image/png,image/jpeg"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = "";
          if (picked) run(() => uploadBrandImage(picked)).then((next) => next && onChange(next));
        }}
      />
      {error && <small className="ecError" role="alert">{error}</small>}
    </div>
  );
}

function AlignField({ value, onChange }) {
  return (
    <Field label="Position">
      <select className="shopifySelect" value={value || "left"} onChange={(e) => onChange(e.target.value)}>
        <option value="left">At the side</option>
        <option value="center">Centred</option>
      </select>
    </Field>
  );
}

function BlockFields({ block, set, catalog }) {
  const input = (key, label, props = {}) => (
    <Field label={label} hint={props.hint}>
      <input className="shopifyInput" dir="auto" maxLength={props.max || 200} placeholder={props.placeholder} value={block[key] || ""} onChange={(e) => set({ [key]: e.target.value })} />
    </Field>
  );
  const link = (label) => input("href", label, { max: 500, placeholder: "products, collections/sale or https://…" });
  switch (block.type) {
    case "heading":
      return <>{input("text", "Heading")}<AlignField value={block.align} onChange={(align) => set({ align })} /></>;
    case "text":
      return (
        <>
          <Field label="Text" hint="{{customer_name}} becomes the reader's first name.">
            <textarea className="shopifyInput" dir="auto" rows={5} maxLength={5000} value={block.text} onChange={(e) => set({ text: e.target.value })} />
          </Field>
          <AlignField value={block.align} onChange={(align) => set({ align })} />
        </>
      );
    case "image":
      return <><PictureField url={block.url} onChange={(url) => set({ url })} />{input("alt", "What the picture shows", { hint: "Read out loud, and shown when pictures are off." })}{link("Opens when clicked (optional)")}</>;
    case "button":
      return <>{input("label", "Button text", { max: 80 })}{link("Link")}</>;
    case "products":
      return catalog.loading ? <p className="pcMuted">Loading products…</p> : <ProductPicker products={catalog.products} selected={block.productIds} max={12} onChange={(productIds) => set({ productIds })} />;
    case "coupon":
      return <>{input("code", "Discount code", { max: 60, hint: "Create the code under Discounts first. It is not checked here." })}{input("text", "Text above the code")}</>;
    default:
      return null;
  }
}

/** The email as readers get it, a moment after the last change. */
function Preview({ subject, preheader, blocks }) {
  const [mail, setMail] = useState({ html: "", subject: "", error: "" });
  const key = JSON.stringify({ subject, preheader, blocks });
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      api("email-campaigns/preview", { method: "POST", body: JSON.parse(key) })
        .then((d) => alive && setMail({ html: d.html.replace("<head>", '<head><base target="_blank">'), subject: d.subject, error: "" }))
        .catch((e) => alive && setMail((m) => ({ ...m, error: e.message })));
    }, 500);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [key]);
  return (
    <aside className="ecPreview" aria-label="Preview">
      <p><b>{mail.subject || "No subject yet"}</b>{preheader && <span>{preheader}</span>}</p>
      {mail.error && <small className="ecError" role="alert">{mail.error}</small>}
      {/* No scripts and no way out of the frame. */}
      <iframe title="Email preview" sandbox="" srcDoc={mail.html} />
    </aside>
  );
}

function SendDialog({ campaign, onClose, onSent }) {
  const [when, setWhen] = useState("now");
  const [at, setAt] = useState(isoToLocalInput(new Date(Date.now() + 3_600_000).toISOString()));
  const { data, error } = useAudience(campaign);
  const { busy, error: failed, run } = useAction(onSent);
  const short = data && data.count > data.emails.left;
  return (
    <Modal
      title="Send campaign"
      width={460}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="shopifyRowBtn" onClick={onClose}>Back</button>
          <button
            type="button"
            className="shopifyBtnPrimary"
            disabled={busy || !data?.count || short || (when === "later" && !at)}
            onClick={() => run(() => api(`email-campaigns/${campaign.id}/send`, { method: "POST", body: when === "later" ? { scheduledAt: localInputToIso(at) } : {} }))}
          >
            <Send size={14} /> {busy ? "One moment…" : when === "later" ? "Plan it" : `Send to ${people(data?.count)}`}
          </button>
        </>
      }
    >
      <Banners error={failed || error} />
      <p>
        <b>{campaign.subject}</b>
        <br />
        <span className="pcMuted">{AUDIENCE_LABEL[campaign.audience]}: {data ? people(data.count) : "counting…"}</span>
      </p>
      {data && !data.count && <p className="pcMuted">Nobody is in this audience yet.</p>}
      {short && <p className="pcPlanNote">Your {data.emails.planName} plan has {n(data.emails.left)} emails left this month.</p>}
      <fieldset className="ecWhen">
        <legend>When</legend>
        <label><input type="radio" name="when" checked={when === "now"} onChange={() => setWhen("now")} /> Now</label>
        <label><input type="radio" name="when" checked={when === "later"} onChange={() => setWhen("later")} /> Later</label>
        {when === "later" && <input type="datetime-local" className="shopifyInput" aria-label="Date and time" value={at} onChange={(e) => setAt(e.target.value)} />}
      </fieldset>
    </Modal>
  );
}

/** How many people get it right now. */
function useAudience({ audience, onlySubscribers }) {
  const [state, setState] = useState({ data: null, error: "" });
  useEffect(() => {
    let alive = true;
    setState({ data: null, error: "" });
    api("email-campaigns/audience", { method: "POST", body: { audience, onlySubscribers } })
      .then((data) => alive && setState({ data, error: "" }))
      .catch((e) => alive && setState({ data: null, error: e.message }));
    return () => {
      alive = false;
    };
  }, [audience, onlySubscribers]);
  return state;
}

function Editor({ initial, onClose }) {
  const [saved, setSaved] = useState(initial);
  const [f, setF] = useState(initial);
  const [sending, setSending] = useState(false);
  const catalog = useCatalogProducts();
  const audience = useAudience(f);
  const { busy, error, notice, run } = useAction();
  const closeSend = useCallback(() => setSending(false), []);
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const setBlocks = (change) => setF((x) => ({ ...x, blocks: change(x.blocks) }));
  const fields = ({ name, subject, preheader, blocks, audience: group, onlySubscribers }) => ({ name, subject, preheader, blocks, audience: group, onlySubscribers });
  const changed = !saved.id || JSON.stringify(fields(f)) !== JSON.stringify(fields(saved));

  async function save() {
    if (!changed) return f;
    const { campaign } = await api(f.id ? `email-campaigns/${f.id}` : "email-campaigns", { method: f.id ? "PATCH" : "POST", body: fields(f) });
    setSaved(campaign);
    setF((x) => ({ ...x, id: campaign.id }));
    return campaign;
  }
  const move = (i, by) =>
    setBlocks((list) => {
      const next = [...list];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });
  const leave = () => (!changed || window.confirm("Leave without saving your changes?")) && onClose();

  return (
    <div className="wsScreenStack">
      <PageHeader title={f.name || "New campaign"} subtitle="Readers can always unsubscribe. The link is added at the bottom.">
        <button type="button" className="shopifyRowBtn" onClick={leave}><ArrowLeft size={14} /> Campaigns</button>
        <button type="button" className="shopifyRowBtn" disabled={busy || !changed} onClick={() => run(save, "Saved.")}>{changed ? "Save draft" : "Saved"}</button>
        <button type="button" className="shopifyRowBtn" disabled={busy} onClick={() => run(async () => { const c = await save(); return api(`email-campaigns/${c.id}/test`, { method: "POST", body: {} }); }, (r) => `A test is on its way to ${r.to}.`)}><Mail size={14} /> Send me a test</button>
        <button type="button" className="shopifyBtnPrimary" disabled={busy} onClick={() => run(save).then((c) => c && setSending(true))}><Send size={14} /> Send…</button>
      </PageHeader>
      <Banners error={error} notice={notice} />
      <div className="ecEditor">
        <div className="wsScreenStack">
          <Card title="Email">
            <Field label="Campaign name" hint="Only you see this."><input className="shopifyInput" maxLength={120} value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label="Subject"><input className="shopifyInput" dir="auto" maxLength={200} value={f.subject} onChange={(e) => set({ subject: e.target.value })} /></Field>
            <Field label="Text after the subject" hint="Mail apps show it in the list, next to the subject."><input className="shopifyInput" dir="auto" maxLength={200} value={f.preheader} onChange={(e) => set({ preheader: e.target.value })} /></Field>
          </Card>
          <Card title="Who gets it">
            <Field label="Audience" hint={AUDIENCES.find((a) => a.id === f.audience)?.hint}>
              <select className="shopifySelect" value={f.audience} onChange={(e) => set({ audience: e.target.value })}>
                {AUDIENCES.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
              </select>
            </Field>
            {f.audience !== "subscribers" && (
              <label className="ecCheck">
                <input type="checkbox" checked={f.onlySubscribers} onChange={(e) => set({ onlySubscribers: e.target.checked })} />
                <span>Only people who agreed to offers by email<small>Many countries require this. Without it more readers mark emails as spam.</small></span>
              </label>
            )}
            <p className="ecCount" role="status">{audience.error || (audience.data ? `${people(audience.data.count)} right now` : "Counting…")}</p>
          </Card>
          {f.blocks.map((b, i) => (
            <Card
              key={i}
              title={BLOCK_LABEL[b.type]}
              actions={
                <>
                  <button type="button" className="shopifyRowBtn" disabled={i === 0} aria-label={`Move ${BLOCK_LABEL[b.type]} up`} onClick={() => move(i, -1)}><ArrowUp size={13} /></button>
                  <button type="button" className="shopifyRowBtn" disabled={i === f.blocks.length - 1} aria-label={`Move ${BLOCK_LABEL[b.type]} down`} onClick={() => move(i, 1)}><ArrowDown size={13} /></button>
                  <button type="button" className="shopifyRowBtn danger" aria-label={`Delete ${BLOCK_LABEL[b.type]}`} onClick={() => setBlocks((list) => list.filter((_, k) => k !== i))}><Trash2 size={13} /></button>
                </>
              }
            >
              <BlockFields block={b} catalog={catalog} set={(patch) => setBlocks((list) => list.map((x, k) => (k === i ? { ...x, ...patch } : x)))} />
            </Card>
          ))}
          <div className="pcToolbar" role="group" aria-label="Add to the email">
            {BLOCKS.map((b) => <button key={b.type} type="button" className="shopifyRowBtn" disabled={f.blocks.length >= 40} onClick={() => setBlocks((list) => [...list, b.make()])}><Plus size={13} /> {b.label}</button>)}
          </div>
        </div>
        <Preview subject={f.subject} preheader={f.preheader} blocks={f.blocks} />
      </div>
      {sending && <SendDialog campaign={{ ...f, ...saved }} onClose={closeSend} onSent={() => onClose()} />}
    </div>
  );
}

function CampaignRow({ c, cur, busy, onOpen, onAct }) {
  const [tone, label] = STATUS[c.status] || STATUS.draft;
  const s = c.stats;
  const ran = s.total > 0;
  return (
    <tr>
      <td>
        {c.status === "draft" ? <button type="button" className="pcLinkBtn" onClick={onOpen}><b>{c.name}</b></button> : <b>{c.name}</b>}
        <br /><small className="pcMuted">{c.subject || "No subject yet"}</small>
        {c.note && <><br /><small className="ecError">{c.note}</small></>}
        {s.failed > 0 && <><br /><small className="ecError">{n(s.failed)} not delivered: {s.problem || "the mail server refused them"}</small></>}
      </td>
      <td><Badge status={tone}>{c.status === "scheduled" && new Date(c.scheduledAt) <= new Date() ? "Starting" : label}</Badge><br /><small className="pcMuted">{c.status === "draft" ? AUDIENCE_LABEL[c.audience] : fmtDate(c.status === "scheduled" ? c.scheduledAt : c.startedAt || c.scheduledAt, true)}</small></td>
      <td>{ran ? <>{n(s.sent)}{s.waiting > 0 && <small className="pcMuted"> of {n(s.total)}</small>}</> : "—"}</td>
      <td>{ran ? <>{pct(s.opened, s.sent)}<br /><small className="pcMuted">{n(s.opened)}</small></> : "—"}</td>
      <td>{ran ? <>{pct(s.clicked, s.sent)}<br /><small className="pcMuted">{n(s.clicked)}</small></> : "—"}</td>
      <td>{ran ? <>{money(s.revenueMinor, cur)}<br /><small className="pcMuted">{n(s.orders)} order{s.orders === 1 ? "" : "s"}</small></> : "—"}</td>
      <td>{ran ? n(s.unsubscribed) : "—"}</td>
      <td className="pcRight">
        {(c.status === "scheduled" || c.status === "sending") && <button type="button" className="shopifyRowBtn" disabled={busy} onClick={() => onAct("cancel")}>Stop</button>}
        <button type="button" className="shopifyRowBtn" disabled={busy} aria-label={`Copy ${c.name}`} title="Make a copy" onClick={() => onAct("duplicate")}><Copy size={13} /></button>
        {c.status === "draft" && <button type="button" className="shopifyRowBtn danger" disabled={busy} aria-label={`Delete ${c.name}`} onClick={() => onAct("delete")}><Trash2 size={13} /></button>}
      </td>
    </tr>
  );
}

export default function EmailCampaignsWorkspace() {
  const { data, loading, error, reload } = useApiResource("email-campaigns");
  const [editing, setEditing] = useState(null);
  const [choosing, setChoosing] = useState(false);
  const { busy, error: failed, notice, run } = useAction(reload);
  const closeChoice = useCallback(() => setChoosing(false), []);
  const campaigns = data?.campaigns || [];
  const active = campaigns.some((c) => c.status === "sending" || (c.status === "scheduled" && new Date(c.scheduledAt) <= new Date(Date.now() + 60_000)));
  useEffect(() => {
    if (!active || editing) return undefined;
    const timer = setInterval(reload, 15_000);
    return () => clearInterval(timer);
  }, [active, editing, reload]);

  if (editing) return <Editor initial={editing} onClose={() => { setEditing(null); reload(); }} />;

  function start(t) {
    setChoosing(false);
    setEditing({ name: t.id === "blank" ? "New campaign" : t.name, subject: t.subject, preheader: t.preheader, blocks: t.blocks(), audience: t.audience, onlySubscribers: true });
  }
  function act(c, what) {
    if (what === "delete" && !window.confirm(`Delete "${c.name}"?`)) return;
    if (what === "cancel" && c.status === "sending" && !window.confirm("Stop sending? People who already got the email keep it.")) return;
    const notices = { delete: "Deleted.", duplicate: "Copied. The copy is a draft.", cancel: c.status === "sending" ? "Stopped." : "Not planned any more. It is a draft again." };
    run(() => api(`email-campaigns/${c.id}${what === "delete" ? "" : `/${what}`}`, what === "delete" ? { method: "DELETE" } : { method: "POST", body: {} }), notices[what]);
  }
  const newButton = <button type="button" className="shopifyBtnPrimary" onClick={() => setChoosing(true)}><Plus size={14} /> New campaign</button>;
  const emails = data?.emails;
  return (
    <div className="wsScreenStack">
      <PageHeader title="Email campaigns" subtitle="Send news and offers to your subscribers and customers.">
        <button type="button" className="shopifyRowBtn" onClick={reload}><RefreshCw size={14} /> Refresh</button>
        {newButton}
      </PageHeader>
      <Banners error={error || failed} notice={notice} />
      {data && (
        <div className="pcStats">
          <Stat label="Subscribers" value={n(data.subscribers)} hint="People who agreed to get your emails" />
          <Stat label="Sent this month" value={n(emails.used)} hint={emails.limit < 1e9 ? `of ${n(emails.limit)} on ${emails.planName}` : "No limit on your plan"} />
          <Stat label="Sales from emails" value={money(campaigns.reduce((sum, c) => sum + c.stats.revenueMinor, 0), data.currencyCode)} hint="Orders within 5 days of a click" />
        </div>
      )}
      <Card>
        {loading && !data ? (
          <TableSkeleton rows={4} cols={6} />
        ) : !campaigns.length ? (
          <Empty icon={Mail} title="No campaigns yet" text="Pick a starting point, add your products and send it to your subscribers." action={newButton} />
        ) : (
          <>
            <div className="adminTableWrap">
              <table className="adminTable">
                <thead><tr><th>Campaign</th><th>Status</th><th>Sent</th><th>Opened</th><th>Clicked</th><th>Sales</th><th>Unsubscribed</th><th><span className="ecHidden">Actions</span></th></tr></thead>
                <tbody>{campaigns.map((c) => <CampaignRow key={c.id} c={c} cur={data.currencyCode} busy={busy} onOpen={() => setEditing(c)} onAct={(what) => act(c, what)} />)}</tbody>
              </table>
            </div>
            <p className="pcHint">Opens are an estimate: some mail apps load pictures by themselves, others never do. Clicks and sales are exact.</p>
          </>
        )}
      </Card>
      {choosing && (
        <Modal title="Choose a starting point" width={560} onClose={closeChoice}>
          <div className="ecChoices">
            {CAMPAIGN_TEMPLATES.map((t) => <button key={t.id} type="button" onClick={() => start(t)}><b>{t.name}</b><span>{t.desc}</span></button>)}
          </div>
        </Modal>
      )}
    </div>
  );
}
