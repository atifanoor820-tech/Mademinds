"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Check, Copy, RefreshCw, Rss } from "lucide-react";
import { api, Banners, Card, Field, PageHeader, PanelSkeleton, Stat, copyText, useApiResource } from "./commerceUi";

const CHANNELS = [
  {
    id: "google",
    name: "Google Merchant Center",
    idField: "merchantId",
    idLabel: "Merchant Center ID",
    file: "XML feed",
    steps: "Merchant Center → Products → Feeds → Add feed → Scheduled fetch → paste the feed URL (daily).",
  },
  {
    id: "meta",
    name: "Meta (Facebook & Instagram) Catalog",
    idField: "catalogId",
    idLabel: "Catalog ID",
    file: "CSV feed",
    steps: "Commerce Manager → Catalog → Data sources → Data feed → Scheduled feed → paste the feed URL.",
  },
  {
    id: "tiktok",
    name: "TikTok Shop / Catalog",
    idField: "catalogId",
    idLabel: "Catalog ID",
    file: "CSV feed",
    steps: "TikTok Ads Manager → Assets → Catalogs → Add products → Data feed schedule → paste the feed URL.",
  },
];

function CopyField({ value }) {
  const [done, setDone] = useState(false);
  return (
    <div className="pcCodeRow">
      <code style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{value}</code>
      <button
        type="button"
        className="shopifyRowBtn"
        onClick={() => {
          copyText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }}
      >
        {done ? <Check size={13} /> : <Copy size={13} />} {done ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export default function SalesChannelsWorkspace() {
  const { data, loading, error, reload } = useApiResource("sales-channels");
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    if (data?.settings) setF(data.settings);
  }, [data]);

  async function save(next = f, msg = "Sales channel settings saved.") {
    setBusy(true);
    setErr("");
    try {
      const { feedToken, ...body } = next;
      void feedToken;
      await api("sales-channels", { method: "PATCH", body });
      setNotice(msg);
      reload();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function rotate() {
    if (!window.confirm("Create new feed links? The old links stop working, so you must update them in Google, Meta and TikTok.")) return;
    try {
      await api("sales-channels/rotate-token", { method: "POST" });
      setNotice("New feed links created — update them in each channel.");
      reload();
    } catch (e) {
      setErr(e.message);
    }
  }

  if (loading && !data) return <div className="wsScreenStack"><PageHeader title="Sales channels" /><Card><PanelSkeleton blocks={4} /></Card></div>;
  if (!data || !f) return <div className="wsScreenStack"><PageHeader title="Sales channels" /><Banners error={error || "Could not load sales channels."} /></div>;

  const toggle = (id) => {
    const next = { ...f, [id]: { ...f[id], enabled: !f[id].enabled } };
    setF(next);
    save(next, `${CHANNELS.find((c) => c.id === id).name} ${next[id].enabled ? "enabled" : "disabled"}.`);
  };

  return (
    <div className="wsScreenStack">
      <PageHeader title="Sales channels" subtitle="Sell on Google Shopping, Facebook & Instagram Shops and TikTok with automatically updated product feeds.">
        <button type="button" className="shopifyRowBtn" onClick={rotate}><RefreshCw size={13} /> New feed links</button>
      </PageHeader>
      <Banners error={error || err} notice={notice} onClear={() => setErr("")} />
      <div className="pcStats">
        <Stat label="Products in feed" value={data.stats.items} />
        <Stat label="In stock" value={data.stats.inStock} />
        <Stat label="Ready to sync" value={data.stats.approved} />
        <Stat label="Need attention" value={data.stats.withIssues} hint={data.stats.withIssues ? "See the list below" : "All good"} />
      </div>

      {CHANNELS.map((c) => {
        const on = Boolean(f[c.id]?.enabled);
        return (
          <Card
            key={c.id}
            title={c.name}
            subtitle={on ? `Connected · ${c.file}` : "Not connected"}
            actions={
              <label className="pcSwitch">
                <input type="checkbox" checked={on} disabled={busy} onChange={() => toggle(c.id)} />
                <span>{on ? "On" : "Off"}</span>
              </label>
            }
          >
            {on && (
              <div className="pcForm">
                <Field label="Feed URL" hint={c.steps}>
                  <CopyField value={data.feedUrls[c.id]} />
                </Field>
                <div className="pcGrid2">
                  <Field label={`${c.idLabel} (optional, for your reference)`}>
                    <input className="shopifyInput" value={f[c.id][c.idField] || ""} onChange={(e) => setF({ ...f, [c.id]: { ...f[c.id], [c.idField]: e.target.value } })} />
                  </Field>
                </div>
              </div>
            )}
          </Card>
        );
      })}

      <Card title="Feed settings" subtitle="Applies to every channel.">
        <form
          className="pcForm"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="pcGrid2">
            <Field label="Default brand" hint="Used when a product has no brand"><input className="shopifyInput" value={f.defaultBrand} onChange={(e) => setF({ ...f, defaultBrand: e.target.value })} /></Field>
            <Field label="Condition">
              <select className="shopifySelect" value={f.defaultCondition} onChange={(e) => setF({ ...f, defaultCondition: e.target.value })}>
                <option value="new">New</option>
                <option value="refurbished">Refurbished</option>
                <option value="used">Used</option>
              </select>
            </Field>
            <Field label="Google product category" hint="e.g. Apparel & Accessories > Clothing" span={2}><input className="shopifyInput" value={f.googleProductCategory} onChange={(e) => setF({ ...f, googleProductCategory: e.target.value })} /></Field>
          </div>
          <label className="pcCheck"><input type="checkbox" checked={f.includeOutOfStock} onChange={(e) => setF({ ...f, includeOutOfStock: e.target.checked })} /> Include out-of-stock products (marked “out of stock”)</label>
          <div><button type="submit" className="shopifyBtnPrimary" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button></div>
        </form>
      </Card>

      <Card title={`Products that need attention (${data.issues.length})`} subtitle="Channels reject products with missing images, prices or descriptions.">
        {data.issues.length === 0 ? (
          <p className="pcPad"><Rss size={14} /> Every product is ready to sync.</p>
        ) : (
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead><tr><th>Product</th><th>Problems</th></tr></thead>
              <tbody>
                {data.issues.map((i) => (
                  <tr key={i.id}>
                    <td>{i.title}</td>
                    <td className="pcMuted"><AlertTriangle size={12} /> {i.issues.join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
