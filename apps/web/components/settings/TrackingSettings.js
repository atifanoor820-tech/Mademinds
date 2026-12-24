"use client";

import { Field, PlanNote, usePlan } from "../commerce/commerceUi";

function Secret({ name, label, hint, value, onChange }) {
  const saved = Boolean(value[`${name}Encrypted`]);
  return (
    <Field label={label} hint={saved && !value[name] ? "Saved. Type a new one to replace it." : hint}>
      <input className="shopifyInput" type="password" autoComplete="off" value={value[name] || ""} onChange={(e) => onChange({ [name]: e.target.value })} placeholder={saved ? "••••••••" : ""} />
      {saved && <button type="button" className="shopifyRowBtn" style={{ justifySelf: "start", alignSelf: "flex-start" }} onClick={() => onChange({ [name]: "", [`${name}Encrypted`]: null })}>Remove</button>}
    </Field>
  );
}

export default function TrackingSettings({ value, saving, onChange, onSubmit }) {
  const plan = usePlan();
  const text = (name, label, placeholder, hint) => (
    <Field label={label} hint={hint}>
      <input className="shopifyInput" placeholder={placeholder} value={value[name] || ""} onChange={(e) => onChange({ [name]: e.target.value.trim() })} />
    </Field>
  );
  const secrets = { value, onChange };
  return (
    <form onSubmit={onSubmit} className="adminCard" style={{ padding: "22px", display: "grid", gap: "16px" }}>
      <div>
        <h2 style={{ margin: 0, fontSize: "17px" }}>Pixels &amp; Tracking</h2>
        <p className="pcHint">Paste your IDs and your store reports page views, product views, add to cart, checkout and purchases to each platform.</p>
      </div>
      <PlanNote plan={plan} feature="serverTracking">Pixels in the browser work on every plan. Server-side tracking, which also counts shoppers with ad blockers, is in the Scale plan.</PlanNote>
      <div className="pcBox">
        <strong>Meta (Facebook and Instagram)</strong>
        <div className="pcGrid3">
          {text("metaPixelId", "Pixel ID", "123456789012345")}
          <Secret name="metaCapiAccessToken" label="Conversions API token" hint="Events Manager → Settings → Generate access token." {...secrets} />
          {text("metaTestEventCode", "Test event code", "TEST12345", "Only while testing. Remove it afterwards.")}
        </div>
      </div>
      <div className="pcBox">
        <strong>Google</strong>
        <div className="pcGrid3">
          {text("analyticsMeasurementId", "Analytics (GA4) measurement ID", "G-XXXXXXXXXX")}
          <Secret name="ga4ApiSecret" label="GA4 Measurement Protocol secret" hint="Analytics → Data streams → Measurement Protocol API secrets." {...secrets} />
          {text("googleAdsId", "Google Ads ID", "AW-123456789")}
          {text("googleAdsLabel", "Google Ads purchase label", "AbC-D_efG", "The part after the slash in your conversion tag.")}
        </div>
      </div>
      <div className="pcBox">
        <strong>TikTok</strong>
        <div className="pcGrid3">
          {text("tiktokPixelId", "Pixel ID", "C4XXXXXXXXXXXXXXXX")}
          <Secret name="tiktokAccessToken" label="Events API token" hint="TikTok Events Manager → Settings → Generate access token." {...secrets} />
        </div>
      </div>
      <label className="pcSwitch">
        <input type="checkbox" checked={Boolean(value.consentBanner)} onChange={(e) => onChange({ consentBanner: e.target.checked })} /> Ask shoppers for permission before tracking
      </label>
      <small className="pcHint">Turn this on if you sell in the EU or UK. Nothing is tracked until the shopper agrees. Tokens are stored encrypted and never shown again.</small>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button type="submit" className="shopifyBtnPrimary" disabled={saving}>{saving ? "Saving..." : "Save tracking"}</button>
      </div>
    </form>
  );
}
