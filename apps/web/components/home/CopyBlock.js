"use client";

import { useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

/** Text with a copy button. */
export default function CopyBlock({ text }) {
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
    <div className="hm-code">
      <pre tabIndex={0} dir="ltr">{text}</pre>
      <button type="button" className="hm-code__copy" onClick={run}>
        <Icon size={14} aria-hidden="true" />
        <span aria-live="polite">{state === "done" ? "Copied" : "Copy"}</span>
      </button>
      {state === "failed" ? <p role="alert">Your browser blocked copying. Select the text and copy it by hand.</p> : null}
    </div>
  );
}
