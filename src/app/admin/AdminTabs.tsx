"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Person } from "@/domain/types";

type Settings = Record<string, unknown>;
const TABS = ["Users", "Status labels", "Pipeline & SLA", "Request types", "Analytics", "Branding"] as const;
type Tab = (typeof TABS)[number];

export default function AdminTabs({ users, settings, me }: { users: Person[]; settings: Settings; me: string }) {
  const [tab, setTab] = useState<Tab>("Status labels");
  return (
    <>
      <div className="tab-row" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className="tab" onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === "Users" && <UsersTab users={users} me={me} />}
      {tab === "Status labels" && <StatusLabelsTab settings={settings} />}
      {tab === "Pipeline & SLA" && (
        <div className="stack">
          <JsonSetting k="PIPELINE_STEPS" title="Support pipeline steps" value={settings.PIPELINE_STEPS}
            help="Four steps. Every label the support map produces must appear here — except On Hold, which is a state, not a stage." />
          <JsonSetting k="PROJECT_PIPELINE_STEPS" title="Project pipeline steps" value={settings.PROJECT_PIPELINE_STEPS}
            help="Seven steps. Hold is deliberately absent; it pins to an existing step through the table below." />
          <JsonSetting k="PROJECT_LABEL_STEPS" title="Project label → step index" value={settings.PROJECT_LABEL_STEPS}
            help="Kept separate from the step array so a label can point at a step it isn't named after. Hold → 4 is the case that needs it." />
          <JsonSetting k="SLA_HOURS" title="SLA budget per priority (hours)" value={settings.SLA_HOURS}
            help="Blocker and Critical are calendar hours; Major and Minor are business hours, weekdays 08:00–17:00." />
          <JsonSetting k="SLA_TARGET_PCT" title="SLA compliance target (%)" value={settings.SLA_TARGET_PCT} />
          <JsonSetting k="AGE_THRESHOLDS" title="Age bucket thresholds (days)" value={settings.AGE_THRESHOLDS}
            help="Green up to the first number, amber up to the second, red beyond. Read from here by the analytics page, not hardcoded." />
        </div>
      )}
      {tab === "Request types" && (
        <div className="stack">
          <JsonSetting k="REQUEST_TYPES" title="Request types" value={settings.REQUEST_TYPES} />
          <JsonSetting k="APPLICATIONS" title="Systems" value={settings.APPLICATIONS} />
          <JsonSetting k="COMPONENTS" title="Components" value={settings.COMPONENTS} />
          <JsonSetting k="TEAMS" title="Teams" value={settings.TEAMS} />
          <JsonSetting k="PROGRAMS" title="Programs" value={settings.PROGRAMS} />
          <JsonSetting k="BUSINESS_CASE_TYPES" title="Business case types" value={settings.BUSINESS_CASE_TYPES} />
        </div>
      )}
      {tab === "Analytics" && (
        <JsonSetting k="ANALYTICS" title="Analytics settings" value={settings.ANALYTICS}
          help="Default range, per-panel visibility, and the repeat-incident clustering threshold and minimum group size." />
      )}
      {tab === "Branding" && <JsonSetting k="BRANDING" title="Branding" value={settings.BRANDING} />}
    </>
  );
}

/* ---------------------------------------------------------- status labels */

function StatusLabelsTab({ settings }: { settings: Settings }) {
  return (
    <div className="stack">
      <p className="notice small">
        <strong>This is the lead feature, editable.</strong> The support map collapses
        fourteen raw tracker statuses into five labels; the project map translates a
        different board. Note that <span className="mono">Backlog</span> means
        &ldquo;Submitted&rdquo; on one and &ldquo;Requirements Gathering&rdquo; on the
        other — the same raw status translating differently depending on which board the
        ticket lives on is the whole argument for two maps rather than one merged table.
        Change a label here and every list, badge and progress bar follows on the next
        page load.
      </p>
      <JsonSetting
        k="STATUS_LABELS"
        title="Support map — raw status → [label, sentence]"
        value={settings.STATUS_LABELS}
        help="The sentence is written for the person who is waiting. It is most of the product."
        rows={18}
      />
      <JsonSetting
        k="PROJECT_STATUS_LABELS"
        title="Project map — raw status → label"
        value={settings.PROJECT_STATUS_LABELS}
        rows={12}
      />
    </div>
  );
}

/* ------------------------------------------------------------ JSON editor */

function JsonSetting({
  k, title, value, help, rows = 8,
}: { k: string; title: string; value: unknown; help?: string; rows?: number }) {
  const router = useRouter();
  const [text, setText] = useState(JSON.stringify(value, null, 2));
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      setMsg({ kind: "err", text: "That isn't valid JSON. Nothing was saved." });
      return;
    }
    setBusy(true);
    const res = await fetch(`/api/admin/settings/${k}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value: parsed }),
    });
    setBusy(false);
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      setMsg({ kind: "err", text: b.error ?? `Save failed (${res.status}).` });
      return;
    }
    setMsg({ kind: "ok", text: "Saved. The cache was invalidated in the same call, so it is live now." });
    router.refresh();
  }

  async function reset() {
    setBusy(true);
    const res = await fetch(`/api/admin/settings/${k}/reset`, { method: "POST" });
    setBusy(false);
    if (!res.ok) return setMsg({ kind: "err", text: "Reset failed." });
    const b = await res.json();
    setText(JSON.stringify(b.value, null, 2));
    setMsg({ kind: "ok", text: "Restored to the seed default." });
    router.refresh();
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>{title}</h2>
        <span className="muted small mono">{k}</span>
      </div>
      <div className="card-body">
        {help && <p className="muted small" style={{ marginTop: 0 }}>{help}</p>}
        <textarea
          className="mono"
          value={text}
          rows={rows}
          onChange={(e) => setText(e.target.value)}
          style={{ minHeight: rows * 20, fontSize: 12.5 }}
          spellCheck={false}
          aria-label={`${title} JSON`}
        />
        {msg && (
          <p className={`small ${msg.kind === "err" ? "field-error" : ""}`} style={{ color: msg.kind === "ok" ? "var(--age-green)" : undefined }}>
            {msg.text}
          </p>
        )}
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn btn-primary" onClick={save} disabled={busy}>Save</button>
          {/* An admin who breaks the status map should be one click from a
              working portal, not one database edit. */}
          <button className="btn btn-quiet" onClick={reset} disabled={busy}>Reset to default</button>
        </div>
      </div>
    </section>
  );
}

/* ----------------------------------------------------------------- users */

function UsersTab({ users, me }: { users: Person[]; me: string }) {
  const router = useRouter();
  const [rows, setRows] = useState(users);
  const [error, setError] = useState<string | null>(null);

  async function patch(id: string, body: Record<string, boolean>) {
    const res = await fetch(`/api/admin/users/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const b = await res.json().catch(() => ({}));
    if (!res.ok) return setError(b.error ?? "Update failed.");
    setError(null);
    setRows((r) => r.map((u) => (u.id === id ? b.user : u)));
    router.refresh();
  }

  async function remove(id: string) {
    const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
    const b = await res.json().catch(() => ({}));
    if (!res.ok) return setError(b.error ?? "Delete failed.");
    setError(null);
    setRows((r) => r.filter((u) => u.id !== id));
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>Users</h2>
        <span className="muted small">
          Blocking is separate from deletion on purpose — disabling someone must not lose
          the audit trail attached to their name.
        </span>
      </div>
      {error && <p className="notice notice-error small" style={{ margin: 16 }}>{error}</p>}
      <div className="table-wrap">
        <table className="grid">
          <thead>
            <tr><th>Name</th><th>Directory id</th><th>Team</th><th>Tracker licence</th><th>Admin</th><th>Blocked</th><th /></tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td>{u.display_name}<div className="muted small mono">{u.email}</div></td>
                <td className="mono small">{u.id}</td>
                <td className="small">{u.team}</td>
                <td className="small">{u.has_tracker_account ? "Yes" : <span className="badge badge-hold">No</span>}</td>
                <td>
                  <input type="checkbox" checked={u.is_admin} disabled={u.id === me}
                    aria-label={`Administrator: ${u.display_name}`}
                    onChange={(e) => patch(u.id, { is_admin: e.target.checked })} />
                </td>
                <td>
                  <input type="checkbox" checked={u.is_blocked} disabled={u.id === me}
                    aria-label={`Blocked: ${u.display_name}`}
                    onChange={(e) => patch(u.id, { is_blocked: e.target.checked })} />
                </td>
                <td>
                  <button className="btn btn-quiet btn-sm" disabled={u.id === me} onClick={() => remove(u.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
