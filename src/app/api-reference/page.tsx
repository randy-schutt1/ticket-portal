import Link from "next/link";

export const metadata = { title: "API reference — Frontdesk" };

/**
 * FastAPI would have given this away for free at /docs, and leaving that
 * enabled is genuinely worth doing — a technical viewer can explore the whole
 * API without reading source. Next.js has no equivalent, so this page is the
 * hand-written stand-in. It costs a page and saves a reviewer ten minutes.
 */
const GROUPS: { title: string; note?: string; routes: [string, string, string][] }[] = [
  {
    title: "Auth",
    note: "Persona sign-in. There is no password anywhere in this app.",
    routes: [
      ["POST", "/api/auth/login", "Take a persona id, mint an HTTPOnly session cookie"],
      ["POST", "/api/auth/logout", "Clear the session"],
      ["GET", "/api/auth/me", "Current persona: name, id, email, is_admin, has_tracker_account, role"],
      ["GET", "/api/auth/suggest?prefix=", "Typeahead over the demo directory"],
      ["GET", "/api/auth/lookup?id=", "Resolve one directory id to a person"],
    ],
  },
  {
    title: "Config (read-only, for the client)",
    note: "The client fetches these rather than hardcoding them, so an admin rename propagates without a redeploy.",
    routes: [
      ["GET", "/api/config/request-types", "Form dropdown values"],
      ["GET", "/api/config/pipeline-steps", "The four support steps"],
      ["GET", "/api/config/project-pipeline-steps", "The seven project steps, plus the label→index table"],
      ["GET", "/api/config/statuses?project=", "Raw tracker statuses, for the queue filters"],
      ["GET", "/api/config/branding", "Portal title, tagline, footer text"],
    ],
  },
  {
    title: "Tickets",
    note: "include_completed defaults to false on both queue tabs.",
    routes: [
      ["GET", "/api/my-tickets", "The current persona's own requests"],
      ["GET", "/api/dashboard/support?include_completed=", "Support tab"],
      ["GET", "/api/dashboard/pipeline?include_completed=", "Project tab"],
      ["GET", "/api/tickets?project=&submitter_id=", "Generic filtered list"],
      ["POST", "/api/tickets", "Create — multipart/form-data, not base64 JSON"],
      ["GET", "/api/tickets/{key}", "Detail, plus the resolved pipeline steps and on_hold flag"],
      ["GET", "/api/tickets/{key}/comments", "Comments"],
      ["POST", "/api/tickets/{key}/comment", "Add a comment"],
      ["GET", "/api/tickets/{key}/history", "Status history with plain-language labels, and the claim log"],
      ["POST", "/api/tickets/{key}/claim", "Claim one"],
      ["POST", "/api/tickets/claim-bulk", "Claim many — one request for the whole selection"],
      ["GET", "/api/tickets/{key}/attachments/{id}?download=", "Stream one attachment, inline or as a download"],
    ],
  },
  {
    title: "Admin",
    note: "Every route behind a server-side administrator check, never a client-side one.",
    routes: [
      ["GET", "/api/admin/users", "List"],
      ["PUT", "/api/admin/users/{id}", "Toggle is_admin / is_blocked"],
      ["DELETE", "/api/admin/users/{id}", "Remove"],
      ["GET", "/api/admin/settings", "All settings, with who changed each and when"],
      ["GET", "/api/admin/settings/{key}", "One setting"],
      ["PUT", "/api/admin/settings/{key}", "Update, then invalidate both caches"],
      ["POST", "/api/admin/settings/{key}/reset", "Restore the seed default"],
    ],
  },
  {
    title: "Analytics",
    routes: [
      ["GET", "/api/analytics?days=&refresh=", "The whole payload, from a 5-minute cache"],
      ["GET", "/api/analytics/category/{name}?days=", "Drill into one repeat group or one system"],
    ],
  },
];

export default function ApiReference() {
  return (
    <>
      <p className="demo-strip">Public demo · <Link href="/login">Back to sign-in</Link></p>
      <main className="shell" style={{ maxWidth: 940 }}>
        <header className="page-head">
          <div>
            <p className="eyebrow">Reference</p>
            <h1>The API</h1>
            <p>
              Every route is listed. Anything under <span className="mono">/api/</span>
              requires a session cookie and returns 401 without one; team and admin routes
              check the role server-side.
            </p>
          </div>
        </header>

        {GROUPS.map((g) => (
          <section className="card" key={g.title} style={{ marginBottom: 16 }}>
            <div className="card-head">
              <h2>{g.title}</h2>
              {g.note && <span className="muted small">{g.note}</span>}
            </div>
            <div className="table-wrap">
              <table className="grid">
                <thead><tr><th style={{ width: 78 }}>Method</th><th>Path</th><th>Does</th></tr></thead>
                <tbody>
                  {g.routes.map(([m, path, does]) => (
                    <tr key={path + m}>
                      <td><span className="badge badge-submitted">{m}</span></td>
                      <td className="mono">{path}</td>
                      <td className="small">{does}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}

        <section className="card">
          <div className="card-head"><h2>Error shapes</h2></div>
          <div className="card-body small stack">
            <p style={{ margin: 0 }}>
              <span className="mono">400</span> — validation. Body carries{" "}
              <span className="mono">{`{ error, fields: { fieldName: message } }`}</span>.
              Deliberately not a 502 with an internal message interpolated into it, which
              is what the original did and which leaked implementation detail to the client.
            </p>
            <p style={{ margin: 0 }}>
              <span className="mono">201</span> from ticket creation carries{" "}
              <span className="mono">attachment_errors</span> as its own array, so a client
              can distinguish &ldquo;created&rdquo; from &ldquo;created but your file
              didn&apos;t attach&rdquo;.
            </p>
            <p style={{ margin: 0 }}>
              <span className="mono">401</span> no session · <span className="mono">403</span>{" "}
              wrong role · <span className="mono">404</span> no such record.
            </p>
          </div>
        </section>
      </main>
    </>
  );
}
