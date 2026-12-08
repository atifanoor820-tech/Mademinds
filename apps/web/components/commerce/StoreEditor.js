"use client";

import "../../app/store-editor.css";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Image as ImageIcon,
  LayoutTemplate,
  Link2,
  Megaphone,
  Monitor,
  Palette,
  Plus,
  RotateCw,
  Smartphone,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { BUTTON_SHAPES, FONTS, themeDesign } from "../../lib/storeDesign";
import { blankValues, isBlankHome, previewStore, publishPatch, valuesFromSettings } from "../../lib/storeDraft";
import { STORE_PAGE_BY_ID, STORE_PAGES } from "../../lib/storePages";
import { PALETTE_ROLES, THEMES } from "../landing/themesData";
import { api } from "./commerceUi";
import { createSection, newSectionId, placeSection, SECTION_BY_TYPE, SECTION_GROUPS, SECTION_TYPES } from "./storeSections";
import { ColourField, ImageField, ItemsField, LinkField, LinksField, SectionField, SelectField, TextField, Toggle } from "./StoreEditorFields";
import StoreAiDialog from "./StoreAiDialog";
import StoreDragLayer from "./StoreDragLayer";

const THEME_BY_ID = Object.fromEntries(THEMES.map((t) => [t.id, t]));
const EMPTY_CONTENT = { texts: {}, images: {}, hidden: [] };
const ALL_HERO = ["eyebrow", "heading", "supportingText", "primaryButtonText", "secondaryButtonText", "desktopImage"];

function move(items, from, to) {
  if (from === to || to < 0 || to >= items.length) return items;
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** Full-screen visual editor: settings on the left, the real storefront with the unsaved draft on the right. start: "", "ai" or "blank". */
export default function StoreEditor({ publicSlug, start = "", onClose }) {
  const [settings, setSettings] = useState(null);
  const [bootstrap, setBootstrap] = useState(null);
  const [slots, setSlots] = useState(null);
  const [values, setValues] = useState(null);
  const [saved, setSaved] = useState(""); // JSON of the last saved draft (or published store)
  const [page, setPage] = useState("home"); // "home" or an id of STORE_PAGES
  const [panel, setPanel] = useState({ id: "home" });
  const [device, setDevice] = useState("desktop");
  const [frameKey, setFrameKey] = useState(0);
  const [ai, setAi] = useState(start === "ai");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState(null); // { tone, text }
  const [undoCount, setUndoCount] = useState(0);
  const undo = useRef([]);
  const lastEdit = useRef({ key: "", at: 0 });
  const frame = useRef(null);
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
        const opened = valuesFromSettings(s.settings?.storeDraft?.values || s.settings);
        setSettings(s.settings || {});
        setBootstrap(boot);
        setSlots(slotData);
        setSaved(JSON.stringify(opened));
        if (start === "blank") {
          undo.current = [opened];
          setUndoCount(1);
          setValues(blankValues(opened));
          setPanel({ id: "add" });
          setMessage({ tone: "ok", text: "This is your blank page. Your live store stays as it is until you publish." });
        } else setValues(opened);
      })
      .catch((e) => alive && setMessage({ tone: "error", text: e.message }));
    return () => {
      alive = false;
    };
  }, [publicSlug, start]);

  const dirty = Boolean(values) && JSON.stringify(values) !== saved;
  const hasDraft = Boolean(settings?.storeDraft);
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
    frame.current?.contentWindow?.postMessage({ type: "mm-update" }, window.location.origin);
  }, [preview]);
  useEffect(
    () => () => {
      delete window.__MM_PREVIEW__;
      clearTimeout(reloadTimer.current);
    },
    [],
  );

  const show = useCallback((kind, id) => {
    frame.current?.contentWindow?.postMessage({ type: "mm-show", kind, id }, window.location.origin);
  }, []);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow || e.data?.type !== "mm-select") return;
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
    patchSettings("draft", { storeDraft: { updatedAt: new Date().toISOString(), values } }, () => {
      setSaved(JSON.stringify(values));
      setMessage({ tone: "ok", text: "Draft saved. Customers still see the published store." });
    });
  const publish = () => {
    if (isBlankHome(values) && !window.confirm("Your home page is empty. Publish it anyway?")) return;
    patchSettings("publish", publishPatch(settings, values), (next) => {
      setSaved(JSON.stringify(values));
      setMessage({
        tone: "ok",
        text: next.storeCode?.live
          ? "Published. Your home page is still the code you uploaded; switch that off in Online store → Design to show this one."
          : "Published. Your store is live with these changes.",
      });
    });
  };
  const discard = () => {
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
    if (dirty && !window.confirm("You have unsaved changes. Close the editor without saving them?")) return;
    onClose(settings);
  };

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

  const base = `/store/${encodeURIComponent(publicSlug)}`;
  const pageInfo = STORE_PAGE_BY_ID[page]; // undefined on the home page
  const pageValues = values.storePages[page] || {};
  const setPageField = (f, value) =>
    update((v) => {
      const next = { ...v.storePages[page] };
      if (value === "" || value === f.default) delete next[f.key];
      else next[f.key] = value;
      return { storePages: { ...v.storePages, [page]: next } };
    }, `page:${page}:${f.key}`);
  const src = pageInfo ? `${base}/preview?page=${page}` : theme ? `/theme-runtime/${theme.id}/${encodeURIComponent(publicSlug)}?preview=1&base=${encodeURIComponent(base)}` : `${base}/preview`;
  const pages = [
    ...(bootstrap.collections || []).map((c) => ({ href: `collections/${c.handle}`, title: `Collection: ${c.title}` })),
    ...(bootstrap.pages || []).map((p) => ({ href: `pages/${p.handle}`, title: p.title })),
  ];
  const sections = values.homepageSections;
  const section = panel.id === "section" ? sections.find((s) => s.id === panel.sectionId) : null;
  const open = (id, extra) => setPanel({ id, ...extra });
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
              {PALETTE_ROLES.map(({ key, label }) => (
                <ColourField
                  key={key}
                  label={label}
                  value={values.storeTheme.colors?.[key] || theme.palette[key]}
                  onChange={(hex) => update((v) => ({ storeTheme: { ...v.storeTheme, colors: { ...theme.palette, ...v.storeTheme.colors, [key]: hex } } }), `colour:${key}`)}
                />
              ))}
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
            <div key={s.key} id={`se-slot-${s.key}`}>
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
    { id: "menu", label: "Menus", icon: Link2 },
    { id: "announcement", label: "Announcement bar", note: values.announcementEnabled ? "On" : "Off", icon: Megaphone },
    ...(pageInfo ? [] : [{ id: "hero", label: "Top of the page", icon: ImageIcon }]),
    ...(theme && !pageInfo ? [{ id: "theme-content", label: "Theme texts & photos", icon: LayoutTemplate }] : []),
  ];

  return createPortal(
    <div className="se" role="dialog" aria-modal="true" aria-label="Store editor">
      <header className="seTop">
        <button type="button" className="seIcon" onClick={close} aria-label="Close editor">
          <X size={18} />
        </button>
        <b className="seTop__name">{bootstrap.store.branding?.brandName || bootstrap.store.name}</b>
        <span className="seTop__state">{dirty ? "Unsaved changes" : hasDraft ? "Draft, not published" : "Live"}</span>
        <div className="seTop__mid">
          <select
            className="seInput seTop__page"
            aria-label="Page to edit"
            value={page}
            onChange={(e) => {
              setPage(e.target.value);
              setPanel({ id: "home" });
            }}
          >
            <option value="home">Home page</option>
            {STORE_PAGES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <button type="button" className="seIcon" onClick={stepBack} disabled={!undoCount} aria-label="Undo">
            <Undo2 size={16} />
          </button>
          <button type="button" className="seIcon" onClick={() => reloadPreview()} aria-label="Reload preview">
            <RotateCw size={16} />
          </button>
          <div className="seDevices" role="group" aria-label="Preview size">
            <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")} aria-label="Computer">
              <Monitor size={16} />
            </button>
            <button type="button" aria-pressed={device === "phone"} onClick={() => setDevice("phone")} aria-label="Phone">
              <Smartphone size={16} />
            </button>
          </div>
        </div>
        <div className="seTop__end">
          {(dirty || hasDraft) && (
            <button type="button" className="seBtn" onClick={discard} disabled={Boolean(busy)}>
              Discard
            </button>
          )}
          <button type="button" className="seBtn" onClick={saveDraft} disabled={!dirty || Boolean(busy)}>
            {busy === "draft" ? "Saving…" : "Save draft"}
          </button>
          <button type="button" className="shopifyBtnPrimary" onClick={publish} disabled={(!dirty && !hasDraft) || Boolean(busy)}>
            {busy === "publish" ? "Publishing…" : "Publish"}
          </button>
        </div>
      </header>

      <aside className="seSide">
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
            {pageInfo ? null : themeSlots && !themeSlots.sections ? (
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

      <main className={`seStage seStage--${device}`}>
        <iframe key={`${src}:${frameKey}`} ref={frame} src={src} title="Store preview" onLoad={() => dragLayer.current?.attach()} />
      </main>
      <StoreDragLayer
        ref={dragLayer}
        frame={frame}
        list={sectionList}
        enabled={!pageInfo && !(themeSlots && !themeSlots.sections)}
        sections={sections}
        nameOf={nameOf}
        onDrop={dropSection}
        onMove={moveSection}
        onCopy={copySection}
        onDelete={deleteSection}
      />

      {ai && <StoreAiDialog bootstrap={bootstrap} slots={slots} currentTheme={theme?.id || ""} onResult={applyAi} onClose={() => setAi(false)} />}
    </div>,
    document.body,
  );
}
