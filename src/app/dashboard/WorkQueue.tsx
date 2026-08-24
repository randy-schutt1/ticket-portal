"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusBadge, PriorityTag, OverdueTag } from "@/components/Badges";
import type { TicketSummary } from "@/domain/types";

type Tab = "support" | "project";
type SortKey = "key" | "summary" | "status_label" | "priority" | "assignee" | "submitter" | "due_date_iso";

const PRIORITY_ORDER = ["Blocker", "Critical", "Major", "Minor"];

export default function WorkQueue({
  me,
  initial,
  facets,
}: {
  me: { id: string; display_name: string };
  initial: { support: TicketSummary[]; project: TicketSummary[] };
  facets: {
    supportStatuses: string[];
    projectStatuses: string[];
    supportAssignees: string[];
    projectAssignees: string[];
  };
}) {
  const [tab, setTab] = useState<Tab>("support");
  const [rows, setRows] = useState(initial);
  const [showCompleted, setShowCompleted] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [priorityFilter, setPriorityFilter] = useState<string[]>([]);
  const [assigneeFilter, setAssigneeFilter] = useState<string[]>([]);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "due_date_iso", dir: 1 });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const data = rows[tab];

  /** Show completed changes the SERVER query — it is not a client-side filter,
   *  because the excluded rows were never sent. */
  async function toggleCompleted(next: boolean) {
    setShowCompleted(next);
    setLoading(true);
    const [s, p] = await Promise.all([
      fetch(`/api/dashboard/support?include_completed=${next}`).then((r) => r.json()),
      fetch(`/api/dashboard/pipeline?include_completed=${next}`).then((r) => r.json()),
    ]);
    setRows({ support: s.tickets ?? [], project: p.tickets ?? [] });
    setLoading(false);
  }

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = data.filter((t) => {
      if (overdueOnly && !t.overdue) return false;
      if (statusFilter.length && !statusFilter.includes(t.status)) return false;
      if (priorityFilter.length && !priorityFilter.includes(t.priority)) return false;
      if (assigneeFilter.length && !assigneeFilter.includes(t.assignee ?? "Unassigned")) return false;
      if (!needle) return true;
      return (
        t.key.toLowerCase().includes(needle) ||
        t.summary.toLowerCase().includes(needle) ||
        (t.assignee ?? "").toLowerCase().includes(needle) ||
        (t.submitter ?? "").toLowerCase().includes(needle)
      );
    });
    const { key, dir } = sort;
    return [...out].sort((a, b) => {
      if (key === "priority") {
        return (PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority)) * dir;
      }
      // Sorted on the ISO twin, never the display string: "August 12, 2026"
      // sorts alphabetically, so April would precede January.
      const av = (a[key] ?? "") as string;
      const bv = (b[key] ?? "") as string;
      if (!av) return 1;
      if (!bv) return -1;
      return av.localeCompare(bv) * dir;
    });
  }, [data, q, overdueOnly, statusFilter, priorityFilter, assigneeFilter, sort]);

  const allAssignees = useMemo(
    () => ["Unassigned", ...(tab === "support" ? facets.supportAssignees : facets.projectAssignees)],
    [tab, facets],
  );
  const statuses = tab === "support" ? facets.supportStatuses : facets.projectStatuses;

  async function claimKeys(keys: string[]) {
    if (!keys.length) return;
    setBusy(true);
    const res = await fetch("/api/tickets/claim-bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keys }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setFlash(data.error ?? "Claim failed.");
      return;
    }
    setRows((r) => ({
      support: r.support.map((t) => (keys.includes(t.key) ? { ...t, submitter: me.display_name, submitter_id: me.id } : t)),
      project: r.project.map((t) => (keys.includes(t.key) ? { ...t, submitter: me.display_name, submitter_id: me.id } : t)),
    }));
    setSelected(new Set());
    setFlash(`Claimed ${data.claimed.length} request${data.claimed.length === 1 ? "" : "s"}. Each one is written to the claim log.`);
  }

  function toggleSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: 1 }));
  }

  return (
    <>
      <div className="tab-row" role="tablist">
        <button role="tab" aria-selected={tab === "support"} className="tab" onClick={() => { setTab("support"); setStatusFilter([]); setAssigneeFilter([]); }}>
          Support tickets <span className="count">({rows.support.length})</span>
        </button>
        <button role="tab" aria-selected={tab === "project"} className="tab" onClick={() => { setTab("project"); setStatusFilter([]); setAssigneeFilter([]); }}>
          Project pipeline <span className="count">({rows.project.length})</span>
        </button>
      </div>

      <div className="filter-bar">
        <div className="field-inline" style={{ flex: "1 1 220px" }}>
          <span className="eyebrow">Search</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Key, summary, assignee, submitter" />
        </div>
        <Multi label="Status" options={statuses} selected={statusFilter} onChange={setStatusFilter} />
        <Multi label="Priority" options={PRIORITY_ORDER} selected={priorityFilter} onChange={setPriorityFilter} />
        <Multi label="Assignee" options={allAssignees} selected={assigneeFilter} onChange={setAssigneeFilter} />
        <label className="check">
          <input type="checkbox" checked={showCompleted} onChange={(e) => toggleCompleted(e.target.checked)} />
          Show completed
        </label>
        <label className="check">
          <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} />
          Overdue only
        </label>
        <span className="muted small" style={{ marginLeft: "auto" }}>
          {filtered.length} of {data.length} shown
        </span>
      </div>

      {flash && <p className="notice small" style={{ marginBottom: 14 }}>{flash}</p>}

      {selected.size > 0 && (
        <div className="row" style={{ marginBottom: 14 }}>
          <button className="btn btn-primary" disabled={busy} onClick={() => claimKeys([...selected])}>
            {busy ? "Claiming…" : `Claim selected (${selected.size})`}
          </button>
          <button className="btn btn-quiet" onClick={() => setSelected(new Set())}>Clear selection</button>
        </div>
      )}

      <div className="card">
        <div className="table-wrap">
          <table className="grid">
            <thead>
              <tr>
                <th style={{ width: 34 }}>
                  <input
                    type="checkbox"
                    aria-label="Select all shown"
                    checked={filtered.length > 0 && filtered.every((t) => selected.has(t.key))}
                    onChange={(e) => setSelected(e.target.checked ? new Set(filtered.map((t) => t.key)) : new Set())}
                  />
                </th>
                <Th label="Key" k="key" sort={sort} onSort={toggleSort} />
                <Th label="Summary" k="summary" sort={sort} onSort={toggleSort} />
                <Th label="Status" k="status_label" sort={sort} onSort={toggleSort} />
                <Th label="Priority" k="priority" sort={sort} onSort={toggleSort} />
                <Th label="Assignee" k="assignee" sort={sort} onSort={toggleSort} />
                <Th label="Owned by" k="submitter" sort={sort} onSort={toggleSort} />
                <Th label="Due" k="due_date_iso" sort={sort} onSort={toggleSort} />
                <th />
              </tr>
            </thead>
            <tbody>
              {loading &&
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={`sk-${i}`}>
                    {Array.from({ length: 9 }).map((__, j) => (
                      <td key={j}><span className="skeleton" style={{ display: "block" }} /></td>
                    ))}
                  </tr>
                ))}
              {!loading &&
                filtered.map((t) => (
                  <tr key={t.key} className={t.overdue ? "is-overdue" : undefined}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Select ${t.key}`}
                        checked={selected.has(t.key)}
                        onChange={(e) => {
                          const next = new Set(selected);
                          if (e.target.checked) next.add(t.key); else next.delete(t.key);
                          setSelected(next);
                        }}
                      />
                    </td>
                    <td className="mono"><Link href={`/request/${t.key}`}>{t.key}</Link></td>
                    <td style={{ maxWidth: 360 }}>
                      {t.summary}
                      <div className="small muted mono">{t.status} · {t.application}</div>
                    </td>
                    <td><StatusBadge label={t.status_label} /></td>
                    <td><PriorityTag priority={t.priority} /></td>
                    <td className="small">{t.assignee ?? <span className="muted">Unassigned</span>}</td>
                    <td className="small">{t.submitter ?? <span className="muted">—</span>}</td>
                    <td className="small">
                      {t.due_date ?? <span className="muted">—</span>}
                      {t.overdue && <div style={{ marginTop: 4 }}><OverdueTag /></div>}
                    </td>
                    <td>
                      <button
                        className="btn btn-quiet btn-sm"
                        disabled={busy || t.submitter === me.display_name}
                        onClick={() => claimKeys([t.key])}
                      >
                        {t.submitter === me.display_name ? "Yours" : "Claim"}
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {!loading && filtered.length === 0 && (
          <div className="state" style={{ border: "none" }}>
            <h3>Nothing matches those filters</h3>
            <p className="small">
              {data.length === 0
                ? "This tab has no live work at all. Turn on Show completed to see the history."
                : `All ${data.length} requests in this tab were filtered out. Clearing the search box is usually the fix.`}
            </p>
          </div>
        )}
      </div>
    </>
  );
}

function Th({ label, k, sort, onSort }: { label: string; k: SortKey; sort: { key: SortKey; dir: 1 | -1 }; onSort: (k: SortKey) => void }) {
  const active = sort.key === k;
  return (
    <th aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
      <button onClick={() => onSort(k)}>
        {label}
        <span aria-hidden style={{ opacity: active ? 1 : 0.25 }}>{active && sort.dir === -1 ? "▼" : "▲"}</span>
      </button>
    </th>
  );
}

function Multi({ label, options, selected, onChange }: { label: string; options: string[]; selected: string[]; onChange: (v: string[]) => void }) {
  return (
    <details className="multi">
      <summary>
        {label}
        {selected.length > 0 && <strong> · {selected.length}</strong>}
      </summary>
      <div className="multi-panel">
        <label style={{ borderBottom: "1px solid var(--rule)", paddingBottom: 6, marginBottom: 4 }}>
          <input
            type="checkbox"
            checked={selected.length === options.length && options.length > 0}
            onChange={(e) => onChange(e.target.checked ? [...options] : [])}
          />
          <strong>Select all</strong>
        </label>
        {options.map((o) => (
          <label key={o}>
            <input
              type="checkbox"
              checked={selected.includes(o)}
              onChange={(e) => onChange(e.target.checked ? [...selected, o] : selected.filter((x) => x !== o))}
            />
            {o}
          </label>
        ))}
      </div>
    </details>
  );
}
