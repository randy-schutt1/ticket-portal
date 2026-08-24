"use client";
import Link from "next/link";
import { useState } from "react";
import ValueCalculator from "./ValueCalculator";

type Options = {
  request_types: string[];
  applications: string[];
  components: string[];
  teams: string[];
  programs: string[];
  business_case_types: string[];
};
type User = { display_name: string; email: string; team: string; has_tracker_account: boolean };

/**
 * THE PROGRESSIVE FORM.
 *
 * One question up front decides which questionnaire you get. Nothing else is
 * visible until it is answered, so a person filing a password-reset request
 * never scrolls past "business case type".
 *
 * The priority options state the impact AND the expected turnaround, so people
 * self-triage honestly instead of picking the top option by default. That copy
 * is the whole mechanism; a bare Low/Medium/High select would not work.
 */
const PRIORITIES = [
  { value: "Blocker", label: "Blocker — production down, revenue loss, customers severely impacted (8–24 hours)" },
  { value: "Critical", label: "Critical — major functionality impaired, but there is a workaround (1–2 business days)" },
  { value: "Major", label: "Major — a standard issue with limited business impact (3–5 business days)" },
  { value: "Minor", label: "Minor — how-to and access requests, no functional impact (5–10 business days)" },
];

const MAX_SUMMARY = 120;

export default function SubmitForm({ user, options }: { user: User; options: Options }) {
  const [kind, setKind] = useState<"" | "support" | "project">("");
  const [summary, setSummary] = useState("");
  const [application, setApplication] = useState("");
  const [requestType, setRequestType] = useState("");
  const [businessCase, setBusinessCase] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<null | {
    key: string;
    summary: string;
    attachment_errors: { filename: string; reason: string }[];
    filed_under_service_account: boolean;
  }>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    const form = new FormData(e.currentTarget);
    form.set("request_kind", kind);
    // multipart, not base64 in JSON
    const res = await fetch("/api/tickets", { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setErrors(data.fields ?? { _: data.error ?? `Something went wrong (${res.status}).` });
      return;
    }
    setDone({
      key: data.ticket.key,
      summary: data.ticket.summary,
      attachment_errors: data.attachment_errors ?? [],
      filed_under_service_account: data.filed_under_service_account,
    });
  }

  /* On success the form is REPLACED, not navigated away from — the reference
     number is the one thing the person needs to keep. */
  if (done) {
    return (
      <section className="card">
        <div className="card-head"><h2>Request received</h2></div>
        <div className="card-body stack">
          <p className="stat-hero mono" style={{ color: "var(--accent)" }}>{done.key}</p>
          <p style={{ margin: 0 }}>
            <strong>{done.summary}</strong>
          </p>
          <p className="muted" style={{ margin: 0 }}>
            Keep that reference. You can watch it move along the pipeline at any time —
            nobody needs to be chased for an update.
          </p>
          {done.filed_under_service_account && (
            <p className="notice small" style={{ margin: 0 }}>
              You have no licence on the underlying tracker, so this was filed under the
              portal&apos;s service account and your name was recorded separately. It still
              shows up under My requests, and the detail page names you as the submitter.
            </p>
          )}
          {done.attachment_errors.length > 0 && (
            <div className="notice notice-warn small">
              <strong>The request was created, but some files did not attach:</strong>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {done.attachment_errors.map((a) => (
                  <li key={a.filename}>{a.filename} — {a.reason}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="row">
            <Link href={`/request/${done.key}`} className="btn btn-primary">See where it is</Link>
            <button className="btn btn-quiet" onClick={() => { setDone(null); setKind(""); setSummary(""); }}>
              Submit another
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <section className="card">
        <div className="card-head"><h2>What type of request is this?</h2></div>
        <div className="card-body">
          <div className="grid-2">
            <KindCard
              selected={kind === "support"}
              onSelect={() => setKind("support")}
              title="Support"
              blurb="Something is broken, you need access, or you have a question. Days, not months."
            />
            <KindCard
              selected={kind === "project"}
              onSelect={() => setKind("project")}
              title="Project"
              blurb="A new capability or a change worth planning. Goes through a business case first."
            />
          </div>
        </div>
      </section>

      {kind && (
        <>
          {errors._ && <p className="notice notice-error small" style={{ marginTop: 16 }}>{errors._}</p>}

          <section className="card" style={{ marginTop: 16 }}>
            <div className="card-head">
              <h2>{kind === "support" ? "About the problem" : "About the project"}</h2>
              <span className="muted small">Submitting as {user.display_name}</span>
            </div>
            <div className="card-body">
              <label className="field">
                <span className="label-text">One-line summary</span>
                <input
                  name="summary"
                  type="text"
                  value={summary}
                  maxLength={MAX_SUMMARY}
                  aria-invalid={!!errors.summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder={
                    kind === "support"
                      ? "Timeout when opening large accounts in the Billing Engine"
                      : "Consolidate billing exports into one nightly job"
                  }
                />
                <span className="hint">{summary.length} / {MAX_SUMMARY} characters</span>
                {errors.summary && <span className="field-error">{errors.summary}</span>}
              </label>

              <SelectWithOther
                name="application"
                label="Which system does this relate to?"
                values={options.applications}
                value={application}
                onChange={setApplication}
                error={errors.application}
              />

              {kind === "support" && (
                <>
                  <SelectWithOther
                    name="request_type"
                    label="What kind of request is it?"
                    values={options.request_types.filter((r) => r !== "Other")}
                    value={requestType}
                    onChange={setRequestType}
                    error={errors.request_type}
                  />
                  <label className="field">
                    <span className="label-text">Component (if you know it)</span>
                    <select name="component" defaultValue="">
                      <option value="">Not sure</option>
                      {options.components.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span className="label-text">What is happening?</span>
                    <textarea
                      name="description"
                      aria-invalid={!!errors.description}
                      placeholder="What you did, what you expected, what happened instead. Rough is fine — it saves us coming back to ask."
                    />
                    {errors.description && <span className="field-error">{errors.description}</span>}
                  </label>
                  <label className="field">
                    <span className="label-text">How urgent is it?</span>
                    <select name="priority" defaultValue="Major" aria-invalid={!!errors.priority}>
                      {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                    </select>
                    <span className="hint">
                      Each option says what it means and how long it takes, so you can pick
                      honestly rather than defensively.
                    </span>
                    {errors.priority && <span className="field-error">{errors.priority}</span>}
                  </label>
                </>
              )}

              {kind === "project" && (
                <>
                  <label className="field">
                    <span className="label-text">Who will lead this?</span>
                    <input name="leader" type="text" defaultValue={user.display_name} />
                  </label>
                  <label className="field">
                    <span className="label-text">Program</span>
                    <select name="program" defaultValue={options.programs[0]}>
                      {options.programs.map((p) => <option key={p}>{p}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span className="label-text">What problem are you solving?</span>
                    <textarea
                      name="problem_statement"
                      aria-invalid={!!errors.problem_statement}
                      placeholder="Describe the situation today and why it is a problem, not the solution you have in mind."
                    />
                    {errors.problem_statement && <span className="field-error">{errors.problem_statement}</span>}
                  </label>
                  <label className="field">
                    <span className="label-text">High-level requirements</span>
                    <textarea name="requirements" placeholder="What has to be true for this to be finished?" />
                  </label>
                  <label className="field">
                    <span className="label-text">Type of business case</span>
                    <select name="business_case_type" defaultValue={options.business_case_types[0]}>
                      {options.business_case_types.map((b) => <option key={b}>{b}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span className="label-text">Business case</span>
                    <textarea
                      name="business_case"
                      value={businessCase}
                      onChange={(e) => setBusinessCase(e.target.value)}
                      placeholder="What is this worth, and how did you get to that number?"
                    />
                  </label>
                  <ValueCalculator onAdd={(line) => setBusinessCase((b) => (b ? `${b}\n${line}` : line))} />
                </>
              )}

              <label className="field">
                <span className="label-text">Team</span>
                <select name="team" defaultValue={user.team}>
                  {options.teams.map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>

              <label className="field">
                <span className="label-text">Attachments</span>
                <input type="file" name="attachments" multiple />
                <span className="hint">
                  Up to 8 MB each, uploaded as multipart form data. This demo records the
                  file metadata and does not store the bytes.
                </span>
              </label>

              <div className="row">
                <button className="btn btn-primary" disabled={busy}>
                  {busy ? "Submitting…" : "Submit request"}
                </button>
                <button type="button" className="btn btn-quiet" onClick={() => setKind("")}>
                  Start over
                </button>
              </div>
            </div>
          </section>
        </>
      )}
    </form>
  );
}

function KindCard({ selected, onSelect, title, blurb }: { selected: boolean; onSelect: () => void; title: string; blurb: string }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className="card"
      style={{
        textAlign: "left", cursor: "pointer", padding: "16px", font: "inherit", color: "inherit",
        borderColor: selected ? "var(--accent)" : undefined,
        borderWidth: selected ? 2 : 1,
        background: selected ? "var(--accent-soft)" : undefined,
      }}
    >
      <span className="eyebrow" style={{ color: selected ? "var(--accent)" : undefined }}>
        {selected ? "Selected" : "Choose"}
      </span>
      <h3 style={{ margin: "3px 0 6px" }}>{title}</h3>
      <p className="small muted" style={{ margin: 0 }}>{blurb}</p>
    </button>
  );
}

/** A fixed dropdown must not be a dead end: "Other" reveals a free-text input. */
function SelectWithOther({
  name, label, values, value, onChange, error,
}: {
  name: string; label: string; values: string[];
  value: string; onChange: (v: string) => void; error?: string;
}) {
  return (
    <label className="field">
      <span className="label-text">{label}</span>
      <select name={name} value={value} aria-invalid={!!error} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose one…</option>
        {values.map((v) => <option key={v}>{v}</option>)}
        <option value="Other">Other — let me type it</option>
      </select>
      {value === "Other" && (
        <input
          name={`${name}_other`}
          type="text"
          style={{ marginTop: 8 }}
          placeholder="Type it here"
          aria-label={`${label} — other`}
        />
      )}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}
