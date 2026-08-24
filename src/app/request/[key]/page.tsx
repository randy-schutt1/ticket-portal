import Link from "next/link";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import PipelineBar from "@/components/PipelineBar";
import { StatusBadge, PriorityTag, OverdueTag } from "@/components/Badges";
import { requireUser } from "@/lib/session";
import { getDetail } from "@/adapters/tracker";
import { FALLBACK_REPORTER } from "@/adapters/directory";
import { loadStatusConfig, stepsFor, isHoldLabel } from "@/domain/status";
import { canSeeQueue } from "@/domain/personas";
import CommentBox from "./CommentBox";

export const dynamic = "force-dynamic";

/** The screenshot the README leads with. The pipeline bar explains the whole
 *  product in one image, so everything else on this page defers to it. */
export default async function RequestDetail({ params }: { params: Promise<{ key: string }> }) {
  const user = await requireUser();
  const { key } = await params;
  const t = getDetail(key);
  if (!t) notFound();

  const cfg = loadStatusConfig();
  const steps = stepsFor(t.is_project, cfg);
  const onHold = isHoldLabel(t.status_label);
  const filedUnderService = t.reporter === FALLBACK_REPORTER.display_name;

  return (
    <Shell user={user}>
      <header className="page-head">
        <div>
          <p className="eyebrow">
            <Link href="/my-requests">My requests</Link> / {t.is_project ? "Project" : "Support request"}
          </p>
          <h1 style={{ maxWidth: "24ch" }}>{t.summary}</h1>
          <div className="row" style={{ marginTop: 10 }}>
            <span className="mono">{t.key}</span>
            <StatusBadge label={t.status_label} />
            <PriorityTag priority={t.priority} />
            {t.overdue && <OverdueTag />}
          </div>
        </div>
        {canSeeQueue(user.role) && (
          <Link href="/dashboard" className="btn btn-quiet">Back to the queue</Link>
        )}
      </header>

      <section className="card" aria-labelledby="progress-h">
        <div className="card-head">
          <h2 id="progress-h">Where your request is</h2>
          <span className="muted small">
            {t.is_project ? "Seven-step project pipeline" : "Four-step support pipeline"} · step{" "}
            {t.pipeline_step + 1} of {steps.length}
          </span>
        </div>
        <div className="card-body">
          <PipelineBar
            steps={steps}
            step={t.pipeline_step}
            onHold={onHold}
            label={t.status_label}
            description={t.status_desc}
          />
          {onHold && (
            <p className="small muted" style={{ marginTop: 14 }}>
              On hold is a state your request is <em>in</em>, not a stage it has reached —
              which is why it is drawn on the current station rather than as a step of its
              own further down the line.
            </p>
          )}
        </div>
      </section>

      <div className="grid-2" style={{ marginTop: 16, alignItems: "start" }}>
        <div className="stack">
          <section className="card">
            <div className="card-head"><h2>Details</h2></div>
            <div className="card-body">
              <p style={{ whiteSpace: "pre-wrap", marginTop: 0 }}>{t.description}</p>
              {t.project_fields && (
                <dl className="small" style={{ marginTop: 20 }}>
                  <Field label="Project leader" value={t.project_fields.leader} />
                  <Field label="Program" value={t.project_fields.program} />
                  <Field label="High-level requirements" value={t.project_fields.requirements} />
                  <Field label="Business case" value={`${t.project_fields.business_case_type} — ${t.project_fields.business_case}`} />
                </dl>
              )}
            </div>
          </section>

          {t.attachments.length > 0 && (
            <section className="card">
              <div className="card-head"><h2>Attachments</h2></div>
              <div className="card-body stack">
                {t.attachments.map((a) => (
                  <div key={a.id}>
                    {/* is_image is precomputed server-side, so the choice between
                        an inline preview and a download link never involves
                        sniffing MIME strings in the browser. */}
                    {a.is_image ? (
                      <figure style={{ margin: 0 }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/tickets/${t.key}/attachments/${a.id}`}
                          alt={a.filename}
                          style={{ maxWidth: "100%", border: "1px solid var(--rule)", borderRadius: 3 }}
                        />
                        <figcaption className="small muted" style={{ marginTop: 6 }}>
                          {a.filename} · {formatBytes(a.size)} ·{" "}
                          <a href={`/api/tickets/${t.key}/attachments/${a.id}?download=true`}>Download</a>
                        </figcaption>
                      </figure>
                    ) : (
                      <p style={{ margin: 0 }}>
                        <a href={`/api/tickets/${t.key}/attachments/${a.id}?download=true`}>{a.filename}</a>{" "}
                        <span className="muted small">{formatBytes(a.size)} · {a.mime_type}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="card" aria-labelledby="comments-h">
            <div className="card-head">
              <h2 id="comments-h">Conversation</h2>
              <span className="muted small">{t.comments.length} {t.comments.length === 1 ? "message" : "messages"}</span>
            </div>
            <div className="card-body">
              {t.comments.length === 0 ? (
                <p className="muted small" style={{ margin: "0 0 16px" }}>
                  Nothing has been said about this yet. If you have more detail, adding it
                  here is faster than waiting to be asked.
                </p>
              ) : (
                <ol style={{ listStyle: "none", padding: 0, margin: "0 0 20px", maxHeight: 380, overflowY: "auto" }}>
                  {t.comments.map((c, i) => (
                    <li key={i} style={{ padding: "12px 0", borderTop: i ? "1px solid var(--rule)" : "none" }}>
                      <div className="row" style={{ gap: 8, marginBottom: 3 }}>
                        <strong className="small">{c.author}</strong>
                        <span className="muted small">{c.created}</span>
                      </div>
                      <p style={{ margin: 0 }}>{c.body}</p>
                    </li>
                  ))}
                </ol>
              )}
              <CommentBox ticketKey={t.key} />
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="card">
            <div className="card-head"><h2>Who and when</h2></div>
            <div className="card-body">
              <dl className="small" style={{ margin: 0 }}>
                <Field label="Submitted by" value={t.submitter ?? "Unknown"} />
                <Field
                  label="Filed in the tracker under"
                  value={t.reporter ?? "Unknown"}
                  note={
                    filedUnderService
                      ? "This person has no licence on the underlying tracker, so the ticket is filed under a service account and the real submitter is recorded in the portal's own store. Without that second record the request would be untraceable back to whoever filed it."
                      : undefined
                  }
                />
                <Field label="Assigned to" value={t.assignee ?? "Unassigned"} />
                <Field label="Team" value={t.team} />
                <Field label="System" value={t.application} />
                <Field label="Component" value={t.component} />
                <Field label="Request type" value={t.request_type} />
                <Field label="Opened" value={t.created} />
                <Field label="Expected by" value={t.due_date ?? "No date set"} />
                <Field label="Last activity" value={t.updated} />
              </dl>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>History</h2>
              <span className="muted small">In plain language</span>
            </div>
            <div className="card-body">
              <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {t.history.map((h, i) => (
                  <li key={i} style={{ display: "grid", gridTemplateColumns: "12px 1fr", gap: 12, paddingBottom: 14 }}>
                    <span aria-hidden style={{
                      width: 9, height: 9, marginTop: 6, borderRadius: "50%",
                      background: i === t.history.length - 1 ? "var(--focus)" : "var(--rule-strong)",
                      boxShadow: i < t.history.length - 1 ? "0 16px 0 -4px var(--rule)" : undefined,
                    }} />
                    <span>
                      <strong className="small">{h.to_label}</strong>
                      <div className="muted small">
                        {h.date}
                        {canSeeQueue(user.role) && (
                          <span className="mono"> · {h.from_status ? `${h.from_status} → ` : ""}{h.to_status}</span>
                        )}
                      </div>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {t.claim_log.length > 0 && (
            <section className="card">
              <div className="card-head">
                <h2>Claim log</h2>
                <span className="muted small">Append-only</span>
              </div>
              <div className="card-body small stack">
                {t.claim_log.map((c, i) => (
                  <p key={i} style={{ margin: 0 }}>
                    <strong>{c.actor_name}</strong> claimed this from{" "}
                    {c.old_submitter ?? "nobody"} · <span className="muted">{c.date}</span>
                  </p>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </Shell>
  );
}

function Field({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div style={{ paddingBottom: 12 }}>
      <dt className="eyebrow">{label}</dt>
      <dd style={{ margin: 0 }}>{value}</dd>
      {note && <p className="muted small" style={{ margin: "5px 0 0" }}>{note}</p>}
    </div>
  );
}

function formatBytes(n: number) {
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
}
