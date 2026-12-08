"use client";

import "../../app/themes-landing.css";
import "../../app/store-themes.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, Palette, Play, RotateCcw, ShoppingBag } from "lucide-react";
import { apiFetch, extractApiError } from "../../lib/apiClient";
import ThemeLaptop3D from "../landing/ThemeLaptop3D";
import ThemeLiveDemo from "../landing/ThemeLiveDemo";
import { CAT_LABEL, PALETTE_ROLES, THEMES } from "../landing/themesData";
import { api, Banners, Card, PanelSkeleton } from "./commerceUi";

const HEX = /^#[0-9a-fA-F]{6}$/;

function luminance(hex) {
  if (!HEX.test(hex || "")) return 0;
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Readable text colour on top of `hex`. */
export function inkOn(hex) {
  return luminance(hex) > 0.42 ? "#111111" : "#ffffff";
}

function cleanColors(colors, fallback) {
  const out = {};
  for (const { key } of PALETTE_ROLES) out[key] = HEX.test(colors?.[key] || "") ? colors[key].toLowerCase() : fallback[key];
  return out;
}

const samePalette = (a, b) => PALETTE_ROLES.every(({ key }) => (a?.[key] || "").toLowerCase() === (b?.[key] || "").toLowerCase());

function ColorRow({ role, value, onChange }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <label className="ostColorRow">
      <span className="ostColorRow__swatch" style={{ background: value }}>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${role.label} colour`} />
      </span>
      <span className="ostColorRow__text">
        <b>{role.label}</b>
        <small>{role.hint}</small>
      </span>
      <input
        className="shopifyInput ostColorRow__hex"
        value={text}
        maxLength={7}
        spellCheck={false}
        aria-label={`${role.label} hex value`}
        onChange={(e) => {
          const v = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`;
          setText(v);
          if (HEX.test(v)) onChange(v.toLowerCase());
        }}
        onBlur={() => setText(value)}
      />
    </label>
  );
}

/* Mini storefront rendered with the draft colours, so changes are visible before saving. */
function StorePreview({ theme, colors, brandName }) {
  const { background, text, accent } = colors;
  const accentInk = inkOn(accent);
  const card = `color-mix(in srgb, ${background}, ${inkOn(background) === "#111111" ? "#000" : "#fff"} 5%)`;
  const line = `color-mix(in srgb, ${text} 14%, transparent)`;
  return (
    <div className="ostPreview" style={{ background, color: text, borderColor: line, "--dash-ink": text }} aria-label="Storefront colour preview">
      <div className="ostPreview__bar" style={{ background: accent, color: accentInk }}>
        Free delivery on orders above Rs. 5,000
      </div>
      <div className="ostPreview__nav" style={{ borderColor: line }}>
        <b style={{ color: text }}>{brandName || theme.name}</b>
        <span className="ostPreview__links">
          <i>Shop</i>
          <i>New in</i>
          <i>About</i>
        </span>
        <span className="ostPreview__cart" style={{ color: accent }}>
          <ShoppingBag size={14} /> 2
        </span>
      </div>
      <div className="ostPreview__hero">
        <small style={{ color: accent }}>New collection</small>
        <h4 style={{ color: text }}>{theme.blurb.split(/[,—.]/)[0]}</h4>
        <p style={{ color: text }}>Your products, your brand — styled with the {theme.name} theme.</p>
        <span className="ostPreview__btns">
          <span className="ostPreview__btn" style={{ background: accent, color: accentInk }}>Shop now</span>
          <span className="ostPreview__btn ostPreview__btn--ghost" style={{ borderColor: text, color: text }}>Lookbook</span>
        </span>
      </div>
      <div className="ostPreview__grid">
        {["Signature piece", "Everyday edit", "Best seller"].map((name, i) => (
          <div key={name} className="ostPreview__card" style={{ background: card, borderColor: line }}>
            <div className="ostPreview__img" style={{ background: `color-mix(in srgb, ${accent} ${18 + i * 10}%, ${background})` }} />
            <span style={{ color: text }}>{name}</span>
            <b style={{ color: accent }}>Rs. {(2490 + i * 1100).toLocaleString()}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function StoreThemesPanel({ publicSlug, brandName }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [settings, setSettings] = useState({});
  const [draft, setDraft] = useState(null);
  const [demoId, setDemoId] = useState(null);

  const saved = settings.storeTheme && THEMES.some((t) => t.id === settings.storeTheme.id) ? settings.storeTheme : null;
  const current = saved ? THEMES.find((t) => t.id === saved.id) : null;
  const savedColors = current ? cleanColors(saved.colors, current.palette) : null;
  const ownCode = Boolean(settings.storeCode?.live);
  const dirty = Boolean(draft && savedColors && !samePalette(draft, savedColors));
  const storeHref = publicSlug ? `/store/${encodeURIComponent(publicSlug)}` : "";
  const demoTheme = THEMES.find((t) => t.id === demoId);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch("/api/v1/settings", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Unable to load your store theme."));
      setSettings(data.settings || {});
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Keep the editor in step with whatever is saved (after load, apply or save).
  const savedKey = saved ? `${saved.id}:${PALETTE_ROLES.map(({ key }) => savedColors[key]).join(",")}` : "";
  useEffect(() => {
    setDraft(savedColors);
  }, [savedKey]); // savedKey changes exactly when savedColors does


  async function persist(themeId, colors, message, { home = false } = {}) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const body = {
        settings: {
          storeTheme: { id: themeId, colors, updatedAt: new Date().toISOString() },
          // Accent drives buttons, badges and the announcement bar across the whole storefront.
          branding: { ...(settings.branding || {}), accentColor: colors.accent.toUpperCase() },
          // An unpublished draft from the editor follows along, so publishing it later does not undo this choice.
          ...(settings.storeDraft?.values
            ? { storeDraft: { ...settings.storeDraft, values: { ...settings.storeDraft.values, storeTheme: { id: themeId, colors } } } }
            : {}),
        },
      };
      const res = await apiFetch("/api/v1/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "Unable to save the theme."));
      let next = data.settings || { ...settings, ...body.settings };
      // Choosing a theme is choosing the home page, so uploaded code makes way for it.
      if (home && next.storeCode?.live) next = (await api("store-code/live", { method: "POST", body: { upload: null } })).settings;
      setSettings(next);
      setNotice(message);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  function applyTheme(theme) {
    setDemoId(null);
    if (current?.id === theme.id && !ownCode) return;
    if (dirty && !window.confirm(`Discard your unsaved colour changes and switch to ${theme.name}?`)) return;
    const colors = current?.id === theme.id ? savedColors : { ...theme.palette };
    persist(theme.id, colors, `${theme.name} is now your store theme. Customise its colours below.`, { home: true });
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const presets = useMemo(
    () => THEMES.map((t) => ({ id: t.id, label: t.id === current?.id ? `${t.name} (original)` : t.name, colors: t.palette })),
    [current?.id],
  );

  if (loading) {
    return (
      <Card title="Themes" subtitle="Loading your store theme…">
        <PanelSkeleton blocks={4} />
      </Card>
    );
  }

  const lowContrast = draft && contrast(draft.text, draft.background) < 4.5;

  return (
    <div className="wsScreenStack ostThemes">
      <Banners error={error} notice={notice} onClear={() => setError("")} />

      <Card
        title="Current theme"
        subtitle={ownCode ? "Your home page is the code you uploaded. Apply a theme below to use it instead." : current ? "Your store home page uses this design with your products. Change its colours below or pick another theme." : "Your store is using the default design. Pick a theme from the library below."}
        actions={
          storeHref ? (
            <a className="shopifyRowBtn" href={storeHref} target="_blank" rel="noreferrer">
              <ExternalLink size={13} /> View store
            </a>
          ) : null
        }
      >
        {current ? (
          <div className="ostCurrent">
            <div className="thl-card__stage ostCurrent__stage">
              <ThemeLaptop3D video={`/themes/${current.id}.webm`} poster={`/themes/${current.id}.jpg`} label={`${current.name} store playing on a laptop`} />
            </div>
            <div className="ostCurrent__meta">
              <span className="ostLive">
                <CheckCircle2 size={13} /> {ownCode ? "On your other pages" : "Live on your store"}
              </span>
              <h3>{current.name}</h3>
              <span className="thl-card__cat">{CAT_LABEL[current.category]}</span>
              <p>{current.blurb}</p>
              <ul className="thl-tags">
                {current.tags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
              <div className="thl-swatches ostCurrent__swatches" aria-label="Current colours">
                {PALETTE_ROLES.map(({ key, label }) => (
                  <i key={key} style={{ background: savedColors[key] }} title={`${label}: ${savedColors[key]}`} />
                ))}
              </div>
              <div className="ostRow">
                <a href="#ost-colors" className="shopifyBtnPrimary">
                  <Palette size={14} /> Customise colours
                </a>
                <button type="button" className="shopifyRowBtn" onClick={() => setDemoId(current.id)}>
                  <Play size={12} fill="currentColor" strokeWidth={0} /> Live demo
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="ostEmpty">
            <Palette size={22} />
            <div>
              <b>No theme applied yet</b>
              <span>Choose any theme below — you can change its background, text and accent colours after applying it.</span>
            </div>
          </div>
        )}
      </Card>

      {current && draft && (
        <Card
          title="Theme colours"
          subtitle="Change the colours of your theme. The preview updates instantly; customers see it after you save."
          actions={
            <div className="ostRow">
              <button type="button" className="shopifyRowBtn" disabled={saving || samePalette(draft, current.palette)} onClick={() => setDraft({ ...current.palette })}>
                <RotateCcw size={13} /> Reset to original
              </button>
              <button type="button" className="shopifyBtnPrimary" disabled={saving || !dirty} onClick={() => persist(current.id, draft, "Theme colours saved and published to your storefront.")}>
                {saving ? "Saving…" : dirty ? "Save & publish" : "Saved"}
              </button>
            </div>
          }
        >
          <div className="ostEditor" id="ost-colors">
            <div className="ostEditor__controls">
              <div className="ostField">
                <span className="ostLabel">Colour presets</span>
                <div className="ostPresets">
                  {presets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`ostPreset ${samePalette(draft, p.colors) ? "is-active" : ""}`}
                      onClick={() => setDraft({ ...p.colors })}
                      title={`Use the ${p.label} colours`}
                    >
                      <span className="ostPreset__dots">
                        {PALETTE_ROLES.map(({ key }) => (
                          <i key={key} style={{ background: p.colors[key] }} />
                        ))}
                      </span>
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="ostField">
                <span className="ostLabel">Custom colours</span>
                {PALETTE_ROLES.map((role) => (
                  <ColorRow key={role.key} role={role} value={draft[role.key]} onChange={(v) => setDraft((d) => ({ ...d, [role.key]: v }))} />
                ))}
              </div>
              {lowContrast && (
                <p className="ostWarn">
                  <AlertTriangle size={14} /> Text and background are close in colour — some customers may find it hard to read.
                </p>
              )}
              {dirty && <p className="ostHint">You have unsaved colour changes.</p>}
            </div>
            <StorePreview theme={current} colors={draft} brandName={brandName} />
          </div>
        </Card>
      )}

      <Card title="Theme library" subtitle={`${THEMES.length} themes. Applying one makes your store home page that exact design, filled with your own products, prices, name and logo.`}>
        <div className="ostLibrary">
          {THEMES.map((t) => {
            const isCurrent = !ownCode && current?.id === t.id;
            return (
              <article key={t.id} className={`thl-card ostLibCard ${isCurrent ? "is-current" : ""}`}>
                <div className="thl-card__stage">
                  <ThemeLaptop3D video={`/themes/${t.id}.webm`} poster={`/themes/${t.id}.jpg`} label={`${t.name} store playing on a laptop`} />
                  <div className="thl-card__url">
                    <span className="thl-live-dot" /> {t.name}
                  </div>
                  <button type="button" className="thl-card__play" onClick={() => setDemoId(t.id)}>
                    <Play size={13} fill="currentColor" strokeWidth={0} /> Live demo
                  </button>
                </div>
                <div className="ostLibCard__meta">
                  <div className="thl-card__head">
                    <div>
                      <h2>{t.name}</h2>
                      <span className="thl-card__cat">{CAT_LABEL[t.category]}</span>
                    </div>
                    <div className="thl-swatches" aria-label="Theme colours">
                      {t.swatches.map((c) => (
                        <i key={c} style={{ background: c }} title={c} />
                      ))}
                    </div>
                  </div>
                  <p>{t.blurb}</p>
                  <ul className="thl-tags">
                    {t.tags.map((tag) => (
                      <li key={tag}>{tag}</li>
                    ))}
                  </ul>
                  <div className="ostRow">
                    {isCurrent ? (
                      <span className="ostLive">
                        <CheckCircle2 size={13} /> Current theme
                      </span>
                    ) : (
                      <button type="button" className="shopifyBtnPrimary" disabled={saving} onClick={() => applyTheme(t)}>
                        Apply theme
                      </button>
                    )}
                    <button type="button" className="shopifyRowBtn" onClick={() => setDemoId(t.id)}>
                      <Play size={12} fill="currentColor" strokeWidth={0} /> Live demo
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </Card>

      {demoTheme && (
        <ThemeLiveDemo
          theme={demoTheme}
          onClose={() => setDemoId(null)}
          onUse={applyTheme}
          useLabel={demoTheme.id === current?.id && !ownCode ? "Current theme" : "Apply this theme"}
        />
      )}
    </div>
  );
}
