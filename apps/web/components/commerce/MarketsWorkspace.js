"use client";

import { useEffect, useMemo, useState } from "react";
import { Coins, Languages, Pencil, Plus, Trash2, Type } from "lucide-react";
import { COUNTRY_CODES, countryName, sortedCountries } from "../../lib/countries";
import { LANGUAGE_NAMES, RTL, STORE_PHRASES, builtIn, hasBuiltIn } from "../../lib/storeI18n";
import { api, Banners, Card, Empty, Field, Modal, money, PageHeader, PlanNote, SubTabs, TableSkeleton, useAction, useApiResource, usePlan, useStoreInfo } from "./commerceUi";

const CURRENCIES = "PKR INR AED SAR QAR USD GBP EUR CAD AUD NZD SGD MYR TRY ZAR EGP BDT LKR NPR CHF SEK NOK DKK PLN CZK RON HKD CNY THB PHP MXN BRL ILS NGN KES GHS MAD".split(" ");
const PRESETS = [
  { label: "Gulf", codes: ["AE", "SA", "QA", "KW", "BH", "OM"] },
  { label: "Euro countries", codes: ["AT", "BE", "HR", "CY", "EE", "FI", "FR", "DE", "GR", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PT", "SK", "SI", "ES"] },
  { label: "United Kingdom", codes: ["GB"] },
  { label: "United States", codes: ["US"] },
];

function MarketEditor({ market, taken, base, currencies, onClose, onSave }) {
  const [form, setForm] = useState({ id: "", name: "", currency: "USD", countries: [], rate: "", adjustPercent: 0, rounding: "none", ...market });
  const [q, setQ] = useState("");
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const countries = useMemo(() => sortedCountries().filter((c) => c.name.toLowerCase().includes(q.toLowerCase())), [q]);
  const add = (codes) => set({ countries: [...new Set([...form.countries, ...codes.filter((c) => !taken.has(c))])] });
  const example = 1000 * Number(form.rate || 0) * (1 + Number(form.adjustPercent || 0) / 100);
  return (
    <Modal
      title={market.id ? `Edit ${market.name}` : "New market"}
      width={640}
      onClose={onClose}
      footer={<button type="submit" form="pcMarketForm" className="shopifyBtnPrimary">Done</button>}
    >
      <form
        id="pcMarketForm"
        className="pcForm"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ ...form, id: form.id || `m${Date.now().toString(36)}`, rate: Number(form.rate), adjustPercent: Number(form.adjustPercent || 0) });
        }}
      >
        <div className="pcGrid2">
          <Field label="Name"><input className="shopifyInput" required maxLength={60} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Gulf" /></Field>
          <Field label="Currency">
            <select className="shopifySelect" value={form.currency} onChange={(e) => set({ currency: e.target.value, ...(e.target.value === base ? { rate: 1 } : {}) })}>
              {currencies.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label={`1 ${base} = how many ${form.currency}?`} hint="You set the rate, so prices never move on their own."><input className="shopifyInput" type="number" min="0.000001" step="any" required disabled={form.currency === base} value={form.rate} onChange={(e) => set({ rate: e.target.value })} /></Field>
          <Field label="Price change in this market (%)" hint="10 makes every price 10% higher, -5 makes it 5% lower."><input className="shopifyInput" type="number" min="-90" max="500" step="0.5" value={form.adjustPercent} onChange={(e) => set({ adjustPercent: e.target.value })} /></Field>
          <Field label="Round prices">
            <select className="shopifySelect" value={form.rounding} onChange={(e) => set({ rounding: e.target.value })}>
              <option value="none">Exact</option>
              <option value="99">End in .99</option>
              <option value="whole">Whole numbers</option>
              <option value="95">End in .95</option>
            </select>
          </Field>
          <Field label="Example"><span className="pcMuted">A product of {money(100_000, base)} becomes about {money(Math.round(example * 100), form.currency)} before rounding.</span></Field>
        </div>
        <div className="pcBox">
          <strong>Countries ({form.countries.length})</strong>
          <small className="pcHint">Orders delivered to these countries are charged in this market&apos;s prices. With no countries, shoppers can pick the currency themselves.</small>
          <div className="pcRowWrap">
            {PRESETS.map((p) => <button key={p.label} type="button" className="pcChip" onClick={() => add(p.codes)}>+ {p.label}</button>)}
            {form.countries.length > 0 && <button type="button" className="pcChip" onClick={() => set({ countries: [] })}>Clear</button>}
          </div>
          <div className="pcRowWrap">{form.countries.map((c) => <button key={c} type="button" className="pcChip isActive" title="Remove" onClick={() => set({ countries: form.countries.filter((x) => x !== c) })}>{countryName(c)} ×</button>)}</div>
          <input className="shopifyInput" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${COUNTRY_CODES.length} countries…`} />
          {q && (
            <div className="pcPickerList">
              {countries.slice(0, 30).map((c) => (
                <label key={c.code} className="pcPickerRow">
                  <input type="checkbox" disabled={taken.has(c.code)} checked={form.countries.includes(c.code)} onChange={(e) => set({ countries: e.target.checked ? [...form.countries, c.code] : form.countries.filter((x) => x !== c.code) })} />
                  <span>{c.name}{taken.has(c.code) ? " (in another market)" : ""}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}

function MarketsTab({ base, value, plan, onSave, busy }) {
  const [editing, setEditing] = useState(null);
  const save = (patch) => onSave({ markets: { ...value, ...patch } }, "Markets saved.");
  const used = new Set([base, ...value.items.map((m) => m.currency)]);
  return (
    <>
      <PlanNote plan={plan} feature="geoPricing">Prices by country, and automatic currency by location, are in the Scale plan. Growth shows up to 3 currencies that shoppers can pick.</PlanNote>
      <Card
        title="Currencies and prices by market"
        subtitle={`Your store's own currency is ${base}. Checkout charges in the currency the shopper sees.`}
        actions={<button type="button" className="shopifyBtnPrimary" onClick={() => setEditing({})}><Plus size={14} /> New market</button>}
      >
        {value.items.length === 0 ? (
          <Empty icon={Coins} title={`Everyone pays in ${base}`} text="Add a market to show another currency, or different prices in some countries." />
        ) : (
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead><tr><th>Market</th><th>Currency</th><th>Rate</th><th>Prices</th><th>Countries</th><th /></tr></thead>
              <tbody>
                {value.items.map((m) => (
                  <tr key={m.id}>
                    <td><button type="button" className="pcLinkBtn" onClick={() => setEditing(m)}><b>{m.name}</b></button></td>
                    <td>{m.currency}</td>
                    <td className="pcMuted">1 {base} = {m.rate} {m.currency}</td>
                    <td className="pcMuted">{m.adjustPercent ? `${m.adjustPercent > 0 ? "+" : ""}${m.adjustPercent}%` : "Same"}</td>
                    <td className="pcMuted">{m.countries.length ? m.countries.slice(0, 4).map((c) => countryName(c)).join(", ") + (m.countries.length > 4 ? ` +${m.countries.length - 4}` : "") : "Shopper picks"}</td>
                    <td className="pcRight"><button type="button" className="shopifyRowBtn danger" disabled={busy} aria-label={`Delete ${m.name}`} onClick={() => window.confirm(`Delete “${m.name}”?`) && save({ items: value.items.filter((x) => x.id !== m.id) })}><Trash2 size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <label className="pcSwitch"><input type="checkbox" disabled={busy} checked={value.autoDetect} onChange={(e) => save({ autoDetect: e.target.checked })} /> Show each visitor their country&apos;s market automatically</label>
        <p className="pcHint">Courier COD is collected in the order&apos;s currency, so check that your courier can do that in the countries you add.</p>
      </Card>
      {editing && (
        <MarketEditor
          market={editing}
          base={base}
          currencies={[...new Set([...used, ...CURRENCIES])]}
          taken={new Set(value.items.filter((m) => m.id !== editing.id).flatMap((m) => m.countries))}
          onClose={() => setEditing(null)}
          onSave={(m) => {
            setEditing(null);
            save({ items: value.items.some((x) => x.id === m.id) ? value.items.map((x) => (x.id === m.id ? m : x)) : [...value.items, m] });
          }}
        />
      )}
    </>
  );
}

function LanguagesTab({ value, plan, busy, onSave, onTranslate }) {
  const save = (patch) => onSave({ languages: { ...value, ...patch } }, "Languages saved.");
  const rest = Object.keys(LANGUAGE_NAMES).filter((l) => !value.enabled.includes(l));
  return (
    <>
      <PlanNote plan={plan} feature="rtl">Growth has 2 languages. Arabic, Urdu and other right-to-left languages are in the Scale plan.</PlanNote>
      <Card title="Store languages" subtitle="Shoppers switch between these at the top of your store.">
        <div className="adminTableWrap">
          <table className="adminTable">
            <thead><tr><th>Language</th><th>Direction</th><th>Buttons and labels</th><th /></tr></thead>
            <tbody>
              {value.enabled.map((l) => (
                <tr key={l}>
                  <td><b>{LANGUAGE_NAMES[l].english}</b> <span className="pcMuted">{LANGUAGE_NAMES[l].native}</span>{l === value.default && <span className="pcMuted"> · main language</span>}</td>
                  <td>{RTL.has(l) ? "Right to left" : "Left to right"}</td>
                  <td className="pcMuted">{l === "en" ? "Built in" : hasBuiltIn(l) ? "Translated for you, change any word" : "You translate them"}</td>
                  <td className="pcRight">
                    <button type="button" className="shopifyRowBtn" onClick={() => onTranslate(l)}><Pencil size={13} /> Translate</button>
                    {l !== value.default && <button type="button" className="shopifyRowBtn" disabled={busy} onClick={() => window.confirm(`Make ${LANGUAGE_NAMES[l].english} the main language? Your product texts should be written in it.`) && save({ default: l })}>Make main</button>}
                    {l !== value.default && <button type="button" className="shopifyRowBtn danger" disabled={busy} aria-label={`Remove ${LANGUAGE_NAMES[l].english}`} onClick={() => save({ enabled: value.enabled.filter((x) => x !== l) })}><Trash2 size={13} /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="pcToolbar">
          <select className="shopifySelect" aria-label="Add a language" value="" disabled={busy} onChange={(e) => e.target.value && save({ enabled: [...value.enabled, e.target.value] })}>
            <option value="">Add a language…</option>
            {rest.map((l) => <option key={l} value={l}>{LANGUAGE_NAMES[l].english} · {LANGUAGE_NAMES[l].native}</option>)}
          </select>
          <label className="pcSwitch"><input type="checkbox" disabled={busy} checked={value.autoDetect} onChange={(e) => save({ autoDetect: e.target.checked })} /> Start in the visitor&apos;s own language</label>
        </div>
        <p className="pcHint">Removing a language keeps its translations, so nothing is lost if you add it again.</p>
      </Card>
    </>
  );
}

const TYPES = [
  { id: "ui", label: "Buttons and labels" },
  { id: "product", label: "Products" },
  { id: "category", label: "Categories" },
  { id: "collection", label: "Collections" },
  { id: "page", label: "Pages" },
  { id: "post", label: "Blog posts" },
];
const FIELD_NAMES = { title: "Title", name: "Name", description: "Description", shortDescription: "Short description", bodyHtml: "Text (HTML)", excerpt: "Summary", seoTitle: "Search title", seoDescription: "Search description" };

function PhrasesEditor({ lang, data, onSaved }) {
  const [values, setValues] = useState(data.phrases || {});
  const [q, setQ] = useState("");
  const { busy, error, notice, run, clear } = useAction(onSaved);
  const [themeTexts, setThemeTexts] = useState([]);
  useEffect(() => {
    if (!data.themeId) return;
    fetch("/theme-runtime/theme-slots.json")
      .then((r) => (r.ok ? r.json() : {}))
      .then((slots) => setThemeTexts((slots[data.themeId]?.texts || []).map((s) => s.default).filter((s) => /\p{L}{2}/u.test(s))))
      .catch(() => {});
  }, [data.themeId]);
  const all = [...new Set([...(data.storePhrases || []), ...themeTexts, ...STORE_PHRASES])];
  const shown = all.filter((p) => !q || p.toLowerCase().includes(q.toLowerCase()) || (values[p] || builtIn(lang, p) || "").includes(q));
  return (
    <>
      <Banners error={error} notice={notice} onClear={clear} />
      <div className="pcToolbar">
        <input className="shopifyInput" placeholder="Search a word" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="shopifyBtnPrimary" disabled={busy} onClick={() => run(() => api("translations", { method: "PUT", body: { lang, type: "ui", fields: values } }), "Saved.")}>{busy ? "Saving…" : "Save labels"}</button>
        <span className="pcSmall">Keep words in {"{braces}"} as they are.</span>
      </div>
      <div className="pcTranslate">
        {shown.map((p) => [
          <div key={`${p}-s`}>{p}</div>,
          <input key={`${p}-t`} className="shopifyInput" dir={RTL.has(lang) ? "rtl" : "ltr"} aria-label={`Translation of ${p}`} placeholder={builtIn(lang, p) || p} value={values[p] || ""} onChange={(e) => setValues({ ...values, [p]: e.target.value })} />,
        ])}
      </div>
    </>
  );
}

function ItemEditor({ item, fields, lang, type, onClose, onSaved }) {
  const [values, setValues] = useState(item.translated || {});
  const { busy, error, run } = useAction();
  const used = fields.filter((f) => item.source[f]);
  return (
    <Modal
      title={item.source.title || item.source.name}
      width={860}
      onClose={onClose}
      footer={<button type="button" className="shopifyBtnPrimary" disabled={busy} onClick={() => run(async () => { await api("translations", { method: "PUT", body: { lang, type, id: item.id, fields: values } }); onSaved(); })}>{busy ? "Saving…" : "Save translation"}</button>}
    >
      <Banners error={error} />
      {used.map((f) => (
        <Field key={f} label={FIELD_NAMES[f] || f}>
          <div className="pcTranslate">
            <div>{item.source[f]}</div>
            {item.source[f].length > 80 || f === "bodyHtml" ? (
              <textarea className="shopifyInput" rows={6} dir={RTL.has(lang) ? "rtl" : "ltr"} value={values[f] || ""} onChange={(e) => setValues({ ...values, [f]: e.target.value })} />
            ) : (
              <input className="shopifyInput" dir={RTL.has(lang) ? "rtl" : "ltr"} value={values[f] || ""} onChange={(e) => setValues({ ...values, [f]: e.target.value })} />
            )}
          </div>
        </Field>
      ))}
    </Modal>
  );
}

function TranslateTab({ languages, lang, setLang }) {
  const [type, setType] = useState("ui");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const isMain = lang === languages.default;
  const effective = isMain ? "ui" : type;
  const { data, loading, error, reload } = useApiResource(`translations?lang=${lang}&type=${effective}&q=${encodeURIComponent(query)}&page=${page}`);
  const fields = data?.fields || [];
  return (
    <Card title="Translations" subtitle="What you leave empty shows in the main language.">
      <div className="pcToolbar">
        <select className="shopifySelect" aria-label="Language" value={lang} onChange={(e) => { setLang(e.target.value); setPage(1); }}>
          {languages.enabled.map((l) => <option key={l} value={l}>{LANGUAGE_NAMES[l].english}</option>)}
        </select>
        <div className="pcRowWrap">
          {TYPES.filter((t) => !isMain || t.id === "ui").map((t) => (
            <button key={t.id} type="button" className={`pcChip ${effective === t.id ? "isActive" : ""}`} aria-pressed={effective === t.id} onClick={() => { setType(t.id); setPage(1); setQ(""); setQuery(""); }}>
              {t.label}{t.id !== "ui" && data?.done?.[t.id] ? ` (${data.done[t.id]} done)` : ""}
            </button>
          ))}
        </div>
      </div>
      <Banners error={error} />
      {loading && !data ? (
        <TableSkeleton rows={6} cols={2} />
      ) : effective === "ui" ? (
        data && <PhrasesEditor key={lang} lang={lang} data={data} onSaved={reload} />
      ) : (
        <>
          <form className="pcToolbar" onSubmit={(e) => { e.preventDefault(); setQuery(q); setPage(1); }}>
            <input className="shopifyInput" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} />
            <button type="submit" className="shopifyRowBtn">Search</button>
          </form>
          {(data?.items || []).length === 0 ? (
            <Empty icon={Type} title="Nothing here" text="There is nothing of this kind to translate yet." />
          ) : (
            <div className="adminTableWrap">
              <table className="adminTable">
                <thead><tr><th>Original</th><th>Translation</th><th>Texts done</th><th /></tr></thead>
                <tbody>
                  {data.items.map((it) => {
                    const used = fields.filter((f) => it.source[f]);
                    const name = fields[0];
                    return (
                      <tr key={it.id} className="pcClickRow" onClick={() => setEditing(it)}>
                        <td><b>{it.source[name]}</b></td>
                        <td dir={RTL.has(lang) ? "rtl" : "ltr"}>{it.translated[name] || <span className="pcMuted">—</span>}</td>
                        <td>{used.filter((f) => it.translated[f]).length} / {used.length}</td>
                        <td className="pcRight"><button type="button" className="shopifyRowBtn">Translate</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="pcToolbar">
            <button type="button" className="shopifyRowBtn" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="pcSmall">Page {page}</span>
            <button type="button" className="shopifyRowBtn" disabled={!data?.hasMore} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </>
      )}
      {editing && <ItemEditor item={editing} fields={fields} lang={lang} type={effective} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </Card>
  );
}

export default function MarketsWorkspace() {
  const info = useStoreInfo();
  const plan = usePlan();
  const { data, loading, error, reload } = useApiResource("settings");
  const [tab, setTab] = useState("markets");
  const [lang, setLang] = useState("");
  const action = useAction(reload);
  const settings = data?.settings || {};
  const base = info?.currencyCode || "";
  const markets = { autoDetect: false, items: [], ...(settings.markets || {}) };
  const saved = settings.languages || {};
  const main = saved.default || "en";
  const languages = { default: main, autoDetect: Boolean(saved.autoDetect), enabled: [...new Set([main, ...(saved.enabled || [])])] };
  const firstOther = languages.enabled.find((l) => l !== main) || main;
  useEffect(() => {
    if (lang && !languages.enabled.includes(lang)) setLang("");
  });
  const save = (patch, notice) => action.run(() => api("settings", { method: "PATCH", body: { settings: patch } }), notice);

  return (
    <div className="wsScreenStack">
      <PageHeader title="Markets & Languages" subtitle="Sell in other currencies, set prices by country and show your store in more languages." />
      <Banners error={error || action.error} notice={action.notice} onClear={action.clear} />
      <SubTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "markets", label: "Currencies & markets", icon: Coins },
          { id: "languages", label: "Languages", icon: Languages },
          { id: "translate", label: "Translations", icon: Type },
        ]}
      />
      {(loading && !data) || !base ? (
        <Card><TableSkeleton rows={4} cols={4} /></Card>
      ) : tab === "markets" ? (
        <MarketsTab base={base} value={markets} plan={plan} busy={action.busy} onSave={save} />
      ) : tab === "languages" ? (
        <LanguagesTab value={languages} plan={plan} busy={action.busy} onSave={save} onTranslate={(l) => { setLang(l); setTab("translate"); }} />
      ) : (
        <TranslateTab languages={languages} lang={lang || firstOther} setLang={setLang} />
      )}
    </div>
  );
}
