import Link from "next/link";
import { currentUser } from "@/lib/session";
import { getSetting } from "@/domain/settings";
import { canSeeQueue } from "@/domain/personas";

export const dynamic = "force-dynamic";

/**
 * THE FRONT DOOR.
 *
 * Three doors, and nothing else competing with them. A person arriving here
 * wants exactly one of three things — to ask for something, to check on
 * something they already asked for, or (if they work the queue) to see whether
 * the team is keeping up.
 *
 * This page used to be a redirect straight to sign-in, which meant the product
 * opened on an administrative chore instead of on the thing the visitor came
 * to do. Signing in still has to happen, but it happens when a door is opened,
 * carrying the destination with it, so nobody lands somewhere they didn't ask
 * for.
 */
export default async function Home() {
  const user = await currentUser();
  const branding = getSetting<{ portal_title: string; tagline: string; footer_text: string }>("BRANDING");
  const isTeam = user ? canSeeQueue(user.role) : false;

  const doors = [
    {
      n: "01",
      href: "/submit",
      title: "Submit a request",
      blurb:
        "Something is broken, you need access, you have a question — or you have a project worth planning. One question first, then only the fields that apply to you.",
      cta: "Start a request",
      note: "You get a reference number at the end. Keep it.",
      available: true,
    },
    {
      n: "02",
      href: "/my-requests",
      title: "Find my request",
      blurb:
        "Look up a reference number, or see everything you have asked for. Each one shows where it has got to, in plain language, with the progress bar.",
      cta: "Look one up",
      note: "No need to chase anyone for an update.",
      available: true,
    },
    {
      n: "03",
      href: "/analytics",
      title: "Analytics",
      blurb:
        "Are we keeping up? Created against resolved, SLA compliance, how long open work has been waiting, and which problems keep coming back.",
      cta: "Open analytics",
      note: user && !isTeam
        ? "For the IT team — sign in as the Team member or Administrator persona."
        : "For the team working the queue.",
      available: !user || isTeam,
    },
  ];

  return (
    <>
      <p className="demo-strip">
        Public demo · synthetic data · sign-in is a persona picker, not authentication ·{" "}
        <Link href="/api-reference">API reference</Link>
      </p>

      <main className="shell">
        <header className="page-head">
          <div>
            <p className="eyebrow">{branding.portal_title}</p>
            <h1 style={{ maxWidth: "18ch" }}>{branding.tagline}</h1>
            <p>
              The front door to the IT team. Ask for something, or check on something you
              already asked for — without learning anyone else&apos;s vocabulary.
            </p>
          </div>
          {user ? (
            <p className="small muted" style={{ margin: 0 }}>
              Signed in as <strong>{user.display_name}</strong>
              <br />
              <Link href="/login">Switch persona</Link>
            </p>
          ) : (
            <Link href="/login" className="btn btn-quiet">Choose a persona</Link>
          )}
        </header>

        <div className="door-row">
          {doors.map((d) => (
            <Link
              key={d.n}
              href={user ? d.href : `/login?next=${encodeURIComponent(d.href)}`}
              className={`door${d.available ? "" : " is-locked"}`}
            >
              <span className="door-n" aria-hidden>{d.n}</span>
              <h2>{d.title}</h2>
              <p className="door-blurb">{d.blurb}</p>
              <span className="door-cta">
                {d.cta}
                <span aria-hidden> →</span>
              </span>
              <span className="door-note small muted">{d.note}</span>
            </Link>
          ))}
        </div>

        <section className="card" style={{ marginTop: 30 }}>
          <div className="card-head">
            <h2>What this demo is</h2>
          </div>
          <div className="card-body">
            <p style={{ marginTop: 0 }}>
              A public rebuild of an internal request portal, on entirely synthetic data.
              The idea it leads with: a developer ticket tracker exposes its own workflow
              states — <span className="mono">Validating on Staging</span>,{" "}
              <span className="mono">Deploying to Production</span> — and those names mean
              nothing to the person waiting. This portal collapses fourteen of them into
              five plain-language labels, each with a sentence written for the person who
              is waiting, and turns that into a position on a progress bar.
            </p>
            <p className="muted small" style={{ marginBottom: 0 }}>
              Every person, system and ticket below is invented. Nothing here comes from
              any real organisation.
            </p>
          </div>
        </section>
      </main>

      <footer className="shell small muted" style={{ paddingBottom: 40 }}>
        {branding.footer_text}
      </footer>
    </>
  );
}
