"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Copy, ExternalLink, FileCode2, Globe, Loader2, RefreshCw, Sparkles, Store, TriangleAlert } from "lucide-react";
import { siClaude, siCursor, siGooglegemini } from "simple-icons";
import { extractApiError } from "../../lib/apiClient";
import { AI_TOOLS, BUILD_GOALS, buildConnectMessage, buildConnectPrompt, buildEnvFile, productSku, skillUrl } from "../../lib/storeConnect";

const TOOL_ICONS = { claude: siClaude, gemini: siGooglegemini, cursor: siCursor };
const GOAL_ICONS = { new: Store, existing: Globe, landing: FileCode2 };

function ToolIcon({ id }) {
  const icon = TOOL_ICONS[id];
  if (icon) {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
        <path d={icon.path} />
      </svg>
    );
  }
  return id === "codex" ? <span className="cnToolGlyph" aria-hidden="true">&gt;_</span> : <Sparkles size={16} aria-hidden="true" />;
}

/** Makes exactly the call the merchant's website will make, so "connected" here means it will work there. */
function useConnectionCheck(baseUrl, storefrontKey) {
  const [check, setCheck] = useState({ status: "idle", message: "" });
  const latest = useRef(0);

  const run = useCallback(async () => {
    const id = ++latest.current;
    if (!storefrontKey) {
      setCheck({ status: "idle", message: "" });
      return;
    }
    setCheck({ status: "checking", message: "" });
    let next;
    try {
      const res = await fetch(`${baseUrl}/api/v1/public/connect`, { headers: { "X-Storefront-Key": storefrontKey }, cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(extractApiError(data, "The store API did not answer. Please try again."));
      const count = (data.products || []).length;
      next = count
        ? { status: "ok", message: `Your store is live with ${count} product${count === 1 ? "" : "s"}` }
        : { status: "empty", message: "Your store answers, but it has no active products yet. Add one in Products so your website has something to show." };
    } catch (err) {
      next = { status: "error", message: err?.message || "The store API did not answer. Please try again." };
    }
    if (id === latest.current) setCheck(next);
  }, [baseUrl, storefrontKey]);

  useEffect(() => {
    run();
  }, [run]);

  return [check, run];
}

function Choices({ label, name, options, value, onChange, renderIcon }) {
  return (
    <div role="radiogroup" aria-label={label} className={`cnChoices cnChoices--${name}`}>
      {options.map((o) => (
        <label key={o.id} className={`cnChoice ${o.id === value ? "isActive" : ""}`}>
          <input type="radio" name={name} value={o.id} checked={o.id === value} onChange={() => onChange(o.id)} />
          <span className="cnChoiceIcon">{renderIcon(o.id)}</span>
          <span className="cnChoiceText">
            <strong>{o.label}</strong>
            {o.hint && <small>{o.hint}</small>}
          </span>
        </label>
      ))}
    </div>
  );
}

export default function ConnectStudio({ baseUrl, storefrontKey, storeName, currency, products = [] }) {
  const [goalId, setGoalId] = useState("existing");
  const [toolId, setToolId] = useState("claude");
  const [productId, setProductId] = useState("");
  const [notes, setNotes] = useState("");
  const [copied, setCopied] = useState("");
  const [copyError, setCopyError] = useState("");
  const [check, runCheck] = useConnectionCheck(baseUrl, storefrontKey);

  const tool = AI_TOOLS.find((t) => t.id === toolId);
  const product = products.find((p) => p.id === productId) || products[0] || null;
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(baseUrl);

  const prompt = useMemo(
    () => buildConnectPrompt({ toolId, goalId, baseUrl, storefrontKey, storeName, currency, products, product, notes }),
    [toolId, goalId, baseUrl, storefrontKey, storeName, currency, products, product, notes],
  );

  const message = buildConnectMessage({ goalId, baseUrl, storefrontKey, storeName, product, notes });

  async function copy(id, text) {
    setCopyError("");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied((c) => (c === id ? "" : c)), 2000);
    } catch {
      setCopyError("Your browser blocked copying. Open the text below and copy it by hand.");
    }
  }

  return (
    <section className="cnStudio" aria-labelledby="cn-title">
      <header className="cnHead">
        <div>
          <h3 id="cn-title">Connect your website with AI</h3>
          <p>Paste one short message into your AI coding tool. It reads our guide and connects products, stock, checkout and order tracking for you.</p>
        </div>
        <a href="/docs?chapter=build-with-ai#docs" target="_blank" rel="noreferrer" className="shopifyBtnSecondary">
          <ExternalLink size={13} /> Guide
        </a>
      </header>

      <div className={`cnStatus is-${check.status}`} role="status">
        {check.status === "checking" ? <Loader2 size={15} className="cnSpin" /> : check.status === "ok" ? <Check size={15} /> : <TriangleAlert size={15} />}
        <span>{check.status === "checking" ? "Checking your store…" : check.message || "Loading your store key…"}</span>
        <button type="button" className="shopifyRowBtn" onClick={runCheck} disabled={!storefrontKey || check.status === "checking"}>
          <RefreshCw size={12} /> Check again
        </button>
      </div>

      <div className="cnStep">
        <h4>1. What are you building?</h4>
        <Choices
          label="What are you building?"
          name="goal"
          options={BUILD_GOALS}
          value={goalId}
          onChange={setGoalId}
          renderIcon={(id) => {
            const Icon = GOAL_ICONS[id];
            return <Icon size={16} aria-hidden="true" />;
          }}
        />
        {goalId === "landing" && products.length > 0 && (
          <label className="cnField">
            <span>Product to sell</span>
            <select className="shopifySelect" value={product?.id || ""} onChange={(e) => setProductId(e.target.value)}>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({productSku(p)})
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="cnField">
          <span>Your own notes (optional)</span>
          <textarea
            className="shopifyTextarea"
            rows={2}
            maxLength={1500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Example: minimal black and white look, Urdu and English, big photos"
          />
        </label>
      </div>

      <div className="cnStep">
        <h4>2. Which AI tool do you use?</h4>
        <Choices label="Which AI tool do you use?" name="tool" options={AI_TOOLS} value={toolId} onChange={setToolId} renderIcon={(id) => <ToolIcon id={id} />} />
      </div>

      <div className="cnStep">
        <h4>3. Copy the message and paste it</h4>
        <ol className="cnHowTo">
          {tool.steps.map((s) => (
            <li key={s}>{s.replace("the prompt", "the message")}</li>
          ))}
        </ol>
        <pre className="cnMessage" tabIndex={0}>{message}</pre>
        <div className="cnActions">
          <button type="button" className="shopifyBtnPrimary" disabled={!storefrontKey} onClick={() => copy("message", message)}>
            {copied === "message" ? <Check size={14} /> : <Copy size={14} />}
            {copied === "message" ? "Copied" : "Copy message"}
          </button>
          {tool.docsUrl && (
            <a href={tool.docsUrl} target="_blank" rel="noreferrer" className="shopifyBtnSecondary">
              <ExternalLink size={13} /> Install {tool.label}
            </a>
          )}
          <a href={skillUrl(baseUrl)} target="_blank" rel="noreferrer" className="shopifyBtnSecondary">
            <FileCode2 size={13} /> See the guide
          </a>
          {goalId === "existing" && (
            <a href="/developers/existing-website" target="_blank" rel="noreferrer" className="shopifyBtnSecondary">
              <Globe size={13} /> How it works, step by step
            </a>
          )}
        </div>
        {copyError && <p className="cnWarn" role="alert">{copyError}</p>}
        {isLocal && (
          <p className="cnWarn">
            The message uses {baseUrl}, which only works on this computer. Open the dashboard on its live address before you publish your website.
          </p>
        )}
        <details className="cnPreview">
          <summary>
            <ChevronDown size={14} aria-hidden="true" /> Can your AI not open links? Use the full prompt
          </summary>
          <p className="cnNote">It has the whole guide in it, so nothing needs to be opened.</p>
          <button type="button" className="shopifyRowBtn" disabled={!storefrontKey} onClick={() => copy("prompt", prompt)}>
            {copied === "prompt" ? <Check size={13} /> : <Copy size={13} />} {copied === "prompt" ? "Copied" : "Copy full prompt"}
          </button>
          <pre tabIndex={0}>{prompt}</pre>
        </details>
      </div>

      <details className="cnManual">
        <summary>
          <ChevronDown size={14} aria-hidden="true" /> Connecting by hand? Address and key
        </summary>
        <pre tabIndex={0}>{buildEnvFile({ baseUrl, storefrontKey })}</pre>
        <div className="cnActions">
          <button type="button" className="shopifyRowBtn" disabled={!storefrontKey} onClick={() => copy("env", buildEnvFile({ baseUrl, storefrontKey }))}>
            {copied === "env" ? <Check size={13} /> : <Copy size={13} />} {copied === "env" ? "Copied" : "Copy both lines"}
          </button>
          <span className="cnNote">This key is safe to use in a website. It can't open your dashboard or see your customers.</span>
        </div>
      </details>
    </section>
  );
}
