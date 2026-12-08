"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Download, Eye, FileArchive, FolderGit2, UploadCloud } from "lucide-react";
import { apiFetch, extractApiError } from "../../lib/apiClient";
import { batches, CODE_LIMITS, parseGithub, prepareCode } from "../../lib/storeCode";
import { CODE_NOTES, STARTER } from "../../lib/storeCodeStarter";
import { readPicked, textFiles, toBase64, unpackRepo, zipText } from "../../lib/storeCodeZip";
import StoreCodeFrame from "../storefront/StoreCodeFrame";
import { api, Field, Modal } from "./commerceUi";

/** The repository an import came from, or null when it was uploaded. Its name is saved as "github.com/owner/repo/…". */
export const importSource = (upload) => (/^github\.com\//.test(upload?.name || "") ? parseGithub(upload.name) : null);

/** Sends unpacked files to the API as one new upload. Returns { settings, skipped }. */
async function uploadCode(name, unpacked, onProgress) {
  const { files, skipped } = prepareCode(unpacked);
  const upload = crypto.randomUUID();
  let sent = 0;
  for (const batch of batches(files)) {
    onProgress({ text: `Uploading ${sent} of ${files.length} files…`, done: sent / files.length });
    await api("store-code/files", { method: "POST", body: { upload, files: batch.map((f) => ({ path: f.path, data: toBase64(f.bytes) })) } });
    sent += batch.length;
  }
  onProgress({ text: "Checking…", done: 1 });
  const { settings } = await api("store-code/finish", { method: "POST", body: { upload, name: name.slice(0, 120) } });
  return { settings, skipped };
}

/** Imports (again) from a public repository: { owner, repo, ref, folder, label }. */
export async function importRepo(source, onProgress) {
  onProgress({ text: "Getting the files from GitHub…" });
  const res = await apiFetch("/api/v1/store-code/github", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ owner: source.owner, repo: source.repo, ref: source.ref }),
  });
  if (!res.ok) throw new Error(extractApiError(await res.json().catch(() => null), "The repository could not be imported. Please try again."));
  const files = await unpackRepo(new Uint8Array(await res.arrayBuffer()), source.folder);
  return uploadCode(`github.com/${source.label}`, files, onProgress);
}

export const skippedText = (skipped) =>
  skipped.length ? ` Left out, because the file type or name is not allowed: ${skipped.slice(0, 5).join(", ")}${skipped.length > 5 ? ` and ${skipped.length - 5} more` : ""}.` : "";

/** Import a theme made as code: a zip (or the files themselves) or a public GitHub repository. */
export function StoreImportDialog({ from = "zip", onDone, onClose }) {
  const [tab, setTab] = useState(from);
  const [link, setLink] = useState("");
  const [progress, setProgress] = useState(null); // null | { text, done }
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const input = useRef(null);
  const github = useRef(null);
  const working = useRef(false);
  useEffect(() => {
    if (tab === "github") github.current?.focus();
  }, [tab]);

  async function run(job) {
    if (working.current) return;
    working.current = true;
    setError("");
    setProgress({ text: "Reading your files…" });
    try {
      onDone(await job());
    } catch (e) {
      setError(e.message);
      setProgress(null);
      if (input.current) input.current.value = "";
    } finally {
      working.current = false;
    }
  }
  const pick = (list) => {
    const files = [...list]; // the input is emptied afterwards
    if (files.length) run(async () => uploadCode(files.length === 1 ? files[0].name : `${files.length} files`, await readPicked(files), setProgress));
  };
  const fetchRepo = (e) => {
    e.preventDefault();
    const source = parseGithub(link);
    if (source) run(() => importRepo(source, setProgress));
    else setError("Paste the link of a repository, like https://github.com/your-name/your-store");
  };

  function downloadStarter() {
    const url = URL.createObjectURL(new Blob([zipText(STARTER)], { type: "application/zip" }));
    Object.assign(document.createElement("a"), { href: url, download: "store-starter.zip" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function copyNotes() {
    try {
      await navigator.clipboard.writeText(CODE_NOTES);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShowNotes(true); // copying is blocked: show the text to copy by hand
    }
  }

  return (
    <Modal title="Import theme" width={600} onClose={() => !working.current && onClose()}>
      <div className="stImport">
        <div className="stSegment" role="group" aria-label="Import from">
          {[
            ["zip", "Zip file", FileArchive],
            ["github", "GitHub", FolderGit2],
          ].map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              disabled={Boolean(progress)}
              onClick={() => {
                setTab(id);
                setError("");
              }}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>
        {error && (
          <p className="stError" role="alert">
            {error}
          </p>
        )}
        {progress ? (
          <div className="stDrop">
            <b role="status">{progress.text}</b>
            <progress value={progress.done} max={1} aria-label="Import progress" />
          </div>
        ) : tab === "zip" ? (
          <div
            className={`stDrop ${over ? "is-over" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              pick(e.dataTransfer.files);
            }}
          >
            <UploadCloud size={28} aria-hidden="true" />
            <b>Drop your .zip here</b>
            <span>
              It needs an index.html. At most {CODE_LIMITS.files} files and {CODE_LIMITS.totalBytes / 1024 / 1024} MB.
            </span>
            <button type="button" className="stBtn stBtn--dark" onClick={() => input.current.click()}>
              Choose a file
            </button>
          </div>
        ) : (
          <form className="stGithub" onSubmit={fetchRepo}>
            <Field label="Repository link" hint="The repository must be public. To use one branch or folder, open it on GitHub and copy that link.">
              <input ref={github} className="shopifyInput" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://github.com/your-name/your-store" spellCheck={false} autoComplete="off" />
            </Field>
            <button type="submit" className="stBtn stBtn--dark" disabled={!link.trim()}>
              Import
            </button>
          </form>
        )}
        <input
          ref={input}
          type="file"
          multiple
          hidden
          accept=".zip,.html,.htm,.css,.js,.mjs,.json,.svg,.png,.jpg,.jpeg,.gif,.webp,.avif,.ico,.woff,.woff2"
          aria-label="Files of your website"
          onChange={(e) => pick(e.target.files)}
        />
        <p className="stNote">The code becomes your home page. Products, cart and checkout keep their MadeMinds pages. Nothing goes live until you publish it.</p>
        <details className="stHelp">
          <summary>No code yet?</summary>
          <p>Start from a small working store, or give the instructions to your developer or an AI tool. Products, prices and cart fill in by themselves.</p>
          <div className="stRow">
            <button type="button" className="stBtn" onClick={downloadStarter}>
              <Download size={14} /> Download starter
            </button>
            <button type="button" className="stBtn" onClick={copyNotes}>
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy instructions"}
            </button>
            <button type="button" className="stBtn" aria-expanded={showNotes} onClick={() => setShowNotes((v) => !v)}>
              {showNotes ? "Hide instructions" : "Read instructions"}
            </button>
            <button type="button" className="stBtn" disabled={Boolean(progress)} onClick={() => run(() => uploadCode("Starter", textFiles(STARTER), setProgress))}>
              <Eye size={14} /> Try the starter
            </button>
          </div>
          {showNotes && (
            <pre className="stNotes" tabIndex={0}>
              {CODE_NOTES}
            </pre>
          )}
        </details>
      </div>
    </Modal>
  );
}

/** Imported code on the whole screen, before or after it is live. */
export function StoreCodePreview({ storeId, upload, name, isLive, busy, onPublish, onClose }) {
  const [note, setNote] = useState("This is a preview. Customers cannot see it.");
  const close = useRef(null);
  useEffect(() => close.current?.focus(), []);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="stPreview" role="dialog" aria-modal="true" aria-label="Preview of your code">
      <div className="stPreview__bar">
        <b>{name}</b>
        <span role="status">{isLive ? "This is live on your store." : note}</span>
        <button type="button" ref={close} className="stBtn" onClick={onClose}>
          Close
        </button>
        {!isLive && (
          <button type="button" className="stBtn stBtn--dark" disabled={busy} onClick={onPublish}>
            {busy ? "Publishing…" : "Publish"}
          </button>
        )}
      </div>
      <StoreCodeFrame
        storeId={storeId}
        uploadId={upload.id}
        title="Preview of your code"
        onLink={(path) => setNote(`On your live store this opens ${path}`)}
        style={{ width: "100%", height: "100%" }}
      />
    </div>,
    document.body,
  );
}
