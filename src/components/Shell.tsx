import Link from "next/link";
import { getSetting } from "@/domain/settings";
import { canAdmin, canSeeQueue } from "@/domain/personas";
import type { SessionUser } from "@/lib/session";
import SignOutButton from "./SignOutButton";

/**
 * Horizontal top navigation, role-gated server-side. Links a persona cannot
 * use are not rendered — a disabled link that 403s on click is worse than an
 * absent one.
 */
export default function Shell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const branding = getSetting<{ portal_title: string; footer_text: string }>("BRANDING");
  const title = branding.portal_title;

  return (
    <>
      <p className="demo-strip">
        Public demo · synthetic data · sign-in is a persona picker, not authentication ·{" "}
        <Link href="/api-reference">API reference</Link>
      </p>
      <header className="topbar">
        <div className="topbar-inner">
          <Link href="/my-requests" className="wordmark">
            {title.slice(0, -1)}
            <span>{title.slice(-1)}</span>
          </Link>
          <nav className="topnav" aria-label="Main">
            <Link href="/submit">Submit a request</Link>
            <Link href="/my-requests">My requests</Link>
            {canSeeQueue(user.role) && <Link href="/dashboard">All requests</Link>}
            {canSeeQueue(user.role) && <Link href="/analytics">Analytics</Link>}
            {canAdmin(user.role) && <Link href="/admin">Admin</Link>}
          </nav>
          <span className="persona-chip">
            <b>{user.display_name}</b>
            <span className="muted small">{roleLabel(user.role)}</span>
            <SignOutButton />
          </span>
        </div>
      </header>
      <main className="shell">{children}</main>
      <footer className="shell small muted" style={{ paddingBottom: 40 }}>
        {branding.footer_text}
      </footer>
    </>
  );
}

function roleLabel(role: SessionUser["role"]) {
  return role === "admin" ? "Administrator" : role === "team" ? "Team" : "Requester";
}
