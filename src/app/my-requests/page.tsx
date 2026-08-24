import Link from "next/link";
import Shell from "@/components/Shell";
import { StatusBadge, PriorityTag, OverdueTag } from "@/components/Badges";
import { requireUser } from "@/lib/session";
import { getTickets } from "@/adapters/tracker";
import FindByNumber from "./FindByNumber";

export const dynamic = "force-dynamic";

/**
 * MY REQUESTS — plain-language status only.
 *
 * There is deliberately no raw-status column on this page. Showing "Validating
 * on Staging" next to "Being Reviewed" would undo the entire translation
 * layer, and a requester has no use for the tracker's vocabulary.
 */
export default async function MyRequests({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const user = await requireUser();
  const { denied } = await searchParams;
  const tickets = getTickets({ submitterId: user.id, includeCompleted: true });
  const open = tickets.filter((t) => t.status_label !== "Completed" && t.status_label !== "Project Completed");

  return (
    <Shell user={user}>
      {denied && (
        <p className="notice notice-warn small" style={{ marginTop: 20 }}>
          {denied === "admin"
            ? "The admin page is for administrators. Sign in as the Administrator persona to see it."
            : "The team work queue is for the IT team. Sign in as the Team member or Administrator persona to see it."}
        </p>
      )}

      <header className="page-head">
        <div>
          <p className="eyebrow">
            <Link href="/">Home</Link> / Find my request
          </p>
          <h1>Where is my request?</h1>
          <p>
            {open.length === 0
              ? "Nothing of yours is currently open."
              : `${open.length} of your ${tickets.length} requests ${open.length === 1 ? "is" : "are"} still open.`}
          </p>
        </div>
        <Link href="/submit" className="btn btn-primary">Submit a request</Link>
      </header>

      <FindByNumber known={tickets.map((t) => t.key)} />

      {tickets.length === 0 ? (
        <div className="state">
          <h3>You haven&apos;t filed anything yet</h3>
          <p className="small">
            When you submit a request it appears here, with a plain-language status and a
            progress bar, so you never have to ask anyone where it stands.
          </p>
          <p style={{ marginTop: 18 }}>
            <Link href="/submit" className="btn btn-primary">Submit your first request</Link>
          </p>
        </div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table className="grid">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>What you asked for</th>
                  <th>Where it is</th>
                  <th>Priority</th>
                  <th>Expected by</th>
                  <th>Last update</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t.key} className={t.overdue ? "is-overdue" : undefined}>
                    <td className="mono">
                      <Link href={`/request/${t.key}`}>{t.key}</Link>
                    </td>
                    <td style={{ maxWidth: 420 }}>
                      <Link href={`/request/${t.key}`} style={{ textDecoration: "none" }}>
                        {t.summary}
                      </Link>
                      <div className="small muted">{t.status_desc}</div>
                    </td>
                    <td><StatusBadge label={t.status_label} /></td>
                    <td><PriorityTag priority={t.priority} /></td>
                    <td>
                      {t.due_date ?? <span className="muted">—</span>}
                      {t.overdue && <div style={{ marginTop: 4 }}><OverdueTag /></div>}
                    </td>
                    <td className="small muted">{t.updated}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Shell>
  );
}
