"use client";

import "../../app/store-editor.css";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Hand,
  Image as ImageIcon,
  LayoutTemplate,
  Link2,
  IdCard,
  Megaphone,
  MousePointer2,
  Palette,
  PencilLine,
  Play,
  Plus,
  RotateCw,
  Sparkles,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import { BUTTON_SHAPES, contrast, FONTS, themeDesign } from "../../lib/storeDesign";
import { blankValues, draftPatch, goLivePatch, isBlankHome, previewStore, publishPatch, storeDrafts, valuesFromSettings } from "../../lib/storeDraft";
import { hasOwnCard } from "../../lib/storeCard";
import { STORE_PAGE_BY_ID, STORE_PAGES } from "../../lib/storePages";
import { BRAND_SETS, PALETTE_ROLES, THEMES } from "../landing/themesData";
import { api } from "./commerceUi";
import { createSection, newSectionId, placeSection, SECTION_BY_TYPE, SECTION_GROUPS, SECTION_TYPES } from "./storeSections";
import { ColourField, ImageField, ItemsField, LinkField, LinksField, SectionField, SelectField, TextField, Toggle } from "./StoreEditorFields";
import StoreAiDialog from "./StoreAiDialog";
import StoreCanvas from "./StoreCanvas";
import StoreCardDesigner from "./StoreCardDesigner";
import StoreDragLayer from "./StoreDragLayer";
import { DeviceSwitch, JumpTo, MenuButton, PlayPreview } from "./StoreEditorChrome";

const THEME_BY_ID = Object.fromEntries(THEMES.map((t) => [t.id, t]));
const EMPTY_CONTENT = { texts: {}, images: {}, hidden: [] };
/** Name of the theme customers see. */
export const liveThemeName = (settings) => settings?.storeThemeName || THEME_BY_ID[settings?.storeTheme?.id]?.name || "Default";
const ALL_HERO = ["eyebrow", "heading", "supportingText", "primaryButtonText", "secondaryButtonText", "desktopImage"];

/** Phones: the settings are a sheet under the canvas. Same width as in store-editor.css. */
function useCompact() {
  const [compact, setCompact] = useState(() => window.matchMedia("(max-width: 820px)").matches);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 820px)");
    const read = () => setCompact(query.matches);
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);
  return compact;
}

function move(items, from, to) {
  if (from === to || to < 0 || to >= items.length) return items;
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/**
 * Full-screen visual editor: all pages of the store on a canvas, showing the unsaved work, with the settings beside it.
 * open: {} changes the live theme, { draft: id } opens a theme that is not live, { create: "blank" | "ai" | theme id,
 * name } starts a new one. Must not change while the editor is open.
 */
export default function StoreEditor({ publicSlug, open: opened = {}, onClose }) {
  const start = opened.create || "";
  const [settings, setSettings] = useState(null);
  const [bootstrap, setBootstrap] = useState(null);
  const [slots, setSlots] = useState(null);
  const [values, setValues] = useState(null);
  const [saved, setSaved] = useState(""); // JSON of the last saved draft (or published store); "" for a theme never saved
  const [draft, setDraft] = useState(null); // { id, name } of a theme that is not the live one
  const [page, setPage] = useState("home"); // "home" or an id of STORE_PAGES
  const [panel, setPanel] = useState({ id: "home" });
  const compact = useCompact();
  const [device, setDevice] = useState(compact ? "phone" : "desktop");
  const [frameKey, setFrameKey] = useState(0);
  const [hand, setHand] = useState(false);
  const [play, setPlay] = useState(""); // id of the page shown at full size
  const [ai, setAi] = useState(start === "ai");
  const [cardMode, setCardMode] = useState(""); // "draw" or "code" while the product card designer is open
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState(null); // { tone, text }
  const [undoCount, setUndoCount] = useState(0);
  const undo = useRef([]);
  const lastEdit = useRef({ key: "", at: 0 });
  const canvas = useRef(null);
  const area = useRef(null);
  const reloadTimer = useRef(null);
  const dragLayer = useRef(null);
  const sectionList = useRef(null);

  useEffect(() => {
    let alive = true;
    const json = (url) =>
      fetch(url, { cache: "no-store" }).then((r) => {
        if (!r.ok) throw new Error("The store could not be loaded. Please try again.");
        return r.json();
      });
    Promise.all([api("settings"), json(`/api/v1/public/store/${encodeURIComponent(publicSlug)}/bootstrap`), json("/theme-runtime/theme-slots.json")])
      .then(([s, boot, slotData]) => {
        if (!alive) return;
        const own = storeDrafts(s.settings).find((d) => d.id === opened.draft);
        if (opened.draft && !own) throw new Error("This theme was deleted or published. Close the editor and look at your themes again.");
        const base = valuesFromSettings(own?.values || (start ? s.settings : s.settings?.storeDraft?.values || s.settings));
        const ready = THEME_BY_ID[start];
        setSettings(s.settings || {});
        setBootstrap(boot);
        setSlots(slotData);
        if (own) setDraft({ id: own.id, name: own.name });
        if (start) setDraft({ id: crypto.randomUUID(), name: opened.name || ready?.name || "New theme" });
        setSaved(start ? "" : JSON.stringify(base));
        setValues(start === "blank" ? blankValues(base) : ready ? { ...base, storeTheme: { id: ready.id, colors: { ...ready.palette } } } : base);
        if (start === "blank") setPanel({ id: "add" });
        if (start) setMessage({ tone: "ok", text: "This is a new theme. Your live store stays as it is until you publish." });
      })
      .catch((e) => alive && setMessage({ tone: "error", text: e.message }));
    return () => {
      alive = false;
    };
  }, [publicSlug]); // eslint-disable-line react-hooks/exhaustive-deps -- `opened` is fixed while the editor is open

  const dirty = Boolean(values) && JSON.stringify(values) !== saved;
  const hasDraft = Boolean(draft || settings?.storeDraft);
  const untouched = Boolean(draft) && saved === "" && !undoCount; // a new theme nobody has worked on
  const name = draft?.name || liveThemeName(settings);
  const theme = (values?.storeTheme && THEME_BY_ID[values.storeTheme.id]) || null;
  const themeSlots = theme && slots ? slots[theme.id] : null;
  const content = theme ? { ...EMPTY_CONTENT, ...values.themeContent[theme.id] } : EMPTY_CONTENT;
  const heroFields = themeSlots ? themeSlots.hero : ALL_HERO;

  // ---------------------------------------------------------------- live preview
  const preview = useMemo(() => {
    if (!values) return null;
    const design = theme ? themeDesign(theme, values.storeTheme.colors, values.storeDesign) : { css: "", fontHref: "" };
    return { store: previewStore(values), ...design };
  }, [values, theme]);

  useLayoutEffect(() => {
    window.__MM_PREVIEW__ = preview;
    canvas.current?.send({ type: "mm-update" });
  }, [preview]);
  useEffect(
    () => () => {
      delete window.__MM_PREVIEW__;
      clearTimeout(reloadTimer.current);
    },
    [],
  );

  const show = useCallback((kind, id, on = page) => canvas.current?.send({ type: "mm-show", kind, id }, on), [page]);

  useEffect(() => {
    const onMessage = (e) => {
      const from = e.origin === window.location.origin && canvas.current?.pageOf(e.source);
      if (from && e.data?.type === "mm-shown") canvas.current.reveal(from, Number(e.data.top) || 0, Number(e.data.height) || 0);
      if (!from || e.data?.type !== "mm-select") return;
      const { kind, id } = e.data;
      if (kind === "page") setPanel({ id: "home", focus: id });
      else if (kind === "section") setPanel({ id: "section", sectionId: id });
      else if (kind === "menu" || kind === "announcement") setPanel({ id: kind });
      else if (String(id).startsWith("hero.")) setPanel({ id: "hero" });
      else setPanel({ id: "theme-content", focus: id });
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Clicking something in the preview puts the cursor in its field.
  useEffect(() => {
    if (panel.focus) document.getElementById(`se-slot-${panel.focus}`)?.querySelector("input,textarea,select")?.focus();
  }, [panel]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // ---------------------------------------------------------------- editing
  /** `key` groups fast typing in one field into a single undo step. */
  const update = (patch, key = "") => {
    const now = Date.now();
    if (!key || lastEdit.current.key !== key || now - lastEdit.current.at > 1200) {
      undo.current = [...undo.current, values].slice(-50);
      setUndoCount(undo.current.length);
    }
    lastEdit.current = { key, at: now };
    setMessage(null);
    setValues((v) => ({ ...v, ...(typeof patch === "function" ? patch(v) : patch) }));
  };
  const reloadPreview = (delay = 0) => {
    clearTimeout(reloadTimer.current);
    reloadTimer.current = setTimeout(() => setFrameKey((k) => k + 1), delay);
  };
  const clearUndo = () => {
    undo.current = [];
    lastEdit.current = { key: "", at: 0 };
    setUndoCount(0);
  };
  const stepBack = () => {
    const previous = undo.current.pop();
    if (!previous) return;
    setUndoCount(undo.current.length);
    lastEdit.current = { key: "", at: 0 };
    setMessage(null);
    setValues(previous);
    reloadPreview();
  };
  const field = (key) => ({ value: values[key], onChange: (v) => update({ [key]: v }, key) });

  // Functional, so a photo that finishes uploading late does not undo edits made meanwhile.
  const setSections = (change, key) => update((v) => ({ homepageSections: change(v.homepageSections) }), key);
  const setContent = (change, key) =>
    update((v) => {
      const before = { ...EMPTY_CONTENT, ...v.themeContent[theme.id] };
      return { themeContent: { ...v.themeContent, [theme.id]: { ...before, ...change(before) } } };
    }, key);
  const setSlot = (bucket, slot, value) => {
    setContent((c) => {
      const next = { ...c[bucket] };
      if (value) next[slot.key] = value;
      else delete next[slot.key];
      return { [bucket]: next };
    }, `slot:${slot.key}`);
    if (slot.reload) reloadPreview(1000); // the theme's script reads these once, at start
  };

  function applyAi(result) {
    const { themeContent, ...rest } = result;
    const id = result.storeTheme.id;
    update((v) => ({ ...rest, themeContent: { ...v.themeContent, [id]: { ...EMPTY_CONTENT, ...v.themeContent[id], ...themeContent } } }));
    setAi(false);
    setPage("home");
    setPanel({ id: "home" });
    reloadPreview();
    setMessage({ tone: "ok", text: "Your AI design is ready. Read it through, change what you like, then publish." });
  }

  // ---------------------------------------------------------------- saving
  async function patchSettings(kind, patch, done) {
    setBusy(kind);
    setMessage(null);
    try {
      const data = await api("settings", { method: "PATCH", body: { settings: patch } });
      setSettings(data.settings);
      done(data.settings);
    } catch (e) {
      setMessage({ tone: "error", text: e.message });
    } finally {
      setBusy("");
    }
  }
  const saveDraft = () =>
    patchSettings("draft", draft ? draftPatch(settings, { ...draft, values }) : { storeDraft: { updatedAt: new Date().toISOString(), values } }, () => {
      setSaved(JSON.stringify(values));
      setMessage({ tone: "ok", text: "Saved. Customers still see the published store." });
    });
  const rename = () => {
    const next = window.prompt("Name of this theme", name)?.trim().slice(0, 60);
    if (!next || next === name) return;
    if (!draft) return patchSettings("rename", { storeThemeName: next }, () => {});
    setDraft({ ...draft, name: next });
    const kept = storeDrafts(settings).find((d) => d.id === draft.id);
    if (kept) patchSettings("rename", draftPatch(settings, { ...kept, name: next }), () => {});
  };
  const publish = () => {
    if (isBlankHome(values) && !window.confirm("Your home page is empty. Publish it anyway?")) return;
    if (draft) {
      if (!window.confirm(`Publish "${name}"? It replaces "${liveThemeName(settings)}" on your live store. You can go back under Earlier versions.`)) return;
      patchSettings("publish", goLivePatch(settings, { ...draft, values }), async (next) => {
        setSaved(JSON.stringify(values));
        setDraft(null);
        setMessage({ tone: "ok", text: "Published. Your store is live with this theme." });
        if (!next.storeCode?.live) return;
        // Publishing another theme is choosing the home page, so imported code makes way for it.
        try {
          setSettings((await api("store-code/live", { method: "POST", body: { upload: null } })).settings);
        } catch {
          setMessage({ tone: "error", text: "Published, but your home page is still the code you imported. Take it off in Online store → Themes." });
        }
      });
      return;
    }
    patchSettings("publish", publishPatch(settings, values), (next) => {
      setSaved(JSON.stringify(values));
      setMessage({
        tone: "ok",
        text: next.storeCode?.live
          ? "Published. Your home page is still the code you imported; take it off in Online store → Themes to show this one."
          : "Published. Your store is live with these changes.",
      });
    });
  };
  const discard = () => {
    if (draft) {
      if (!window.confirm(`Delete the theme "${name}"? This cannot be undone.`)) return;
      const left = storeDrafts(settings).filter((d) => d.id !== draft.id);
      if (left.length === storeDrafts(settings).length) return onClose(settings);
      return patchSettings("discard", { storeDrafts: left }, (next) => onClose(next));
    }
    if (!window.confirm("Throw away all unpublished changes and go back to the live store?")) return;
    const reset = (s) => {
      const live = valuesFromSettings(s);
      clearUndo();
      setValues(live);
      setSaved(JSON.stringify(live));
      setPanel({ id: "home" });
      reloadPreview();
    };
    if (hasDraft) patchSettings("discard", { storeDraft: null }, reset);
    else reset(settings);
  };
  const close = () => {
    if (dirty && !untouched && !window.confirm("You have unsaved changes. Close the editor without saving them?")) return;
    onClose(settings);
  };

  const boards = useMemo(() => {
    const store = `/store/${encodeURIComponent(publicSlug)}`;
    return [
      { id: "home", label: "Home page", scrolls: Boolean(theme), src: theme ? `/theme-runtime/${theme.id}/${encodeURIComponent(publicSlug)}?preview=1&base=${encodeURIComponent(store)}` : `${store}/preview` },
      ...STORE_PAGES.map((p) => ({ id: p.id, label: p.label, scrolls: false, src: `${store}/preview?page=${p.id}` })),
    ];
  }, [publicSlug, theme]);

  if (!values) {
    return createPortal(
      <div className="se se--loading" role="dialog" aria-modal="true" aria-label="Store editor">
        <p role="status">{message?.text || "Opening the store editor…"}</p>
        {message && (
          <button type="button" className="seBtn" onClick={() => onClose(settings)}>
            Close
          </button>
        )}
      </div>,
      document.body,
    );
  }

  const pageInfo = STORE_PAGE_BY_ID[page]; // undefined on the home page
  const pageValues = values.storePages[page] || {};
  const setPageField = (f, value) =>
    update((v) => {
      const next = { ...v.storePages[page] };
      if (value === "" || value === f.default) delete next[f.key];
      else next[f.key] = value;
      return { storePages: { ...v.storePages, [page]: next } };
    }, `page:${page}:${f.key}`);
  const choosePage = (id) => {
    if (id === page) return;
    setPage(id);
    setPanel({ id: "home" });
  };
  const pages = [
    ...(bootstrap.collections || []).map((c) => ({ href: `collections/${c.handle}`, title: `Collection: ${c.title}` })),
    ...(bootstrap.pages || []).map((p) => ({ href: `pages/${p.handle}`, title: p.title })),
  ];
  const sections = values.homepageSections;
  const section = panel.id === "section" ? sections.find((s) => s.id === panel.sectionId) : null;
  const open = (id, extra) => setPanel({ id, ...extra });
  const showsSections = !(themeSlots && !themeSlots.sections);
  const nameOf = (s) => s.heading || SECTION_BY_TYPE[s.type]?.label || "Section";
  const addSection = (type, before = null) => {
    const next = createSection(type);
    setSections((list) => placeSection(list, next, before));
    open("section", { sectionId: next.id });
    setTimeout(() => show("section", next.id), 80);
  };
  const moveSection = (from, to) => setSections((list) => move(list, from, to));
  const copySection = (s) => {
    const copy = { ...s, id: newSectionId() };
    setSections((list) => list.flatMap((x) => (x.id === s.id ? [x, copy] : [x])));
  };
  const deleteSection = (id) => setSections((list) => list.filter((x) => x.id !== id));
  const dropSection = (source, before) => {
    if (source.type) return addSection(source.type, before);
    const moved = sections.find((s) => s.id === source.id);
    if (moved && placeSection(sections, moved, before) !== sections) setSections((list) => placeSection(list, moved, before));
  };

  const cardKind = hasOwnCard(values.storeCard) ? values.storeCard.mode : "";
  const colours = theme ? { ...theme.palette, ...values.storeTheme.colors } : null;
  const panels = {
    theme: {
      title: "Theme & colours",
      body: () => (
        <>
          <div className="seThemes">
            {[null, ...THEMES].map((t) => {
              const active = (t?.id || null) === (theme?.id || null);
              return (
                <button
                  key={t?.id || "default"}
                  type="button"
                  className={active ? "is-active" : ""}
                  aria-pressed={active}
                  onClick={() => !active && update({ storeTheme: t ? { id: t.id, colors: { ...t.palette } } : null })}
                >
                  {t ? (
                    <img src={`/themes/${t.id}.jpg`} alt="" />
                  ) : (
                    <span className="seThemes__plain">
                      <LayoutTemplate size={22} />
                    </span>
                  )}
                  {t?.name || "Default"}
                </button>
              );
            })}
          </div>
          <h4>Colours</h4>
          {theme ? (
            <>
              <div className="sePalettes" role="group" aria-label="Ready colour sets">
                {[...BRAND_SETS, ...THEMES].map((t) => (
                  <button key={t.id} type="button" onClick={() => update((v) => ({ storeTheme: { ...v.storeTheme, colors: { ...t.palette } } }))} aria-label={`${t.name} colours`} title={`${t.name} colours`}>
                    {PALETTE_ROLES.map(({ key }) => (
                      <i key={key} style={{ background: t.palette[key] }} />
                    ))}
                  </button>
                ))}
              </div>
              {PALETTE_ROLES.map(({ key, label }) => (
                <ColourField
                  key={key}
                  label={label}
                  value={values.storeTheme.colors?.[key] || theme.palette[key]}
                  onChange={(hex) => update((v) => ({ storeTheme: { ...v.storeTheme, colors: { ...theme.palette, ...v.storeTheme.colors, [key]: hex } } }), `colour:${key}`)}
                />
              ))}
              {contrast(colours.text, colours.background) < 4.5 && <p className="seHint seHint--warn">Text and background are close in colour. Some customers may find it hard to read.</p>}
              <button type="button" className="seBtn" onClick={() => update((v) => ({ storeTheme: { ...v.storeTheme, colors: { ...theme.palette } } }))}>
                Use the theme&apos;s own colours
              </button>
            </>
          ) : (
            <ColourField label="Accent / buttons" {...field("accentColor")} />
          )}
        </>
      ),
    },
    fonts: {
      title: "Fonts & buttons",
      body: () => {
        const standard = { id: "", label: "Design default" };
        const set = (key) => ({ value: values.storeDesign[key], onChange: (v) => update((s) => ({ storeDesign: { ...s.storeDesign, [key]: v } })) });
        return (
          <>
            <SelectField label="Heading font" {...set("headingFont")} options={[standard, ...FONTS]} />
            <SelectField label="Text font" {...set("bodyFont")} options={[standard, ...FONTS]} />
            <SelectField label="Button shape" {...set("buttonShape")} options={[standard, ...BUTTON_SHAPES]} />
          </>
        );
      },
    },
    card: {
      title: "Product cards",
      body: () => (
        <>
          <p className="seHint">How one product looks in your product lists.</p>
          <div className="seKinds">
            <button type="button" aria-pressed={!cardKind} onClick={() => cardKind && update((v) => ({ storeCard: { ...v.storeCard, mode: "" } }))}>
              <b>Standard card</b>
              <span>Photo, name and price in your store colours</span>
            </button>
            <button type="button" aria-pressed={cardKind === "draw"} onClick={() => setCardMode("draw")}>
              <b>Draw my own</b>
              <span>Brush, shapes, colours and text, like in Paint</span>
            </button>
            <button type="button" aria-pressed={cardKind === "code"} onClick={() => setCardMode("code")}>
              <b>HTML code</b>
              <span>Paste or write the card&apos;s HTML and CSS</span>
            </button>
          </div>
          {theme && <p className="seHint">Used on the products page, in related products and in product sections. The product displays built into {theme.name} keep their own look.</p>}
        </>
      ),
    },
    menu: {
      title: "Menus",
      body: () => {
        const set = (key) => (links) => update((s) => ({ storeMenu: { ...s.storeMenu, [key]: links } }), `menu:${key}`);
        return (
          <>
            <LinksField
              title="Top menu"
              hint={themeSlots && !themeSlots.menu ? `${theme.name} has no top menu on its home page. These links show on your other pages.` : "Leave empty to use the design's own menu."}
              links={values.storeMenu.header}
              onChange={set("header")}
              pages={pages}
            />
            <LinksField
              title="Footer links"
              hint={themeSlots && !themeSlots.footer ? `${theme.name} has no footer on its home page. These links show on your other pages.` : "For policies, contact and about pages."}
              links={values.storeMenu.footer}
              onChange={set("footer")}
              pages={pages}
            />
          </>
        );
      },
    },
    announcement: {
      title: "Announcement bar",
      body: () => (
        <>
          <Toggle label="Show the bar" checked={values.announcementEnabled} onChange={(v) => update({ announcementEnabled: v })} />
          <TextField
            label="Messages"
            long
            value={values.announcements.map((a) => a.text).join("\n")}
            onChange={(v) => update({ announcements: v.split("\n").map((text) => ({ text })), announcementEnabled: Boolean(v.trim()) }, "announcements")}
            placeholder="New collection is here"
            hint={theme ? "One message per line." : "The default design shows the first line only."}
          />
        </>
      ),
    },
    hero: {
      title: "Top of the page",
      body: () => {
        const has = (f) => heroFields.includes(f);
        return (
          <>
            {!theme && <Toggle label="Show this part" checked={values.heroEnabled} onChange={(v) => update({ heroEnabled: v })} />}
            {has("eyebrow") && <TextField label="Small text" {...field("heroEyebrow")} />}
            {has("heading") && <TextField label="Headline" {...field("heroHeading")} hint={theme ? "Put *stars* around a word to highlight it." : undefined} />}
            {has("supportingText") && <TextField label="Text" long {...field("heroSupportingText")} />}
            {has("primaryButtonText") && (
              <>
                <TextField label="Button text" {...field("heroPrimaryButtonText")} />
                <LinkField label="Button link" {...field("heroPrimaryButtonLink")} pages={pages} />
              </>
            )}
            {has("secondaryButtonText") && (
              <>
                <TextField label="Second button text" {...field("heroSecondaryButtonText")} />
                <LinkField label="Second button link" {...field("heroSecondaryButtonLink")} pages={pages} />
              </>
            )}
            {has("desktopImage") ? <ImageField label="Image" {...field("heroDesktopImage")} /> : <p className="seHint">{theme.name} has no banner image here.</p>}
            {!theme && (
              <>
                <SelectField
                  label="Text position"
                  {...field("heroTextAlignment")}
                  options={[
                    { id: "left", label: "Left" },
                    { id: "center", label: "Centre" },
                  ]}
                />
                <label className="seField">
                  <span>Darken image: {values.heroOverlayIntensity}%</span>
                  <input type="range" min={0} max={75} value={values.heroOverlayIntensity} onChange={(e) => update({ heroOverlayIntensity: Number(e.target.value) }, "overlay")} />
                </label>
              </>
            )}
            {theme && <p className="seHint">Empty fields show the theme&apos;s own text.</p>}
          </>
        );
      },
    },
    "theme-content": theme && {
      title: `${theme.name}: texts & photos`,
      body: () => (
        <>
          {themeSlots.blocks.length > 0 && <h4>Parts of the theme</h4>}
          {themeSlots.blocks.map((b) => (
            <Toggle
              key={b.key}
              label={b.label}
              checked={!content.hidden.includes(b.key)}
              onChange={(on) => {
                setContent((c) => ({ hidden: on ? c.hidden.filter((k) => k !== b.key) : [...c.hidden, b.key] }));
                reloadPreview(); // scroll animations measure the page at start
              }}
            />
          ))}
          <h4>Texts</h4>
          <p className="seHint">Grey text is the theme&apos;s own. Write over it to replace it. In titles, *stars* highlight a word.</p>
          {themeSlots.texts.map((s) => (
            <div key={s.key} id={`se-slot-${s.key}`} onFocus={() => show("slot", s.key)}>
              <TextField label={s.label} long={s.default.length > 50} value={content.texts[s.key]} placeholder={s.default} onChange={(v) => setSlot("texts", s, v)} />
            </div>
          ))}
          {themeSlots.images.length > 0 && <h4>Photos</h4>}
          {themeSlots.images.map((s) => (
            <div key={s.key} id={`se-slot-${s.key}`} onFocus={() => show("slot", s.key)}>
              <ImageField label={s.label} value={content.images[s.key] || ""} onChange={(v) => setSlot("images", s, v)} />
            </div>
          ))}
        </>
      ),
    },
    add: {
      title: "Add a section",
      body: () => (
        <div className="seAdd">
          <p className="seHint">Drag a part onto the page, or click it to add it at the end.</p>
          {SECTION_GROUPS.map((group) => (
            <div key={group} className="seAdd__group">
              <h4>{group}</h4>
              {SECTION_TYPES.filter((t) => t.group === group).map((t) => (
                <button
                  key={t.type}
                  type="button"
                  onPointerDown={(e) => dragLayer.current.start(e, { type: t.type }, t.label)}
                  onClick={() => addSection(t.type)}
                >
                  <GripVertical size={14} className="seGrip" aria-hidden="true" />
                  <b>{t.label}</b>
                  <span>{t.desc}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      ),
    },
    section: section && {
      title: SECTION_BY_TYPE[section.type]?.label || "Section",
      body: () => {
        const type = SECTION_BY_TYPE[section.type];
        if (!type) return <p className="seHint">This section type is no longer supported. You can delete it from the list.</p>;
        const set = (key, v) => setSections((list) => list.map((s) => (s.id === section.id ? { ...s, [key]: v } : s)), `${section.id}:${key}`);
        return (
          <>
            {type.fields.map((f) => (
              <SectionField key={f.key} field={f} value={section[f.key]} onChange={(v) => set(f.key, v)} pages={pages} collections={bootstrap.collections} />
            ))}
            {type.items && (!type.items.when || type.items.when(section)) && (
              <ItemsField config={type.items} items={Array.isArray(section.items) ? section.items : []} onChange={(items) => set("items", items)} pages={pages} />
            )}
          </>
        );
      },
    },
  };
  const current = panels[panel.id];

  const nav = [
    { id: "theme", label: "Theme & colours", note: theme?.name || "Default", icon: Palette },
    { id: "fonts", label: "Fonts & buttons", icon: Type },
    { id: "card", label: "Product cards", note: { draw: "Drawn", code: "HTML" }[cardKind] || "Standard", icon: IdCard },
    { id: "menu", label: "Menus", icon: Link2 },
    { id: "announcement", label: "Announcement bar", note: values.announcementEnabled ? "On" : "Off", icon: Megaphone },
    ...(pageInfo ? [] : [{ id: "hero", label: "Top of the page", icon: ImageIcon }]),
    ...(theme && !pageInfo ? [{ id: "theme-content", label: "Theme texts & photos", icon: LayoutTemplate }] : []),
  ];

  const targets = [
    ...boards.map((p) => ({
      id: `page:${p.id}`,
      label: p.label,
      note: "Page",
      go: () => {
        choosePage(p.id);
        canvas.current.go(p.id);
      },
    })),
    ...[...nav, ...(showsSections ? [{ id: "add", label: "Add a section" }] : [])].map((n) => ({
      id: `set:${n.id}`,
      label: n.label,
      note: "Setting",
      go: () => {
        if (n.id === "add") setPage("home");
        open(n.id);
      },
    })),
    ...(showsSections ? sections : []).map((x) => ({
      id: `section:${x.id}`,
      label: nameOf(x),
      note: `Section: ${SECTION_BY_TYPE[x.type]?.label || "Other"}`,
      go: () => {
        setPage("home");
        open("section", { sectionId: x.id });
        show("section", x.id, "home");
      },
    })),
  ];

  return createPortal(
    <div className="se" role="dialog" aria-modal="true" aria-label="Store editor">
      <StoreCanvas
        ref={canvas}
        pages={boards}
        active={page}
        device={device}
        hand={hand}
        compact={compact}
        frameKey={frameKey}
        area={area}
        onChoose={choosePage}
        onPlay={setPlay}
        onLoaded={(id) => id === "home" && dragLayer.current?.attach()}
      />
      <div className="seArea" ref={area} aria-hidden="true" />

      <header className="seTop">
        <div className="sePill">
          <button type="button" className="seIcon" onClick={close} aria-label="Close editor" title="Back to your themes">
            <ArrowLeft size={17} />
          </button>
        </div>
        <div className="sePill seTop__theme">
          <MenuButton
            className="seTop__name"
            label={`Theme: ${name}`}
            items={[
              { label: "Rename", icon: PencilLine, onClick: rename },
              { label: "Reload preview", icon: RotateCw, onClick: () => reloadPreview() },
              draft
                ? { label: "Delete theme", icon: Trash2, danger: true, onClick: discard }
                : { label: "Discard changes", icon: Trash2, danger: true, disabled: !dirty && !hasDraft, onClick: discard },
            ]}
          >
            <i className={draft || dirty || hasDraft ? "is-draft" : ""} /> <b>{name}</b>
            <small>{dirty ? "Not saved" : draft ? "Draft" : hasDraft ? "Saved, not live" : "Live"}</small>
            <ChevronDown size={14} />
          </MenuButton>
        </div>
        <div className="sePill seTools" role="group" aria-label="Mouse tool">
          <button type="button" className="seIcon" aria-pressed={!hand} onClick={() => setHand(false)} aria-label="Select and edit" title="Select and edit">
            <MousePointer2 size={16} />
          </button>
          <button type="button" className="seIcon" aria-pressed={hand} onClick={() => setHand(true)} aria-label="Move the canvas" title="Move the canvas">
            <Hand size={16} />
          </button>
        </div>
        <JumpTo targets={targets} />
        <div className="sePill">
          <button type="button" className="seIcon" onClick={stepBack} disabled={!undoCount} aria-label="Undo" title="Undo">
            <Undo2 size={16} />
          </button>
          <DeviceSwitch device={device} onChange={setDevice} />
          <button type="button" className="seIcon" onClick={() => setPlay(page)} aria-label="Full preview" title="Full preview">
            <Play size={15} fill="currentColor" strokeWidth={0} />
          </button>
        </div>
        <div className="seTop__end">
          <button type="button" className="seBtn seBtn--pill" onClick={saveDraft} disabled={!dirty || Boolean(busy)}>
            {busy === "draft" ? "Saving…" : "Save"}
          </button>
          <button type="button" className="seBtn seBtn--pill seBtn--dark" onClick={publish} disabled={(!dirty && !hasDraft) || Boolean(busy)}>
            {busy === "publish" ? "Publishing…" : "Publish"}
          </button>
        </div>
      </header>

      <aside className="seSide" aria-label="Settings">
        {message && (
          <div className={message.tone === "error" ? "seWarn" : "seOk"} role={message.tone === "error" ? "alert" : "status"}>
            {message.text}
          </div>
        )}
        {current ? (
          <>
            <div className="seSide__head">
              <button type="button" className="seIcon" onClick={() => open("home")} aria-label="Back">
                <ArrowLeft size={16} />
              </button>
              <h3>{current.title}</h3>
            </div>
            <div className="seSide__body" key={`${panel.id}:${panel.sectionId || ""}`}>
              {current.body()}
            </div>
          </>
        ) : (
          <div className="seSide__body" key={page}>
            {pageInfo ? (
              <>
                <h3>{pageInfo.label}</h3>
                {pageInfo.fields.map((f) => (
                  <div key={f.key} id={`se-slot-${f.key}`} onFocus={() => show("page", f.key)}>
                    {f.kind === "toggle" ? (
                      <Toggle label={f.label} checked={pageValues[f.key] ?? f.default} onChange={(v) => setPageField(f, v)} />
                    ) : f.kind === "choice" ? (
                      <SelectField label={f.label} value={pageValues[f.key] || f.default} options={f.options} onChange={(v) => setPageField(f, v)} />
                    ) : (
                      <TextField label={f.label} long={f.long} hint={f.hint} maxLength={1000} value={pageValues[f.key]} placeholder={f.default} onChange={(v) => setPageField(f, v)} />
                    )}
                  </div>
                ))}
                {(page === "cart" || page === "checkout" || page === "thanks") && <p className="seHint">The preview shows sample items. No order is placed from here.</p>}
                <h4>Whole store</h4>
              </>
            ) : (
              <button type="button" className="seAi" onClick={() => setAi(true)}>
                <Sparkles size={16} /> Build my store with AI
              </button>
            )}
            <nav className="seNav" aria-label="Store settings">
              {nav.map(({ id, label, note, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    open(id);
                    if (id === "hero") show("slot", "hero.heading");
                  }}
                >
                  <Icon size={16} /> <span>{label}</span> {note && <small>{note}</small>} <ChevronRight size={14} />
                </button>
              ))}
            </nav>
            {!pageInfo && <h4>Your sections</h4>}
            {pageInfo ? null : !showsSections ? (
              <p className="seHint">{theme.name} is one full-screen 3D room, so sections are not shown on it. They are kept for when you switch theme.</p>
            ) : (
              <>
                {!sections.length && <p className="seHint">Add a banner, product grid, text or questions to your home page.</p>}
                <ul className="seSections" ref={sectionList}>
                  {sections.map((s, i) => {
                    const name = nameOf(s);
                    return (
                      <li
                        key={s.id}
                        data-id={s.id}
                        className={s.visible === false ? "is-off" : ""}
                        onPointerDown={(e) => dragLayer.current.start(e, { id: s.id }, name)}
                      >
                        <GripVertical size={14} className="seGrip" aria-hidden="true" />
                        <button
                          type="button"
                          className="seSections__name"
                          onClick={() => {
                            open("section", { sectionId: s.id });
                            show("section", s.id);
                          }}
                        >
                          <b>{name}</b>
                          <small>{SECTION_BY_TYPE[s.type]?.label}</small>
                        </button>
                        <span className="seSections__tools">
                          <button type="button" className="seIcon" disabled={i === 0} onClick={() => moveSection(i, i - 1)} aria-label={`Move up: ${name}`}>
                            <ArrowUp size={14} />
                          </button>
                          <button type="button" className="seIcon" disabled={i === sections.length - 1} onClick={() => moveSection(i, i + 1)} aria-label={`Move down: ${name}`}>
                            <ArrowDown size={14} />
                          </button>
                          <button
                            type="button"
                            className="seIcon"
                            onClick={() => setSections((list) => list.map((x) => (x.id === s.id ? { ...x, visible: x.visible === false } : x)))}
                            aria-label={`${s.visible === false ? "Show" : "Hide"}: ${name}`}
                          >
                            {s.visible === false ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                          <button
                            type="button"
                            className="seIcon"
                            onClick={() => copySection(s)}
                            aria-label={`Duplicate: ${name}`}
                          >
                            <Copy size={14} />
                          </button>
                          <button type="button" className="seIcon" onClick={() => deleteSection(s.id)} aria-label={`Delete: ${name}`}>
                            <Trash2 size={14} />
                          </button>
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <button type="button" className="seBtn seBtn--wide" onClick={() => open("add")}>
                  <Plus size={14} /> Add section
                </button>
                {!theme && !sections.some((s) => s.type === "featured_products" && s.visible !== false) && (
                  <Toggle label="All products and blog posts at the end" checked={values.homeAuto} onChange={(v) => update({ homeAuto: v })} />
                )}
              </>
            )}
          </div>
        )}
      </aside>

      <StoreDragLayer
        ref={dragLayer}
        frame={() => canvas.current?.frame("home") || null}
        area={area}
        onPan={(dy) => canvas.current.pan(dy)}
        list={sectionList}
        enabled={!pageInfo && showsSections && !hand}
        sections={sections}
        nameOf={nameOf}
        onDrop={dropSection}
        onMove={moveSection}
        onCopy={copySection}
        onDelete={deleteSection}
      />

      {play && <PlayPreview pages={boards} start={play} device={device} onClose={() => setPlay("")} />}
      {cardMode && (
        <StoreCardDesigner
          card={values.storeCard}
          mode={cardMode}
          products={bootstrap.products || []}
          currency={bootstrap.store?.currencyCode}
          onSave={(storeCard) => {
            update({ storeCard });
            setCardMode("");
            choosePage("products");
            setPanel({ id: "card" });
            canvas.current.go("products");
          }}
          onClose={() => setCardMode("")}
        />
      )}
      {ai && <StoreAiDialog bootstrap={bootstrap} slots={slots} currentTheme={theme?.id || ""} onResult={applyAi} onClose={() => setAi(false)} />}
    </div>,
    document.body,
  );
}
