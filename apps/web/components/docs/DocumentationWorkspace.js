"use client";

import "../../app/docs.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  ExternalLink,
  Info,
  KeyRound,
  Menu,
  Play,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { apiFetch, extractApiError } from "../../lib/apiClient";
import { useTenant } from "../../lib/tenantContext";
import { buildDocsChapters } from "./docsContent";

function CodeBlockCard({ tabs = [], title = "" }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const safeTabs = Array.isArray(tabs) && tabs.length > 0 ? tabs : [];
  const current = safeTabs[Math.min(activeIdx, safeTabs.length - 1)] || { label: "Code", code: "" };

  function handleCopy() {
    if (!current.code) return;
    navigator.clipboard?.writeText(current.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  if (!safeTabs.length) return null;

  return (
    <div className="cosDocsCodeCard">
      <div className="cosDocsCodeHeader">
        {safeTabs.length > 1 ? (
          <div className="cosDocsCodeTabs" role="tablist">
            {safeTabs.map((t, idx) => (
              <button
                key={t.label}
                type="button"
                role="tab"
                aria-selected={idx === activeIdx}
                className={`cosDocsCodeTab ${idx === activeIdx ? "isActive" : ""}`}
                onClick={() => setActiveIdx(idx)}
              >
                {t.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="cosDocsCodeTitle">{title || current.label}</span>
        )}

        <button type="button" className="cosDocsCopyBtn" onClick={handleCopy}>
          {copied ? <Check size={12} color="#b1bfab" /> : <Copy size={12} />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="cosDocsPre">
        <code>{current.code}</code>
      </pre>
    </div>
  );
}

export default function DocumentationWorkspace({ embedded = false, initialChapter = "introduction", variant = "default" }) {
  const isLanding = variant === "landing";
  const tenant = useTenant();
  const isAuthed = Boolean(tenant?.authenticated);

  const [activeChapterId, setActiveChapterId] = useState(initialChapter || "introduction");
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [copiedKeyId, setCopiedKeyId] = useState("");

  // Auto-personalized live store credentials when logged in
  const [liveStoreInfo, setLiveStoreInfo] = useState(null);
  const [sampleSku, setSampleSku] = useState("EMR-LAWN-01");
  const [liveTest, setLiveTest] = useState({ running: false, status: "idle", summary: "" });

  const searchInputRef = useRef(null);
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  // Sync URL hash (?chapter=...) when standalone
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const ch = sp.get("chapter") || window.location.hash.replace(/^#/, "");
    if (ch) setActiveChapterId(ch);
  }, []);

  // Load live Storefront Key & SKU when signed in
  useEffect(() => {
    if (!isAuthed) return;
    let cancelled = false;
    (async () => {
      try {
        const [infoRes, catRes] = await Promise.all([
          apiFetch("/api/v1/storefront/info", { cache: "no-store" }),
          apiFetch("/api/v1/catalog", { cache: "no-store" }),
        ]);
        if (cancelled) return;
        if (infoRes.ok) {
          const j = await infoRes.json().catch(() => ({}));
          if (j?.storefront) setLiveStoreInfo(j.storefront);
        }
        if (catRes.ok) {
          const c = await catRes.json().catch(() => ({}));
          const first = c?.products?.[0];
          if (first) {
            const sku = first.variants?.[0]?.sku || first.sku || first.slug || first.id;
            if (sku) setSampleSku(sku);
          }
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthed, tenant?.activeStore?.id, tenant?.activeWorkspace?.id]);

  // Keyboard shortcut "/" to focus search
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const chapters = useMemo(
    () =>
      buildDocsChapters({
        baseUrl,
        storefrontKey: liveStoreInfo?.storefrontAccessKey || liveStoreInfo?.publicSlug || "cos_sfk_YOUR_STOREFRONT_KEY",
        storeSlug: liveStoreInfo?.publicSlug || tenant?.activeStore?.slug || "your-store-slug",
        storeId: liveStoreInfo?.storeId || tenant?.activeStore?.id || "00000000-0000-0000-0000-000000000000",
        sampleSku,
        storeName: liveStoreInfo?.storeName || tenant?.activeStore?.name || tenant?.activeWorkspace?.name || "Your Brand Store",
        currency: liveStoreInfo?.currencyCode || tenant?.activeStore?.currencyCode || tenant?.activeWorkspace?.defaultCurrency || "PKR",
      }),
    [
      baseUrl,
      liveStoreInfo,
      sampleSku,
      tenant?.activeStore?.slug,
      tenant?.activeStore?.id,
      tenant?.activeStore?.name,
      tenant?.activeStore?.currencyCode,
      tenant?.activeWorkspace?.name,
      tenant?.activeWorkspace?.defaultCurrency,
    ],
  );

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return chapters;
    return chapters.filter((ch) => {
      if (ch.title.toLowerCase().includes(q) || ch.lead.toLowerCase().includes(q) || ch.group.toLowerCase().includes(q)) {
        return true;
      }
      return ch.sections.some(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          (s.paragraphs || []).some((p) => p.toLowerCase().includes(q)) ||
          (s.steps || []).some((st) => st.title.toLowerCase().includes(q) || st.desc.toLowerCase().includes(q)) ||
          (s.bullets || []).some((b) =>
            typeof b === "string"
              ? b.toLowerCase().includes(q)
              : b.label.toLowerCase().includes(q) || b.text.toLowerCase().includes(q),
          ),
      );
    });
  }, [chapters, searchQuery]);

  const groupedNav = useMemo(() => {
    const map = new Map();
    for (const ch of filteredChapters) {
      if (!map.has(ch.group)) map.set(ch.group, []);
      map.get(ch.group).push(ch);
    }
    return Array.from(map.entries());
  }, [filteredChapters]);

  const activeIndex = Math.max(
    0,
    chapters.findIndex((c) => c.id === activeChapterId),
  );
  const currentChapter = chapters[activeIndex] || chapters[0];
  const prevChapter = activeIndex > 0 ? chapters[activeIndex - 1] : null;
  const nextChapter = activeIndex < chapters.length - 1 ? chapters[activeIndex + 1] : null;

  const selectChapter = useCallback(
    (id) => {
      setActiveChapterId(id);
      setMobileNavOpen(false);
      if (typeof window !== "undefined" && !embedded) {
        const url = new URL(window.location.href);
        url.searchParams.set("chapter", id);
        window.history.replaceState({}, "", url.toString());
        const anchor = isLanding ? document.getElementById("docs") : null;
        window.scrollTo({ top: anchor ? anchor.getBoundingClientRect().top + window.scrollY - 24 : 0, behavior: "smooth" });
      }
    },
    [embedded, isLanding],
  );

  function copyQuickValue(id, val) {
    if (!val) return;
    navigator.clipboard?.writeText(val);
    setCopiedKeyId(id);
    setTimeout(() => setCopiedKeyId(""), 1800);
  }

  async function runLivePing() {
    const keyToTest = liveStoreInfo?.storefrontAccessKey || liveStoreInfo?.publicSlug || "";
    if (!keyToTest) {
      setLiveTest({
        running: false,
        status: "error",
        summary: "Sign in to your workspace first to test your live Storefront Key.",
      });
      return;
    }
    setLiveTest({ running: true, status: "idle", summary: "" });
    const t0 = performance.now();
    try {
      const res = await fetch(`${baseUrl}/api/v1/public/connect`, {
        headers: { "X-Storefront-Key": keyToTest },
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      const ms = Math.max(1, Math.round(performance.now() - t0));
      if (!res.ok) throw new Error(extractApiError(data, `HTTP ${res.status}`));
      setLiveTest({
        running: false,
        status: "ok",
        summary: `200 OK (${ms}ms) · "${data.store?.name}" · ${(data.products || []).length} active products`,
      });
    } catch (err) {
      setLiveTest({
        running: false,
        status: "error",
        summary: err?.message || "Connection test failed.",
      });
    }
  }

  return (
    <div className={`cosDocsRoot ${embedded ? "isEmbedded" : ""} ${isLanding ? "isLanding" : ""}`}>
      {/* Sticky Documentation Topbar */}
      <header className="cosDocsHeader">
        <div className="cosDocsBrandRow">
          <button
            type="button"
            className="cosDocsMobileToggle"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-label="Toggle documentation menu"
          >
            {mobileNavOpen ? <X size={16} /> : <Menu size={16} />}
          </button>

          {isLanding ? (
            <div className="cosDocsBrandLink">
              <span className="cosDocsBrandLogo">
                <BookOpen size={15} />
              </span>
              <span>API Reference</span>
            </div>
          ) : embedded ? (
            <div className="cosDocsBrandLink">
              <span className="cosDocsBrandLogo">
                <BookOpen size={15} />
              </span>
              <span>Developer &amp; Platform Docs</span>
            </div>
          ) : (
            <Link href="/" className="cosDocsBrandLink">
              <span className="cosDocsBrandLogo">
                <BookOpen size={15} />
              </span>
              <span>MadeMinds Docs</span>
            </Link>
          )}
          <span className="cosDocsBadge">v2.0 API</span>
        </div>

        <div className="cosDocsSearchWrap">
          <Search size={14} className="cosDocsSearchIcon" />
          <input
            ref={searchInputRef}
            type="search"
            className="cosDocsSearchInput"
            placeholder="Search installation, endpoints, variants, checkout, webhooks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <span className="cosDocsSearchKbd">/</span>
        </div>

        <div className="cosDocsHeaderActions">
          {isLanding ? null : embedded ? (
            <a href="/docs" target="_blank" rel="noreferrer" className="cosDocsHeaderBtn">
              <ExternalLink size={13} />
              <span>Full Page</span>
            </a>
          ) : isAuthed ? (
            <Link href="/workspace" className="cosDocsHeaderBtn isPrimary">
              <span>Admin Workspace</span>
              <ArrowRight size={13} />
            </Link>
          ) : (
            <>
              <Link href="/login" className="cosDocsHeaderBtn">
                Log in
              </Link>
              <Link href="/signup" className="cosDocsHeaderBtn isPrimary">
                Start Free
              </Link>
            </>
          )}
        </div>
      </header>

      {/* 3-Column Documentation Layout */}
      <div className="cosDocsLayout">
        {/* Left Navigation Sidebar */}
        <aside className={`cosDocsSidebar ${mobileNavOpen ? "isOpen" : ""}`} aria-label="Documentation chapters">
          {groupedNav.length === 0 ? (
            <div style={{ padding: "14px 10px", fontSize: "12.5px", color: "#76736c" }}>
              No documentation chapters matched &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            groupedNav.map(([groupName, items]) => (
              <div key={groupName} className="cosDocsNavGroup">
                <div className="cosDocsNavGroupTitle">{groupName}</div>
                {items.map((ch) => {
                  const isActive = ch.id === currentChapter.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      className={`cosDocsNavItem ${isActive ? "isActive" : ""}`}
                      onClick={() => selectChapter(ch.id)}
                    >
                      <span className="cosDocsNavItemLeft">
                        <span>{ch.title}</span>
                      </span>
                      {isActive && <ChevronRight size={13} />}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </aside>

        {/* Center Rich Prose, Tables & Code */}
        <article className="cosDocsMain">
          <div className="cosDocsEyebrow">
            <Sparkles size={13} />
            <span>{currentChapter.eyebrow}</span>
          </div>
          <h1 className="cosDocsTitle">{currentChapter.title}</h1>
          <p className="cosDocsLead">{currentChapter.lead}</p>

          {currentChapter.sections.map((sec) => (
            <section key={sec.id} id={sec.id} className="cosDocsSection">
              <h2 className="cosDocsH2">{sec.title}</h2>

              {(sec.paragraphs || []).map((p, idx) => (
                <p key={idx} className="cosDocsP">
                  {p}
                </p>
              ))}

              {sec.endpoint && (
                <div className="cosDocsEndpointBar">
                  <span className={`cosDocsMethod ${sec.endpoint.method}`}>{sec.endpoint.method}</span>
                  <span>{sec.endpoint.path}</span>
                </div>
              )}

              {sec.callout && (
                <div className={`cosDocsCallout ${sec.callout.tone || "info"}`}>
                  {sec.callout.tone === "warning" ? (
                    <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  ) : sec.callout.tone === "tip" ? (
                    <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  ) : (
                    <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  )}
                  <div>{sec.callout.text}</div>
                </div>
              )}

              {sec.flow && (
                <div className="cosDocsFlow">
                  {sec.flow.map((step, i) => (
                    <div key={step.title} style={{ display: "contents" }}>
                      <div className="cosDocsFlowStep">
                        <strong>{step.title}</strong>
                        <span>{step.sub}</span>
                      </div>
                      {i < sec.flow.length - 1 && (
                        <ArrowRight size={15} color="#a7a197" style={{ flexShrink: 0 }} />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {sec.cards && (
                <div className="cosDocsGrid">
                  {sec.cards.map((c) => (
                    <div key={c.title} className="cosDocsCard">
                      <div className="cosDocsCardTitle">
                        <CheckCircle2 size={14} color="#c4511f" />
                        <span>{c.title}</span>
                      </div>
                      <div className="cosDocsCardDesc">{c.desc}</div>
                    </div>
                  ))}
                </div>
              )}

              {sec.steps && (
                <div className="cosDocsSteps">
                  {sec.steps.map((st, idx) => (
                    <div key={st.title} className="cosDocsStepRow">
                      <span className="cosDocsStepNum">{String(idx + 1).padStart(2, "0")}</span>
                      <div className="cosDocsStepBody">
                        <strong>{st.title}</strong>
                        <span>{st.desc}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {sec.bullets && (
                <ul className="cosDocsList">
                  {sec.bullets.map((b, idx) => (
                    <li key={idx}>
                      {typeof b === "string" ? (
                        b
                      ) : (
                        <>
                          <strong>{b.label}</strong> — {b.text}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {sec.table && (
                <div className="cosDocsTableWrap">
                  <table className="cosDocsTable">
                    <thead>
                      <tr>
                        {sec.table.headers.map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sec.table.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx}>
                              {cIdx === 0 ? (
                                <code className="cosDocsInlineCode">{cell}</code>
                              ) : (
                                cell
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {sec.codeTabs && <CodeBlockCard tabs={sec.codeTabs} />}
            </section>
          ))}

          {/* Prev / Next Chapter Navigation */}
          <div className="cosDocsPager">
            {prevChapter ? (
              <button
                type="button"
                className="cosDocsPagerBtn"
                onClick={() => selectChapter(prevChapter.id)}
              >
                <span className="cosDocsPagerLabel">
                  <ArrowLeft size={11} style={{ verticalAlign: "middle", marginRight: 4 }} />
                  Previous
                </span>
                <span className="cosDocsPagerTitle">{prevChapter.title}</span>
              </button>
            ) : (
              <div />
            )}

            {nextChapter ? (
              <button
                type="button"
                className="cosDocsPagerBtn isNext"
                onClick={() => selectChapter(nextChapter.id)}
              >
                <span className="cosDocsPagerLabel">
                  Next
                  <ArrowRight size={11} style={{ verticalAlign: "middle", marginLeft: 4 }} />
                </span>
                <span className="cosDocsPagerTitle">{nextChapter.title}</span>
              </button>
            ) : (
              <div />
            )}
          </div>
        </article>

        {/* Right Sticky Rail: Live Workspace Keys + API Tester + On This Page */}
        <aside className="cosDocsRightRail">
          <div className="cosDocsLiveBox">
            <div className="cosDocsLiveTitle">
              <KeyRound size={13} />
              <span>{isAuthed && liveStoreInfo ? "Your Live Store Keys" : "Sandbox / Quick Keys"}</span>
            </div>

            {isAuthed && liveStoreInfo ? (
              <>
                <div className="cosDocsKeyRow">
                  <label>Storefront Key (X-Storefront-Key)</label>
                  <div className="cosDocsKeyPill">
                    <span>{liveStoreInfo.storefrontAccessKey}</span>
                    <button
                      type="button"
                      className="cosDocsKeyCopyMini"
                      onClick={() => copyQuickValue("sfk", liveStoreInfo.storefrontAccessKey)}
                      title="Copy Storefront Key"
                    >
                      {copiedKeyId === "sfk" ? <Check size={12} color="#c4511f" /> : <Copy size={12} />}
                    </button>
                  </div>
                </div>

                <div className="cosDocsKeyRow">
                  <label>API Base URL</label>
                  <div className="cosDocsKeyPill">
                    <span>{baseUrl}</span>
                    <button
                      type="button"
                      className="cosDocsKeyCopyMini"
                      onClick={() => copyQuickValue("base", baseUrl)}
                      title="Copy Base URL"
                    >
                      {copiedKeyId === "base" ? <Check size={12} color="#c4511f" /> : <Copy size={12} />}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  className="cosDocsHeaderBtn isPrimary"
                  style={{ width: "100%", justifyContent: "center" }}
                  onClick={runLivePing}
                  disabled={liveTest.running}
                >
                  <Play size={12} />
                  <span>{liveTest.running ? "Testing API..." : "Run Live API Test"}</span>
                </button>

                {liveTest.summary && (
                  <div
                    style={{
                      fontSize: "11.5px",
                      padding: "8px 9px",
                      borderRadius: "7px",
                      background: liveTest.status === "ok" ? "#edf1ea" : "#fef2f2",
                      color: liveTest.status === "ok" ? "#485841" : "#b91c1c",
                      border: liveTest.status === "ok" ? "1px solid #dee5db" : "1px solid #fecaca",
                      fontWeight: 600,
                    }}
                  >
                    <Activity size={11} style={{ verticalAlign: "middle", marginRight: 4 }} />
                    {liveTest.summary}
                  </div>
                )}
              </>
            ) : (
              <div style={{ fontSize: "12px", color: "var(--docs-text-secondary, #56544f)", display: "grid", gap: "8px" }}>
                <span>Sign in to auto-fill all code snippets with your live Storefront Key and SKU.</span>
                <Link href="/login" className="cosDocsHeaderBtn" style={{ justifyContent: "center" }}>
                  Sign in to Personalize
                </Link>
              </div>
            )}
          </div>

          {/* On This Page TOC */}
          <div>
            <div className="cosDocsTocTitle">On this page</div>
            {currentChapter.sections.map((s) => (
              <button
                key={s.id}
                type="button"
                className="cosDocsTocLink"
                onClick={() => {
                  const el = document.getElementById(s.id);
                  el?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                {s.title}
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
