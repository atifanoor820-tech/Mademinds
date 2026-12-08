"use client";

import "../../app/store-start.css";
import { useState } from "react";
import { Code2, History, Palette, PencilRuler, Sparkles, SquareDashed } from "lucide-react";
import { publishPatch, valuesFromSettings } from "../../lib/storeDraft";
import { THEMES } from "../landing/themesData";
import { api, Banners, Card, fmtDate, PanelSkeleton, useApiResource } from "./commerceUi";
import StoreEditor from "./StoreEditor";

const WAYS = [
  { id: "ai", icon: Sparkles, title: "Build with AI", text: "Describe your shop in a few words. AI picks a theme and writes the texts. You check it and publish." },
  { id: "themes", icon: Palette, title: "Pick a ready theme", text: `${THEMES.length} finished designs. One click fills them with your products, name and logo.` },
  { id: "blank", icon: SquareDashed, title: "Start from scratch", text: "A blank page. Click or drag banners, product grids, text and more onto it." },
  { id: "code", icon: Code2, title: "Upload your own code", text: "Use HTML, CSS and JavaScript made by you, a developer or an AI tool." },
];

/** Online store → Design: how the store looks now, the ways to build it, the visual editor and earlier versions. */
export default function StoreDesignPanel({ publicSlug, openTab }) {
  const { data, loading, error, setData } = useApiResource("settings");
  const [editor, setEditor] = useState(null); // null | { start: "" | "ai" | "blank" }
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ error: "", notice: "" });

  if ((loading && !data) || (!publicSlug && !error)) {
    return (
      <Card title="Design your store">
        <PanelSkeleton blocks={3} />
      </Card>
    );
  }
  const settings = data?.settings || {};
  const draft = settings.storeDraft;
  const ownCode = settings.storeCode?.live;
  const versions = Array.isArray(settings.storeVersions) ? settings.storeVersions : [];
  const themeName = THEMES.find((t) => t.id === settings.storeTheme?.id)?.name;
  const design = themeName ? `the ${themeName} theme` : versions.length ? "the design you made in the editor" : "the simple default design";

  async function change(request, notice) {
    setBusy(true);
    setMessage({ error: "", notice: "" });
    try {
      const res = await request();
      setData({ ...data, settings: res.settings });
      setMessage({ error: "", notice });
    } catch (e) {
      setMessage({ error: e.message, notice: "" });
    } finally {
      setBusy(false);
    }
  }
  function restore(version) {
    const warning = draft ? " Your unpublished draft will be deleted." : "";
    if (!window.confirm(`Put the version from ${fmtDate(version.savedAt, true)} back on your live store?${warning}`)) return;
    change(
      () => api("settings", { method: "PATCH", body: { settings: publishPatch(settings, valuesFromSettings(version.values)) } }),
      ownCode ? "The earlier version is back. Your home page is still the code you uploaded." : "The earlier version is live again.",
    );
  }

  return (
    <div className="wsScreenStack">
      <Banners error={error || message.error} notice={message.notice} />
      {data && (
        <>
          <Card
            title="Your store now"
            actions={
              <button type="button" className="shopifyBtnPrimary" onClick={() => setEditor({ start: "" })}>
                <PencilRuler size={14} /> {draft ? "Continue editing" : "Open editor"}
              </button>
            }
          >
            <p className="osLine">
              {ownCode ? "Your home page is the code you uploaded. The editor still changes your products, cart and checkout pages." : `Customers see ${design}.`}
            </p>
            {draft && <p className="osLine">You have a draft from {fmtDate(draft.updatedAt, true)} that is not published yet.</p>}
            {ownCode && (
              <div className="osRow osRow--gap">
                <button
                  type="button"
                  className="shopifyRowBtn"
                  disabled={busy}
                  onClick={() => change(() => api("store-code/live", { method: "POST", body: { upload: null } }), `Your own code is off. Customers see ${design}.`)}
                >
                  Use {design} instead
                </button>
              </div>
            )}
          </Card>
          <Card title="How do you want to build it?" subtitle="Look at any of them. Customers see the change only when you publish it.">
            <div className="osWays">
              {WAYS.map(({ id, icon: Icon, title, text }) => (
                <button key={id} type="button" className="osWay" onClick={() => (id === "ai" || id === "blank" ? setEditor({ start: id }) : openTab(id))}>
                  <Icon size={24} aria-hidden="true" />
                  <b>{title}</b>
                  <span>{text}</span>
                </button>
              ))}
            </div>
          </Card>
        </>
      )}
      {versions.length > 0 && (
        <Card title="Earlier versions" subtitle="Each time you publish, the store it replaced is kept here (last 5).">
          {versions.map((v) => (
            <div key={v.savedAt} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0" }}>
              <History size={14} />
              <span style={{ flex: 1 }}>Replaced {fmtDate(v.savedAt, true)}</span>
              <button type="button" className="shopifyRowBtn" disabled={busy} onClick={() => restore(v)}>
                Restore
              </button>
            </div>
          ))}
        </Card>
      )}
      {editor && (
        <StoreEditor
          publicSlug={publicSlug}
          start={editor.start}
          onClose={(next) => {
            setEditor(null);
            if (next) setData({ ...data, settings: next });
          }}
        />
      )}
    </div>
  );
}
