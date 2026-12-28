"use client";

import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { FONTS } from "../../lib/storeDesign";
import { formatTenantMoney } from "../../lib/formatCurrency";
import { getRealProductImages, isSampleProduct } from "../../lib/brandHelpers";
import { THEMES } from "../landing/themesData";
import { api, Modal, useApiResource } from "./commerceUi";
import { SelectField, TextField, Toggle } from "./StoreEditorFields";

const LANGUAGES = [
  { id: "english", label: "English" },
  { id: "roman_urdu", label: "Roman Urdu" },
  { id: "urdu", label: "اردو" },
];

/** Only facts the store itself guarantees; the AI may not claim anything else. */
function storeFacts(store) {
  const money = (n) => formatTenantMoney(Number(n), store.currencyCode);
  const facts = [];
  if (Number(store.shipping?.freeShippingThreshold) > 0) facts.push(`Free delivery on orders over ${money(store.shipping.freeShippingThreshold)}`);
  if (Number(store.shipping?.standardShipping) > 0) facts.push(`Standard delivery costs ${money(store.shipping.standardShipping)}`);
  if (store.payment?.cod?.enabled) facts.push("Cash on delivery is available");
  if (store.payment?.bankTransfer?.enabled) facts.push("Bank transfer is accepted");
  if (store.supportPhone) facts.push(`Support phone / WhatsApp: ${store.supportPhone}`);
  if (store.supportEmail) facts.push(`Support email: ${store.supportEmail}`);
  return facts;
}

export default function StoreAiDialog({ bootstrap, slots, currentTheme, onResult, onClose }) {
  const { data: status, loading, error: statusError } = useApiResource("store-ai/status");
  const [brief, setBrief] = useState("");
  const [language, setLanguage] = useState("english");
  const [keepTheme, setKeepTheme] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const off = status && !status.configured;

  async function build() {
    setBusy(true);
    setError("");
    try {
      const store = bootstrap.store;
      const products = (bootstrap.products || []).filter((p) => !isSampleProduct(p)).slice(0, 20);
      const data = await api("store-ai/design", {
        method: "POST",
        body: {
          brief,
          language,
          ...(keepTheme && currentTheme ? { keepThemeId: currentTheme } : {}),
          themes: THEMES.map((t) => ({
            id: t.id,
            name: t.name,
            about: t.blurb,
            palette: t.palette,
            texts: slots[t.id].texts.map(({ key, label, default: d }) => ({ key, label, default: d })),
            parts: slots[t.id].blocks,
            showsSections: slots[t.id].sections,
          })),
          fonts: FONTS.map(({ id, label }) => ({ id, label })),
          store: { name: store.branding?.brandName || store.name, facts: storeFacts(store) },
          products: products.map((p) => ({
            title: String(p.title || p.name || "").slice(0, 200),
            category: String(p.category || "").slice(0, 120),
            price: formatTenantMoney(Number(p.price || 0), store.currencyCode),
            image: getRealProductImages(p).find((u) => u.length < 2000) || "",
          })),
        },
      });
      onResult(data.values);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Modal title="Build my store with AI" onClose={() => !busy && onClose()} width={560}>
      <div className="seDialog">
        <p className="seHint">Describe your business. The AI picks a theme, colours and fonts and writes your home page. You check it in the editor before customers see anything.</p>
        {off && <div className="seWarn">The AI builder is not switched on yet. The platform owner has to add an ANTHROPIC_API_KEY to the API service.</div>}
        <TextField
          label="Your business"
          long
          autoFocus
          maxLength={1500}
          value={brief}
          onChange={setBrief}
          placeholder="Ladies clothing brand in Lahore. Cotton outfits for daily and office wear, Rs. 3,000 to 6,000. Soft, elegant look."
        />
        <SelectField label="Store language" value={language} onChange={setLanguage} options={LANGUAGES} />
        {currentTheme && <Toggle label="Keep my current theme" checked={keepTheme} onChange={setKeepTheme} />}
        {(error || statusError) && (
          <div className="seWarn" role="alert">
            {error || statusError}
          </div>
        )}
        <button type="button" className="shopifyBtnPrimary" disabled={busy || loading || !status?.configured || brief.trim().length < 10} onClick={build}>
          {busy ? <Loader2 size={15} className="spinIcon" /> : <Sparkles size={15} />} {busy ? "Building your store…" : "Build my store"}
        </button>
      </div>
    </Modal>
  );
}
