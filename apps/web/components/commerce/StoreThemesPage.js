"use client";

import "../../app/store-start.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { Code2, Copy, ExternalLink, FileArchive, FolderGit2, History, Import, LayoutTemplate, MoreHorizontal, PencilLine, Play, Plus, RefreshCw, Sparkles, Trash2, Undo2, Upload } from "lucide-react";
import { draftPatch, goLivePatch, MAX_DRAFTS, publishPatch, storeDrafts, valuesFromSettings } from "../../lib/storeDraft";
import ThemeLiveDemo from "../landing/ThemeLiveDemo";
import { CAT_LABEL, THEMES } from "../landing/themesData";
import StoreCodeFrame from "../storefront/StoreCodeFrame";
import { api, Banners, Card, Field, fmtDate, Modal, PanelSkeleton, useApiResource } from "./commerceUi";
import { importRepo, importSource, skippedText, StoreCodePreview, StoreImportDialog } from "./StoreCodeImport";
import StoreEditor, { liveThemeName } from "./StoreEditor";
import { MenuButton } from "./StoreEditorChrome";
import ThemeMarketplace from "./ThemeMarketplace";

const size = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
const codeName = (upload) => importSource(upload)?.label || upload.name || "Imported code";
const noLink = () => {};

/** A page of the store at a real screen width, scaled down to the box it is in. Only a picture: no clicks, no focus. */
function Screen({ width, height, className, children }) {
  const box = useRef(null);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const ro = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / width));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={box} className={`stScreen ${className}`} style={{ aspectRatio: `${width} / ${height}` }} inert aria-hidden="true">
      {scale > 0 && <div style={{ width, height, transform: `scale(${scale})` }}>{children}</div>}
    </div>
  );
}

function RenameDialog({ name, onSave, onClose }) {
  const [text, setText] = useState(name);
  return (
    <Modal title="Rename theme" width={420} onClose={onClose}>
      <form
        className="stGithub"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) onSave(text.trim());
        }}
      >
        <Field label="Name">
          <input className="shopifyInput" autoFocus maxLength={60} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <button type="submit" className="stBtn stBtn--dark" disabled={!text.trim()}>
          Save
        </button>
      </form>
    </Modal>
  );
}

/** Online store → Themes: the live theme, new themes on the canvas, imported code and the ready themes. */
export default function StoreThemesPage({ publicSlug }) {
  const { data, loading, error, setData } = useApiResource("settings");
  const [editor, setEditor] = useState(null); // null | the editor's `open`
  const [dialog, setDialog] = useState(null); // null | { kind: "import" | "rename" | "versions" | "code", … }
  const [demo, setDemo] = useState(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState({ error: "", notice: "" });
  const closeDialog = useCallback(() => setDialog(null), []);

  if (!data || (!publicSlug && !error)) {
    return <Card title="Themes">{loading || !error ? <PanelSkeleton blocks={3} /> : <Banners error={error} />}</Card>;
  }
  const settings = data.settings || {};
  const drafts = storeDrafts(settings);
  const full = drafts.length >= MAX_DRAFTS;
  const versions = Array.isArray(settings.storeVersions) ? settings.storeVersions : [];
  const { latest, live: liveCode } = settings.storeCode || {};
  const themeId = THEMES.find((t) => t.id === settings.storeTheme?.id)?.id;
  const designName = liveThemeName(settings);
  const store = `/store/${encodeURIComponent(publicSlug)}`;
  const homeSrc = themeId ? `/theme-runtime/${themeId}/${encodeURIComponent(publicSlug)}?preview=1&base=${encodeURIComponent(store)}` : `${store}/preview`;
  const keep = (next) => setData({ ...data, settings: next });

  async function change(kind, job, notice) {
    setBusy(kind);
    setMessage({ error: "", notice: "" });
    try {
      const result = await job();
      keep(result.settings);
      setMessage({ error: "", notice: typeof notice === "function" ? notice(result) : notice });
      return true;
    } catch (e) {
      setMessage({ error: e.message, notice: "" });
      return false;
    } finally {
      setBusy("");
    }
  }
  const patch = (body) => api("settings", { method: "PATCH", body: { settings: body } });
  const setCode = (upload) => api("store-code/live", { method: "POST", body: { upload } });

  /** Runs `job` unless the list of unpublished themes is full. */
  const withRoom = (job) => {
    if (full) setMessage({ error: `You have ${MAX_DRAFTS} themes that are not live. Delete one to make another.`, notice: "" });
    else job();
  };
  const create = (what, name) => withRoom(() => setEditor({ create: what, name }));
  const duplicate = (name, values) =>
    withRoom(() => change("copy", () => patch(draftPatch(settings, { id: crypto.randomUUID(), name: `Copy of ${name}`.slice(0, 60), values })), "Copied. The copy is under “Not live yet”."));
  /** Marketplace themes are saved first, so closing the editor does not lose them. */
  async function install(name, values) {
    if (full) {
      withRoom();
      return false;
    }
    const id = crypto.randomUUID();
    const ok = await change("install", () => patch(draftPatch(settings, { id, name: name.slice(0, 60), values })), "");
    if (ok) setEditor({ draft: id });
    return ok;
  }
  function publishDraft(draft) {
    if (!window.confirm(`Publish "${draft.name}"? It replaces "${liveCode ? codeName(liveCode) : designName}" on your live store.`)) return;
    change(
      "publish",
      async () => {
        const saved = await patch(goLivePatch(settings, { ...draft, values: valuesFromSettings(draft.values) }));
        return liveCode ? setCode(null) : saved;
      },
      `"${draft.name}" is live on your store.`,
    );
  }
  function removeDraft(draft) {
    if (!window.confirm(`Delete the theme "${draft.name}"? This cannot be undone.`)) return;
    change("delete", () => patch({ storeDrafts: drafts.filter((d) => d.id !== draft.id) }), `"${draft.name}" is deleted.`);
  }
  function restore(version) {
    const warning = settings.storeDraft ? " Changes you have not published will be deleted." : "";
    if (!window.confirm(`Put the version from ${fmtDate(version.savedAt, true)} back on your live store?${warning}`)) return;
    setDialog(null);
    change(
      "restore",
      () => patch({ ...publishPatch(settings, valuesFromSettings(version.values)), storeThemeName: version.name || "" }),
      liveCode ? "The earlier version is back. Your home page is still the code you imported." : "The earlier version is live again.",
    );
  }
  const putCodeLive = async () => {
    await change("code", () => setCode(latest.id), "Your code is live: it is your store's home page now.");
    setDialog(null);
  };
  const takeCodeOff = () => change("code", () => setCode(null), `Your own code is off. Customers see "${designName}".`);
  const pullLatest = async (upload) => {
    const ok = await change("pull", () => importRepo(importSource(upload), noLink), ({ skipped }) => `The newest version is here. Check it, then publish.${skippedText(skipped)}`);
    if (ok) setDialog({ kind: "code" });
  };
  const codeMenu = (upload) => [
    importSource(upload) && { label: "Get newest from GitHub", icon: RefreshCw, disabled: Boolean(busy), onClick: () => pullLatest(upload) },
    { label: "Import another", icon: Import, onClick: () => setDialog({ kind: "import" }) },
  ];
  const waiting = latest && latest.id !== liveCode?.id ? latest : null; // imported, not live
  const screens = [
    { className: "stScreen--desktop", width: 1280, height: 800, title: "Your store" },
    { className: "stScreen--phone", width: 390, height: 780, title: "Your store on a phone" },
  ];

  return (
    <div className="stPage">
      <div className="stHead">
        <h2>Themes</h2>
        <div className="stRow">
          <button type="button" className="stBtn" onClick={() => create("ai", "AI theme")}>
            <Sparkles size={15} /> Build with AI
          </button>
          <MenuButton
            className="stBtn"
            align="right"
            items={[
              { label: "Upload zip file", icon: FileArchive, onClick: () => setDialog({ kind: "import", from: "zip" }) },
              { label: "From GitHub", icon: FolderGit2, onClick: () => setDialog({ kind: "import", from: "github" }) },
            ]}
          >
            <Upload size={15} /> Import
          </MenuButton>
          <button type="button" className="stBtn stBtn--dark" onClick={() => create("blank")}>
            <Plus size={15} /> New theme
          </button>
        </div>
      </div>
      <Banners error={error || message.error} notice={busy === "pull" ? "Getting the newest version from GitHub…" : message.notice} />

      <section className="stLive" aria-label="Live theme">
        <div className="stLive__stage">
          {/* Taken away while the editor is open: it would show the editor's unsaved work. */}
          {!editor &&
            screens.map(({ className, width, height, title }) => (
              <Screen key={className} width={width} height={height} className={className}>
                {liveCode ? (
                  <StoreCodeFrame key={liveCode.id} storeId={data.store?.id} uploadId={liveCode.id} title={title} onLink={noLink} style={{ width, height }} />
                ) : (
                  <iframe key={`${homeSrc}:${versions[0]?.savedAt}`} src={homeSrc} title={title} tabIndex={-1} />
                )}
              </Screen>
            ))}
        </div>
        <div className="stLive__bar">
          <div className="stName">
            <h3>
              {liveCode ? codeName(liveCode) : designName} <span className="stBadge">Live</span>
            </h3>
            <p>
              {liveCode
                ? `Your own code, imported ${fmtDate(liveCode.uploadedAt)}. Your other pages use ${designName}.`
                : settings.storeDraft
                  ? `You have changes from ${fmtDate(settings.storeDraft.updatedAt, true)} that are not published.`
                  : versions[0]
                    ? `Published ${fmtDate(versions[0].savedAt, true)}`
                    : "This is what customers see."}
            </p>
          </div>
          <div className="stRow">
            <MenuButton
              className="stBtn stBtn--icon"
              label="More for the live theme"
              align="right"
              items={[
                { label: "View store", icon: ExternalLink, onClick: () => window.open(store, "_blank", "noopener") },
                ...(liveCode ? codeMenu(liveCode) : []),
                liveCode && { label: `Use ${designName} instead`, icon: Undo2, disabled: Boolean(busy), onClick: takeCodeOff },
                { label: liveCode ? `Rename ${designName}` : "Rename", icon: PencilLine, onClick: () => setDialog({ kind: "rename", name: designName }) },
                { label: liveCode ? `Duplicate ${designName}` : "Duplicate", icon: Copy, disabled: Boolean(busy), onClick: () => duplicate(designName, valuesFromSettings(settings)) },
                { label: "Earlier versions", icon: History, disabled: !versions.length, onClick: () => setDialog({ kind: "versions" }) },
              ]}
            >
              <MoreHorizontal size={17} />
            </MenuButton>
            <button type="button" className="stBtn stBtn--dark" onClick={() => setEditor({})}>
              {liveCode ? "Edit other pages" : "Edit theme"}
            </button>
          </div>
        </div>
      </section>

      {(drafts.length > 0 || waiting) && (
        <section className="stBlock" aria-labelledby="st-drafts">
          <h3 id="st-drafts">Not live yet</h3>
          <ul className="stList">
            {waiting && (
              <li>
                <span className="stThumb">
                  <Code2 size={20} />
                </span>
                <div className="stName">
                  <b>{codeName(waiting)}</b>
                  <p>
                    Imported {fmtDate(waiting.uploadedAt, true)}, {waiting.files} files, {size(waiting.bytes)}
                  </p>
                </div>
                <div className="stRow">
                  <MenuButton
                    className="stBtn stBtn--icon"
                    label={`More for ${codeName(waiting)}`}
                    align="right"
                    items={[{ label: "Publish", icon: Upload, disabled: Boolean(busy), onClick: putCodeLive }, ...codeMenu(waiting)]}
                  >
                    <MoreHorizontal size={17} />
                  </MenuButton>
                  <button type="button" className="stBtn" onClick={() => setDialog({ kind: "code" })}>
                    Preview
                  </button>
                </div>
              </li>
            )}
            {drafts.map((d) => (
              <li key={d.id}>
                <span className="stThumb">
                  {THEMES.some((t) => t.id === d.values.storeTheme?.id) ? <img src={`/themes/${d.values.storeTheme.id}.jpg`} alt="" /> : <LayoutTemplate size={20} />}
                </span>
                <div className="stName">
                  <b>{d.name}</b>
                  <p>Saved {fmtDate(d.updatedAt, true)}</p>
                </div>
                <div className="stRow">
                  <MenuButton
                    className="stBtn stBtn--icon"
                    label={`More for ${d.name}`}
                    align="right"
                    items={[
                      { label: "Publish", icon: Upload, disabled: Boolean(busy), onClick: () => publishDraft(d) },
                      { label: "Rename", icon: PencilLine, onClick: () => setDialog({ kind: "rename", name: d.name, draft: d }) },
                      { label: "Duplicate", icon: Copy, disabled: Boolean(busy), onClick: () => duplicate(d.name, d.values) },
                      { label: "Delete", icon: Trash2, danger: true, disabled: Boolean(busy), onClick: () => removeDraft(d) },
                    ]}
                  >
                    <MoreHorizontal size={17} />
                  </MenuButton>
                  <button type="button" className="stBtn" onClick={() => setEditor({ draft: d.id })}>
                    Edit
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="stBlock" aria-labelledby="st-ready">
        <h3 id="st-ready">Ready themes</h3>
        <p className="stNote">Pick one and it opens on the canvas with your own products, name and logo. Customers see it after you publish.</p>
        <div className="stGrid">
          {THEMES.map((t) => (
            <article key={t.id} className="stTheme">
              <button type="button" className="stTheme__shot" onClick={() => setDemo(t)} aria-label={`Live demo of ${t.name}`}>
                <img src={`/themes/${t.id}.jpg`} alt="" loading="lazy" />
                <span>
                  <Play size={12} fill="currentColor" strokeWidth={0} /> Live demo
                </span>
              </button>
              <div className="stTheme__foot">
                <div className="stName">
                  <b>{t.name}</b>
                  <p>{!liveCode && themeId === t.id ? "On your store now" : CAT_LABEL[t.category]}</p>
                </div>
                <button type="button" className="stBtn" onClick={() => create(t.id)} aria-label={`Use theme ${t.name}`}>
                  Use theme
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <ThemeMarketplace settings={settings} storeName={settings.branding?.brandName || data.store?.name || ""} liveName={designName} drafts={drafts} busy={Boolean(busy)} onInstall={install} />

      {dialog?.kind === "import" && (
        <StoreImportDialog
          from={dialog.from}
          onClose={closeDialog}
          onDone={({ settings: next, skipped }) => {
            keep(next);
            setMessage({ error: "", notice: `Your code is here. Check it, then publish.${skippedText(skipped)}` });
            setDialog({ kind: "code" });
          }}
        />
      )}
      {dialog?.kind === "code" && latest && data.store?.id && (
        <StoreCodePreview
          storeId={data.store.id}
          upload={latest}
          name={codeName(latest)}
          isLive={liveCode?.id === latest.id}
          busy={busy === "code"}
          onPublish={putCodeLive}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === "rename" && (
        <RenameDialog
          name={dialog.name}
          onClose={closeDialog}
          onSave={(name) => {
            const d = dialog.draft;
            setDialog(null);
            change("rename", () => patch(d ? { storeDrafts: drafts.map((x) => (x.id === d.id ? { ...x, name } : x)) } : { storeThemeName: name }), "Renamed.");
          }}
        />
      )}
      {dialog?.kind === "versions" && (
        <Modal title="Earlier versions" width={480} onClose={closeDialog}>
          <p className="stNote">Each time you publish, the store it replaced is kept here (last 5).</p>
          <ul className="stList">
            {versions.map((v) => (
              <li key={v.savedAt}>
                <div className="stName">
                  <b>{liveThemeName({ storeThemeName: v.name, storeTheme: v.values?.storeTheme })}</b>
                  <p>Replaced {fmtDate(v.savedAt, true)}</p>
                </div>
                <button type="button" className="stBtn" disabled={Boolean(busy)} onClick={() => restore(v)}>
                  Restore
                </button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
      {demo && (
        <ThemeLiveDemo
          theme={demo}
          onClose={() => setDemo(null)}
          onUse={(t) => {
            setDemo(null);
            create(t.id);
          }}
          useLabel="Use this theme"
        />
      )}
      {editor && (
        <StoreEditor
          publicSlug={publicSlug}
          open={editor}
          onClose={(next) => {
            setEditor(null);
            setMessage({ error: "", notice: "" });
            if (next) keep(next);
          }}
        />
      )}
    </div>
  );
}
