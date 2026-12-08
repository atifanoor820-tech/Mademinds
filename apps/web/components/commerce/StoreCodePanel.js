"use client";

import "../../app/store-start.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Download, Eye, UploadCloud } from "lucide-react";
import { batches, CODE_LIMITS, prepareCode } from "../../lib/storeCode";
import { CODE_NOTES, STARTER } from "../../lib/storeCodeStarter";
import { readPicked, textFiles, toBase64, zipText } from "../../lib/storeCodeZip";
import StoreCodeFrame from "../storefront/StoreCodeFrame";
import { api, Banners, Card, fmtDate, PanelSkeleton, useApiResource } from "./commerceUi";

const size = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

function Preview({ storeId, upload, isLive, busy, onPublish, onClose }) {
  const [note, setNote] = useState("This is a preview. Customers cannot see it.");
  const close = useRef(null);
  useEffect(() => {
    close.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="osPreview" role="dialog" aria-modal="true" aria-label="Preview of your code">
      <div className="osPreview__bar">
        <b>{upload.name || "Your code"}</b>
        <span role="status">{isLive ? "This is live on your store." : note}</span>
        <button type="button" ref={close} className="shopifyRowBtn" onClick={onClose}>
          Close
        </button>
        {!isLive && (
          <button type="button" className="shopifyBtnPrimary" disabled={busy} onClick={onPublish}>
            {busy ? "Publishing…" : "Put live"}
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

/** Online store → Your code: the merchant's own HTML, CSS and JS as the home page. */
export default function StoreCodePanel() {
  const { data, loading, error, setData } = useApiResource("settings");
  const [progress, setProgress] = useState(null); // null | { text, done }
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [over, setOver] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [message, setMessage] = useState({ error: "", notice: "" });
  const input = useRef(null);
  const closePreview = useCallback(() => setPreview(false), []);

  if (!data) {
    return <Card title="Your own code">{loading ? <PanelSkeleton blocks={3} /> : <Banners error={error} />}</Card>;
  }
  const { latest, live } = data.settings?.storeCode || {};
  const save = (res) => setData({ ...data, settings: res.settings });

  async function send(name, read) {
    if (progress) return;
    setMessage({ error: "", notice: "" });
    setProgress({ text: "Reading your files…", done: 0 });
    try {
      const { files, skipped } = prepareCode(await read());
      const upload = crypto.randomUUID();
      const total = files.length;
      let sent = 0;
      for (const batch of batches(files)) {
        setProgress({ text: `Uploading ${sent} of ${total} files…`, done: sent / total });
        await api("store-code/files", { method: "POST", body: { upload, files: batch.map((f) => ({ path: f.path, data: toBase64(f.bytes) })) } });
        sent += batch.length;
      }
      setProgress({ text: "Checking…", done: 1 });
      save(await api("store-code/finish", { method: "POST", body: { upload, name } }));
      const left = skipped.length ? ` Left out, because the file type or name is not allowed: ${skipped.slice(0, 5).join(", ")}${skipped.length > 5 ? ` and ${skipped.length - 5} more` : ""}.` : "";
      setMessage({ error: "", notice: `Your code is uploaded. Check it, then put it live.${left}` });
      setPreview(true);
    } catch (e) {
      setMessage({ error: e.message, notice: "" });
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  }
  const pick = (list) => {
    const files = [...list]; // the input is emptied afterwards
    if (files.length) send(files.length === 1 ? files[0].name : `${files.length} files`, () => readPicked(files));
  };

  async function setLive(upload) {
    setBusy(true);
    setMessage({ error: "", notice: "" });
    try {
      save(await api("store-code/live", { method: "POST", body: { upload } }));
      setMessage({ error: "", notice: upload ? "Your code is live: it is your store's home page now." : "Your own code is off. Your store shows its MadeMinds design again." });
    } catch (e) {
      setMessage({ error: e.message, notice: "" });
    } finally {
      setPreview(false);
      setBusy(false);
    }
  }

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
    <div className="wsScreenStack">
      <Banners error={error || message.error} notice={message.notice} />
      {latest && (
        <Card
          title={live?.id === latest.id ? "Your code is live" : "Your uploaded code"}
          subtitle={`${latest.name || "Upload"}: ${latest.files} files, ${size(latest.bytes)}, uploaded ${fmtDate(latest.uploadedAt, true)}`}
          actions={
            <>
              <button type="button" className="shopifyRowBtn" onClick={() => setPreview(true)}>
                <Eye size={14} /> Preview
              </button>
              {live && (
                <button type="button" className="shopifyRowBtn" disabled={busy} onClick={() => setLive(null)}>
                  Take off my store
                </button>
              )}
              {live?.id !== latest.id && (
                <button type="button" className="shopifyBtnPrimary" disabled={busy} onClick={() => setLive(latest.id)}>
                  Put live
                </button>
              )}
            </>
          }
        >
          <p className="osLine">
            {!live
              ? "Customers do not see this code yet."
              : live.id === latest.id
                ? "It is your home page. Products, cart, checkout and your other pages keep their MadeMinds design."
                : `Customers still see the earlier upload from ${fmtDate(live.uploadedAt, true)}.`}
          </p>
        </Card>
      )}

      <Card title={latest ? "Upload a new version" : "Upload your own code"} subtitle="Use a home page you or your developer made. Nothing changes on your store until you put it live.">
        <div
          className={`osDrop ${over ? "is-over" : ""}`}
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
          {progress ? (
            <>
              <b role="status">{progress.text}</b>
              <progress value={progress.done} max={1} aria-label="Upload progress" />
            </>
          ) : (
            <>
              <UploadCloud size={30} />
              <b>Drop your .zip here</b>
              <span>
                It needs an index.html. At most {CODE_LIMITS.files} files, {CODE_LIMITS.fileBytes / 1024 / 1024} MB each, {CODE_LIMITS.totalBytes / 1024 / 1024} MB in total.
              </span>
              <button type="button" className="shopifyBtnPrimary" onClick={() => input.current.click()}>
                Choose a file
              </button>
            </>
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
        </div>
      </Card>

      <Card title="No code yet?" subtitle="Start from a small working store and change it, or have it written for you.">
        <ol className="osSteps">
          <li>Download the starter, or copy the instructions and give them to your developer or an AI tool.</li>
          <li>Change the texts, colours and layout. Your products, prices and cart fill in by themselves.</li>
          <li>Zip the files and upload them above.</li>
        </ol>
        <div className="osRow osRow--gap">
          <button type="button" className="shopifyRowBtn" onClick={downloadStarter}>
            <Download size={14} /> Download starter
          </button>
          <button type="button" className="shopifyRowBtn" onClick={copyNotes}>
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy instructions"}
          </button>
          <button type="button" className="shopifyRowBtn" aria-expanded={showNotes} onClick={() => setShowNotes((v) => !v)}>
            {showNotes ? "Hide instructions" : "Read instructions"}
          </button>
          <button type="button" className="shopifyRowBtn" disabled={Boolean(progress)} onClick={() => send("Starter", async () => textFiles(STARTER))}>
            <Eye size={14} /> Try the starter with my products
          </button>
        </div>
        {showNotes && (
          <pre className="osNotes" tabIndex={0}>
            {CODE_NOTES}
          </pre>
        )}
      </Card>

      {preview && latest && data.store?.id && (
        <Preview storeId={data.store.id} upload={latest} isLive={live?.id === latest.id} busy={busy} onPublish={() => setLive(latest.id)} onClose={closePreview} />
      )}
    </div>
  );
}
