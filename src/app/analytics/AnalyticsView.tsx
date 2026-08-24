"use client";
import Link from "next/link";
import { useState } from "react";
import { PriorityTag, StatusBadge } from "@/components/Badges";
import { VolumeLine, BarChart, formatHours } from "@/components/charts";
import type { AnalyticsPayload } from "@/domain/analytics";

type Grouping = "day" | "week" | "month";

export default function AnalyticsView({ data, window }: { data: AnalyticsPayload; window: number }) {
  const [grouping, setGrouping] = useState<Grouping>("week");
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [groupTickets, setGroupTickets] = useState<Record<string, { key: string; summary: string; status_label: string }[]>>({});

  async function drill(id: string) {
    if (openGroup === id) return setOpenGroup(null);
    setOpenGroup(id);
    if (groupTickets[id]) return;
    const res = await fetch(`/api/analytics/category/${encodeURIComponent(id)}?days=${window}`);
    if (!res.ok) return;
    const body = await res.json();
    setGroupTickets((g) => ({ ...g, [id]: body.tickets ?? [] }));
  }

  const s = data.summary;
  const ageTotal = data.age_buckets.green + data.age_buckets.yellow + data.age_buckets.red;

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="row">
          {[30, 90, 180].map((d) => (
            <Link key={d} href={`/analytics?days=${d}`} className={`btn btn-sm ${window === d ? "btn-primary" : "btn-quiet"}`}>
              Last {d} days
            </Link>
          ))}
        </div>
        {/* Surfacing the cache's build time turns a caching decision into a
            visible feature rather than an invisible one. */}
        <span className="muted small">
          Computed {new Date(data.built_at).toLocaleTimeString("en-US")} · cached for 5 minutes
        </span>
      </div>

      <div className="grid-3">
        <Stat label="Open right now" value={s.open} note={`${s.unassigned} unassigned`} />
        <Stat label={`Created in ${window} days`} value={s.created_in_window} delta={s.created_delta_pct} deltaGoodWhenDown />
        <Stat label={`Resolved in ${window} days`} value={s.resolved_in_window} delta={s.resolved_delta_pct} />
        <Stat label="Overdue" value={s.overdue} note={`${Math.round((s.overdue / Math.max(s.open, 1)) * 100)}% of open work`} />
      </div>

      {/* ---------------- panel 4 first: it is the headline ---------------- */}
      <section className="card">
        <div className="card-head">
          <h2>Created vs resolved</h2>
          <span className="muted small">The gap is the story: if created runs above resolved, the backlog grows.</span>
          <span className="row" style={{ marginLeft: "auto", gap: 4 }}>
            {(["day", "week", "month"] as Grouping[]).map((g) => (
              <button key={g} className={`btn btn-sm ${grouping === g ? "btn-primary" : "btn-quiet"}`} onClick={() => setGrouping(g)}>
                {g === "day" ? "30 days" : g === "week" ? "12 weeks" : "6 months"}
              </button>
            ))}
          </span>
        </div>
        <div className="card-body">
          <VolumeLine points={data.volume[grouping]} unitLabel={grouping} />
        </div>
      </section>

      <div className="grid-2">
        {/* ------------------------ panel 2: SLA ------------------------ */}
        <section className="card">
          <div className="card-head">
            <h2>SLA compliance</h2>
            <span className="muted small">Target {data.sla.target_pct}%</span>
          </div>
          <div className="card-body">
            <p className="stat-hero" style={{
              color: data.sla.compliance_pct >= data.sla.target_pct ? "var(--age-green)" : "var(--age-amber)",
            }}>
              {data.sla.compliance_pct}%
            </p>
            <p className="muted small" style={{ marginTop: 4 }}>
              {data.sla.within} of {data.sla.measured} resolved requests met their priority&apos;s
              budget · {data.sla.breached} breached · {data.sla.target_pct - data.sla.compliance_pct > 0
                ? `${Math.round((data.sla.target_pct - data.sla.compliance_pct) * 10) / 10} points below target`
                : "above target"}
            </p>
            <div className="table-wrap" style={{ marginTop: 14 }}>
              <table className="grid">
                <thead>
                  <tr><th>Priority</th><th>Budget</th><th>Measured on</th><th>Within budget</th></tr>
                </thead>
                <tbody>
                  {data.sla.by_priority.map((p) => (
                    <tr key={p.priority}>
                      <td><PriorityTag priority={p.priority} /></td>
                      <td className="small">
                        {p.budget_hours}h{" "}
                        <span className="muted">
                          {p.priority === "Blocker" || p.priority === "Critical" ? "calendar" : "business"}
                        </span>
                      </td>
                      <td className="small">{p.measured}</td>
                      <td className="small">{p.measured ? `${p.compliance_pct}%` : <span className="muted">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* -------------------- panel 3: age buckets -------------------- */}
        <section className="card">
          <div className="card-head">
            <h2>How long open work has been waiting</h2>
            <span className="muted small">Open support tickets only</span>
          </div>
          <div className="card-body">
            <div className="age-bar" role="img" aria-label={`${data.age_buckets.green} fresh, ${data.age_buckets.yellow} ageing, ${data.age_buckets.red} stale`}>
              {data.age_buckets.green > 0 && (
                <div className="age-seg age-green" style={{ flex: data.age_buckets.green }}>{data.age_buckets.green}</div>
              )}
              {data.age_buckets.yellow > 0 && (
                <div className="age-seg age-amber" style={{ flex: data.age_buckets.yellow }}>{data.age_buckets.yellow}</div>
              )}
              {data.age_buckets.red > 0 && (
                <div className="age-seg age-red" style={{ flex: data.age_buckets.red }}>{data.age_buckets.red}</div>
              )}
            </div>
            <div className="legend" style={{ marginTop: 12 }}>
              <span><i style={{ background: "var(--age-green)" }} />0–{data.age_buckets.green_max_days} days</span>
              <span><i style={{ background: "var(--age-amber)" }} />{data.age_buckets.green_max_days + 1}–{data.age_buckets.yellow_max_days} days</span>
              <span><i style={{ background: "var(--age-red)" }} />{data.age_buckets.yellow_max_days + 1}+ days</span>
            </div>
            <p className="muted small" style={{ marginTop: 12 }}>
              {Math.round((data.age_buckets.red / Math.max(ageTotal, 1)) * 100)}% of open support work
              has been waiting longer than {data.age_buckets.yellow_max_days} days. Both thresholds
              are admin-editable, which is why they are read from settings rather than hardcoded.
              Project work is excluded — a 7-day threshold says nothing about a six-month project.
            </p>
          </div>
        </section>
      </div>

      {/* ----------------- panel 1: critical open table ----------------- */}
      <section className="card">
        <div className="card-head">
          <h2>Blockers and criticals still open</h2>
          <span className="muted small">Oldest first — these need attention now</span>
        </div>
        <div className="table-wrap">
          <table className="grid">
            <thead>
              <tr><th>Key</th><th>Summary</th><th>Status</th><th>Priority</th><th>Age</th><th>Assignee</th><th>Expected by</th></tr>
            </thead>
            <tbody>
              {data.critical_open.map((t) => (
                <tr key={t.key} className={t.overdue ? "is-overdue" : undefined}>
                  <td className="mono"><Link href={`/request/${t.key}`}>{t.key}</Link></td>
                  <td style={{ maxWidth: 380 }}>{t.summary}</td>
                  <td><StatusBadge label={t.status_label} /></td>
                  <td><PriorityTag priority={t.priority} /></td>
                  <td className="small">{t.age_days}d</td>
                  <td className="small">{t.assignee ?? <span className="muted">Unassigned</span>}</td>
                  <td className="small">{t.due_date ?? <span className="muted">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data.critical_open.length === 0 && (
          <div className="state" style={{ border: "none" }}>
            <h3>No open blockers or criticals</h3>
            <p className="small">Genuinely good news, and rare enough to be worth checking twice.</p>
          </div>
        )}
      </section>

      <div className="grid-2">
        {/* -------------- panel 5: resolution by priority -------------- */}
        <section className="card">
          <div className="card-head">
            <h2>How long a requester actually waits</h2>
            <span className="muted small">Elapsed time, all priorities on one scale</span>
          </div>
          <div className="card-body">
            <BarChart
              axisLabel="average elapsed time from filing to resolution"
              valueFormat={formatHours}
              bars={data.resolution_by_priority
                .filter((r) => r.measured > 0)
                .map((r) => ({ label: r.priority, value: r.avg_hours, note: `${r.measured} resolved` }))}
            />
            <p className="muted small" style={{ marginTop: 8 }}>
              Deliberately elapsed hours for every priority. The SLA table above uses each
              priority&apos;s own basis — business hours for Major and Minor — but mixing bases
              in one bar chart would make Major look faster than Critical, which is false.
            </p>
          </div>
        </section>

        {/* ---------------- panel 7a: top categories ------------------- */}
        <section className="card">
          <div className="card-head">
            <h2>Where the work comes from</h2>
            <span className="muted small">By system</span>
          </div>
          <div className="card-body">
            <BarChart
              axisLabel="requests filed against each system"
              bars={data.categories.slice(0, 8).map((c) => ({
                label: c.application,
                value: c.count,
                note: `${c.open} still open`,
              }))}
            />
          </div>
        </section>
      </div>

      {/* --------------------- panel 6: by team --------------------- */}
      <section className="card">
        <div className="card-head">
          <h2>By team</h2>
          <span className="muted small">Sorted by open volume — the top row is carrying the load</span>
        </div>
        <div className="table-wrap">
          <table className="grid">
            <thead>
              <tr>
                <th>Team</th><th>Open</th><th>Resolved</th><th>Avg resolution</th>
                <th>Fresh</th><th>Ageing</th><th>Stale</th><th>Overdue</th>
              </tr>
            </thead>
            <tbody>
              {data.by_team.map((t) => (
                <tr key={t.team}>
                  <td>{t.team}</td>
                  <td><strong>{t.open}</strong></td>
                  <td>{t.resolved}</td>
                  <td className="small">{t.avg_resolution_hours === null ? <span className="muted">—</span> : formatHours(t.avg_resolution_hours)}</td>
                  <td style={{ color: "var(--age-green)" }}>{t.green}</td>
                  <td style={{ color: "var(--age-amber)" }}>{t.yellow}</td>
                  <td style={{ color: "var(--age-red)" }}>{t.red}</td>
                  <td>{t.overdue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ----------------- panel 7b: repeat incidents ---------------- */}
      <section className="card">
        <div className="card-head">
          <h2>The same thing keeps happening</h2>
          <span className="muted small">
            {data.repeat_groups.length} groups of 3 or more near-identical requests
          </span>
        </div>
        <div className="card-body">
          {data.repeat_groups.length === 0 ? (
            <div className="state" style={{ border: "none" }}>
              <h3>No repeat groups in this window</h3>
              <p className="small">Either the window is too short or the requests really are all different.</p>
            </div>
          ) : (
            <>
              <p className="muted small" style={{ marginTop: 0 }}>
                Grouped by Jaccard similarity over the summary text, with ticket keys and
                digits stripped. The shared words are listed so you can judge the grouping
                yourself rather than take the count on faith.
              </p>
              <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {data.repeat_groups.slice(0, 8).map((gr) => (
                  <li key={gr.id} style={{ borderTop: "1px solid var(--rule)", padding: "12px 0" }}>
                    <button
                      className="row"
                      onClick={() => drill(gr.id)}
                      aria-expanded={openGroup === gr.id}
                      style={{ all: "unset", cursor: "pointer", display: "flex", gap: 12, width: "100%", alignItems: "baseline" }}
                    >
                      <strong style={{ fontSize: "1.6rem", fontFamily: "var(--font-display)", minWidth: 44 }}>
                        {gr.count}
                      </strong>
                      <span style={{ flex: 1 }}>
                        {gr.label}
                        <div className="muted small">
                          {gr.open_count} still open · shared terms:{" "}
                          <span className="mono">{gr.shared_terms.join(" · ")}</span>
                        </div>
                      </span>
                      <span aria-hidden className="muted">{openGroup === gr.id ? "▲" : "▼"}</span>
                    </button>
                    {openGroup === gr.id && (
                      <div style={{ marginTop: 10, paddingLeft: 56 }}>
                        {!groupTickets[gr.id] ? (
                          <span className="skeleton" style={{ display: "block", width: "60%" }} />
                        ) : (
                          <ul className="small" style={{ margin: 0, paddingLeft: 16 }}>
                            {groupTickets[gr.id].map((t) => (
                              <li key={t.key} style={{ marginBottom: 4 }}>
                                <Link href={`/request/${t.key}`} className="mono">{t.key}</Link> — {t.summary}{" "}
                                <span className="muted">({t.status_label})</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function Stat({
  label, value, note, delta, deltaGoodWhenDown,
}: {
  label: string; value: number; note?: string; delta?: number | null; deltaGoodWhenDown?: boolean;
}) {
  const good = delta == null ? null : deltaGoodWhenDown ? delta <= 0 : delta >= 0;
  return (
    <div className="stat-tile">
      <span className="eyebrow">{label}</span>
      <div className="stat-value">{value}</div>
      {note && <div className="muted small">{note}</div>}
      {delta != null && (
        <div className="stat-delta" style={{ color: good ? "var(--age-green)" : "var(--age-amber)" }}>
          {delta > 0 ? "▲" : "▼"} {Math.abs(delta)}% vs the previous window
        </div>
      )}
    </div>
  );
}
