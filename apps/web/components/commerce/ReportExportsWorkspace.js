"use client";

import { useState } from "react";
import { CalendarClock, Download, Play, Plus, Trash2 } from "lucide-react";
import { api, Badge, Banners, Card, downloadFile, Empty, Field, fmtDate, Modal, PageHeader, PlanNote, TableSkeleton, useAction, useApiResource, usePlan } from "./commerceUi";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const hourText = (h) => new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const when = (s) => (s.frequency === "daily" ? "Every day" : s.frequency === "weekly" ? `Every ${DAYS[s.dayOfWeek]}` : `Day ${s.dayOfMonth} of the month`);

function ScheduleEditor({ schedule, reports, onClose, onSaved }) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const [form, setForm] = useState({ name: "", report: "orders", frequency: "weekly", dayOfWeek: 1, dayOfMonth: 1, hour: 8, timeZone: zone, isActive: true, ...schedule, recipients: (schedule.recipients || []).join(", ") });
  const { busy, error, run } = useAction();
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  function save(e) {
    e.preventDefault();
    const { id, name, report, frequency, dayOfWeek, dayOfMonth, hour, timeZone, isActive } = form;
    const body = { name, report, frequency, dayOfWeek: Number(dayOfWeek), dayOfMonth: Number(dayOfMonth), hour: Number(hour), timeZone, isActive, recipients: form.recipients.split(/[\s,;]+/).filter(Boolean) };
    run(async () => {
      await api(id ? `report-exports/schedules/${id}` : "report-exports/schedules", { method: id ? "PUT" : "POST", body });
      onSaved("Schedule saved.");
    });
  }
  return (
    <Modal title={schedule.id ? "Edit schedule" : "New scheduled report"} width={620} onClose={onClose} footer={<button type="submit" form="pcScheduleForm" className="shopifyBtnPrimary" disabled={busy}>{busy ? "Saving…" : "Save schedule"}</button>}>
      <form id="pcScheduleForm" className="pcForm" onSubmit={save}>
        <Banners error={error} />
        <div className="pcGrid2">
          <Field label="Name"><input className="shopifyInput" required maxLength={100} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Weekly orders" /></Field>
          <Field label="Report">
            <select className="shopifySelect" value={form.report} onChange={(e) => set({ report: e.target.value })}>{reports.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</select>
          </Field>
          <Field label="How often">
            <select className="shopifySelect" value={form.frequency} onChange={(e) => set({ frequency: e.target.value })}><option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option></select>
          </Field>
          {form.frequency === "weekly" && <Field label="Day"><select className="shopifySelect" value={form.dayOfWeek} onChange={(e) => set({ dayOfWeek: e.target.value })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></Field>}
          {form.frequency === "monthly" && <Field label="Day of the month" hint="In shorter months, the last day."><input className="shopifyInput" type="number" min="1" max="31" value={form.dayOfMonth} onChange={(e) => set({ dayOfMonth: e.target.value })} /></Field>}
          <Field label="Time"><select className="shopifySelect" value={form.hour} onChange={(e) => set({ hour: e.target.value })}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourText(h)}</option>)}</select></Field>
          <Field label="Time zone"><input className="shopifyInput" required value={form.timeZone} onChange={(e) => set({ timeZone: e.target.value })} /></Field>
        </div>
        <Field label="Email it to (optional)" hint="Separate addresses with a comma. The email has a private link that works for 7 days."><input className="shopifyInput" value={form.recipients} onChange={(e) => set({ recipients: e.target.value })} placeholder="accounts@example.com" /></Field>
        <label className="pcSwitch"><input type="checkbox" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} /> Active</label>
      </form>
    </Modal>
  );
}

export default function ReportExportsWorkspace() {
  const plan = usePlan();
  const { data, loading, error, reload } = useApiResource("report-exports");
  const [editing, setEditing] = useState(null);
  const action = useAction(reload);
  const reports = data?.reports || [];
  const schedules = data?.schedules || [];
  const files = data?.files || [];
  const label = (key) => reports.find((r) => r.key === key)?.label || key;
  return (
    <div className="wsScreenStack">
      <PageHeader title="Scheduled reports" subtitle="CSV files made for you every day, week or month, ready to download or sent by email.">
        <button type="button" className="shopifyBtnPrimary" onClick={() => setEditing({})}><Plus size={14} /> New schedule</button>
      </PageHeader>
      <PlanNote plan={plan} feature="scheduledExports">Scheduled reports are in the Scale plan.</PlanNote>
      <Banners error={error || action.error} notice={action.notice} onClear={action.clear} />
      <Card title="Schedules">
        {loading && !data ? (
          <TableSkeleton rows={3} cols={5} />
        ) : schedules.length === 0 ? (
          <Empty icon={CalendarClock} title="No schedules yet" text="For example: all orders of the last week, every Monday at 8:00." />
        ) : (
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead><tr><th>Name</th><th>Report</th><th>When</th><th>Next</th><th>Emailed to</th><th>Status</th><th /></tr></thead>
              <tbody>
                {schedules.map((s) => (
                  <tr key={s.id}>
                    <td><button type="button" className="pcLinkBtn" onClick={() => setEditing(s)}><b>{s.name}</b></button>{s.lastError && <><br /><small className="pcNeg">{s.lastError}</small></>}</td>
                    <td>{label(s.report)}</td>
                    <td className="pcMuted">{when(s)}, {hourText(s.hour)}</td>
                    <td className="pcMuted">{s.isActive ? fmtDate(s.nextRunAt, true) : "—"}</td>
                    <td className="pcMuted">{(s.recipients || []).join(", ") || "Nobody"}</td>
                    <td><Badge status={s.isActive ? "active" : "paused"} /></td>
                    <td className="pcRight">
                      <button type="button" className="shopifyRowBtn" disabled={action.busy} onClick={() => action.run(() => api(`report-exports/schedules/${s.id}/run`, { method: "POST", body: {} }), "The file is ready below.")}><Play size={13} /> Run now</button>
                      <button type="button" className="shopifyRowBtn danger" disabled={action.busy} aria-label={`Delete ${s.name}`} onClick={() => window.confirm(`Delete “${s.name}”? Files already made stay until they expire.`) && action.run(() => api(`report-exports/schedules/${s.id}`, { method: "DELETE" }), "Schedule deleted.")}><Trash2 size={13} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card title="Files" subtitle="Kept for 30 days.">
        {files.length === 0 ? (
          <p className="pcHint">Finished reports show here.</p>
        ) : (
          <div className="adminTableWrap">
            <table className="adminTable">
              <thead><tr><th>File</th><th>Report</th><th>Rows</th><th>Made</th><th /></tr></thead>
              <tbody>
                {files.map((f) => (
                  <tr key={f.id}>
                    <td>{f.fileName}</td>
                    <td>{label(f.report)}</td>
                    <td>{f.rowCount}</td>
                    <td>{fmtDate(f.createdAt, true)}</td>
                    <td className="pcRight"><button type="button" className="shopifyRowBtn" onClick={() => action.run(() => downloadFile(`report-exports/files/${f.id}`, f.fileName))}><Download size={13} /> Download</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {editing && <ScheduleEditor schedule={editing} reports={reports} onClose={() => setEditing(null)} onSaved={(m) => { setEditing(null); action.run(async () => {}, m); }} />}
    </div>
  );
}
