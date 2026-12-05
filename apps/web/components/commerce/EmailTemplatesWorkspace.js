"use client";

import { useEffect, useRef, useState } from "react";
import { Mail, RotateCcw, Send } from "lucide-react";
import { api, Badge, Banners, Card, Field, fmtDate, Modal, PageHeader, PanelSkeleton, TableSkeleton, useApiResource } from "./commerceUi";

function TemplateEditor({ templateKey, onClose, onChanged }) {
  const [tpl, setTpl] = useState(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [preview, setPreview] = useState(null);
  const [testTo, setTestTo] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");
  const bodyRef = useRef(null);

  useEffect(() => {
    api(`email-templates/${templateKey}`)
      .then((d) => {
        setTpl(d.template);
        setSubject(d.template.subject);
        setBody(d.template.bodyHtml);
        setEnabled(d.template.isEnabled);
      })
      .catch((e) => setErr(e.message));
  }, [templateKey]);

  // Debounced live preview with sample data.
  useEffect(() => {
    if (!tpl) return undefined;
    const t = setTimeout(() => {
      api(`email-templates/${templateKey}/preview`, { method: "POST", body: { subject, bodyHtml: body } })
        .then(setPreview)
        .catch(() => {});
    }, 400);
    return () => clearTimeout(t);
  }, [tpl, subject, body, templateKey]);

  function insertVar(v) {
    const el = bodyRef.current;
    const token = `{{${v}}}`;
    if (!el) return setBody((b) => b + token);
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    setBody(body.slice(0, start) + token + body.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.selectionStart = el.selectionEnd = start + token.length;
    });
  }

  async function save() {
    setBusy("save");
    setErr("");
    try {
      await api(`email-templates/${templateKey}`, { method: "PUT", body: { subject, bodyHtml: body, isEnabled: enabled } });
      setNotice("Template saved.");
      onChanged();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy("");
    }
  }
  async function reset() {
    if (!window.confirm("Restore the default subject and body? Your changes will be lost.")) return;
    try {
      await api(`email-templates/${templateKey}/reset`, { method: "POST" });
      setSubject(tpl.defaultSubject);
      setBody(tpl.defaultBody);
      setNotice("Restored the default template.");
      onChanged();
    } catch (e) {
      setErr(e.message);
    }
  }
  async function sendTest() {
    setBusy("test");
    setErr("");
    try {
      const r = await api(`email-templates/${templateKey}/test`, { method: "POST", body: { subject, bodyHtml: body, ...(testTo ? { to: testTo } : {}) } });
      if (r.success) setNotice(r.message || "Test email queued.");
      else setErr(`Test not sent: ${r.message || "email is not configured"}`);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy("");
    }
  }

  return (
    <Modal
      title={tpl ? tpl.label : "Email template"}
      onClose={onClose}
      width={1100}
      footer={
        <>
          <label className="pcCheck" style={{ marginRight: "auto" }}>
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Send this email automatically
          </label>
          <button type="button" className="shopifyRowBtn" onClick={reset} disabled={!tpl}><RotateCcw size={13} /> Restore default</button>
          <button type="button" className="shopifyBtnPrimary" onClick={save} disabled={!tpl || busy === "save"}>{busy === "save" ? "Saving…" : "Save template"}</button>
        </>
      }
    >
      <Banners error={err} notice={notice} />
      {!tpl ? (
        <PanelSkeleton blocks={4} />
      ) : (
        <div className="pcEmailSplit">
          <div className="pcForm">
            <p className="pcHint">{tpl.description}</p>
            <Field label="Subject"><input className="shopifyInput" value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
            <div>
              <span className="shopifyFieldLabel">Variables — click to insert</span>
              <div className="pcRowWrap">
                {tpl.variables.map((v) => (
                  <button key={v} type="button" className="pcChip" onClick={() => insertVar(v)}>{`{{${v}}}`}</button>
                ))}
              </div>
            </div>
            <Field label="Body (HTML)" hint="{{name}} is escaped automatically. Use {{{line_items_html}}} (triple braces) for pre-built HTML blocks.">
              <textarea ref={bodyRef} className="shopifyInput pcCode" rows={16} value={body} onChange={(e) => setBody(e.target.value)} />
            </Field>
            <div className="pcRowWrap">
              <input className="shopifyInput" type="email" placeholder="Send test to (default: your account email)" value={testTo} onChange={(e) => setTestTo(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
              <button type="button" className="shopifyRowBtn" onClick={sendTest} disabled={busy === "test"}><Send size={13} /> {busy === "test" ? "Sending…" : "Send test"}</button>
            </div>
          </div>
          <div className="pcPreview">
            <small className="pcMuted">Preview with sample data</small>
            <div className="pcPreviewSubject"><b>Subject:</b> {preview?.subject || subject}</div>
            <iframe title="Email preview" sandbox="" srcDoc={preview?.html || ""} className="pcPreviewFrame" />
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function EmailTemplatesWorkspace() {
  const { data, loading, error, reload } = useApiResource("email-templates");
  const [editing, setEditing] = useState(null);
  const [err, setErr] = useState("");
  const templates = data?.templates || [];
  const groups = [...new Set(templates.map((t) => t.group))];

  async function toggle(t) {
    try {
      await api(`email-templates/${t.key}/enabled`, { method: "PUT", body: { isEnabled: !t.isEnabled } });
      reload();
    } catch (e) {
      setErr(e.message);
    }
  }

  return (
    <div className="wsScreenStack">
      <PageHeader title="Email templates" subtitle="Customise the emails your customers receive — order confirmations, shipping updates, gift cards and more." />
      <Banners error={error || err} onClear={() => setErr("")} />
      {loading && !data ? (
        <Card><TableSkeleton rows={5} cols={4} /></Card>
      ) : (
        groups.map((g) => (
          <Card key={g} title={g}>
            <div className="adminTableWrap">
              <table className="adminTable">
                <thead><tr><th>Email</th><th>Status</th><th>Sent</th><th /></tr></thead>
                <tbody>
                  {templates
                    .filter((t) => t.group === g)
                    .map((t) => (
                      <tr key={t.key}>
                        <td>
                          <button type="button" className="pcLinkBtn" onClick={() => setEditing(t.key)}><Mail size={13} /> <b>{t.label}</b></button>
                          {t.isCustomized && <Badge status="active">Customised</Badge>}
                          <br />
                          <small className="pcMuted">{t.description}</small>
                        </td>
                        <td><Badge status={t.isEnabled ? "enabled" : "disabled"} /></td>
                        <td className="pcMuted">{t.sentCount}{t.lastSentAt ? ` · last ${fmtDate(t.lastSentAt)}` : ""}</td>
                        <td className="pcRight">
                          <button type="button" className="shopifyRowBtn" onClick={() => toggle(t)}>{t.isEnabled ? "Turn off" : "Turn on"}</button>
                          <button type="button" className="shopifyRowBtn" onClick={() => setEditing(t.key)}>Edit</button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </Card>
        ))
      )}
      {editing && <TemplateEditor templateKey={editing} onClose={() => setEditing(null)} onChanged={reload} />}
    </div>
  );
}
