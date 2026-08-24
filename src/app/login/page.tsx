import { PERSONAS } from "@/domain/personas";
import { lookup } from "@/adapters/directory";
import { getSetting } from "@/domain/settings";
import { Suspense } from "react";
import Link from "next/link";
import PersonaPicker from "./PersonaPicker";
import DirectoryTypeahead from "./DirectoryTypeahead";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const branding = getSetting<{ portal_title: string; tagline: string }>("BRANDING");
  const personas = PERSONAS.map((p) => ({ ...p, person: lookup(p.id) }));

  return (
    <>
      <p className="demo-strip">Public demo · every name, ticket and number below is invented</p>
      <main className="shell" style={{ maxWidth: 900 }}>
        <header className="page-head">
          <div>
            <p className="eyebrow">
              <Link href="/">{branding.portal_title}</Link> / Sign in
            </p>
            <h1>{branding.tagline}</h1>
            <p>
              An IT request portal built as a friendly front door to a developer ticket
              tracker. Pick a persona to sign in — each one sees a different part of the
              product.
            </p>
          </div>
        </header>

        <div className="notice small">
          <strong>This is not authentication.</strong> Sign-in is a persona picker: one
          click becomes that person. Hand-rolling a login form for a public demo would
          demonstrate nothing and create a security surface to own. Every role-branching
          code path in the app is still exercised. The README explains how the real
          deployment authenticated, and why header-based SSO needs a proxy you trust to
          strip client-supplied copies of that header.
        </div>

        <Suspense fallback={<p className="muted small">Loading personas…</p>}>
          <PersonaPicker personas={personas} />
        </Suspense>

        <section className="card" style={{ marginTop: 26 }}>
          <div className="card-head">
            <h2>Directory lookup</h2>
            <span className="muted small">
              The same seam the submit form uses to resolve a person — swap one module and
              it is LDAP instead.
            </span>
          </div>
          <div className="card-body">
            <DirectoryTypeahead />
          </div>
        </section>
      </main>
    </>
  );
}
