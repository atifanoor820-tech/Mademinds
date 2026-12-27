"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, X } from "lucide-react";
import { siClaude, siCursor, siGooglegemini } from "simple-icons";
import { AGENT_COPY, AGENT_MESSAGE } from "./agentCopy";

const AGENTS = [siClaude, siGooglegemini, siCursor];

/** Text with a copy button. `failed` is shown when the browser does not allow copying. */
export function CopyBlock({ text, copy = "Copy", copied = "Copied", failed, primary = false }) {
  const [state, setState] = useState("");
  const timer = useRef(0);
  const run = async () => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
      timer.current = setTimeout(() => setState(""), 2000);
    } catch {
      setState("failed");
    }
  };
  const Icon = state === "done" ? Check : Copy;
  return (
    <div className="hm-code" data-primary={primary || undefined}>
      <pre tabIndex={0} dir="ltr">{text}</pre>
      <button type="button" className={primary ? "hm-btn" : "hm-code__copy"} onClick={run}>
        <Icon size={14} aria-hidden="true" />
        <span aria-live="polite">{state === "done" ? copied : copy}</span>
      </button>
      {state === "failed" && failed ? <p role="alert">{failed}</p> : null}
    </div>
  );
}

/** Opens a small window with the message for the visitor's AI coding tool. `more` hides the link to the guide there. */
export default function AgentButton({ lang, more = true, className = "hm-btn hm-btn--line" }) {
  const c = AGENT_COPY[lang];
  const ref = useRef(null);
  const close = () => ref.current.close();
  return (
    <>
      <button type="button" className={`${className} hm-agentbtn`} aria-haspopup="dialog" onClick={() => ref.current.showModal()}>
        <span className="hm-agentbtn__icons" aria-hidden="true">
          {AGENTS.map((icon) => (
            <i key={icon.slug}>
              <svg viewBox="0 0 24 24"><path d={icon.path} fill="currentColor" /></svg>
            </i>
          ))}
        </span>
        {c.button}
      </button>
      <dialog ref={ref} className="hm-agent" aria-labelledby="agent-title" onClick={(e) => e.target === e.currentTarget && close()}>
        <div>
          <button type="button" className="hm-round hm-agent__close" aria-label={c.close} onClick={close}>
            <X size={17} strokeWidth={1.7} aria-hidden="true" />
          </button>
          <h2 id="agent-title">{c.title}</h2>
          <p>{c.lead}</p>
          <ol>
            {c.steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
          <CopyBlock text={AGENT_MESSAGE} copy={c.copy} copied={c.copied} failed={c.failed} primary />
          <p className="hm-agent__links">
            {more ? (
              <Link href="/developers/existing-website" className="hm-textlink">
                {c.more}
                <ArrowRight size={14} className="hm-flip" aria-hidden="true" />
              </Link>
            ) : null}
            <Link href="/start" className="hm-textlink">{c.noStore}</Link>
          </p>
        </div>
      </dialog>
    </>
  );
}
