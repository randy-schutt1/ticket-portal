"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { Persona } from "@/domain/personas";
import type { Person } from "@/domain/types";

export default function PersonaPicker({
  personas,
}: {
  personas: (Persona & { person: Person | null })[];
}) {
  const router = useRouter();
  const params = useSearchParams();
  // Only ever an in-app path. An open redirect would be an odd thing to ship
  // on a page whose whole point is that it isn't authentication.
  const raw = params.get("next") ?? "";
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick(id: string) {
    setBusy(id);
    setError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ persona_id: id }),
    });
    if (!res.ok) {
      setError("Sign-in failed. Reload the page and try again.");
      setBusy(null);
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <>
      {error && <p className="notice notice-error small">{error}</p>}
      <div className="grid-2" style={{ marginTop: 20 }}>
        {personas.map((p) => (
          <button
            key={p.id}
            className="card"
            onClick={() => pick(p.id)}
            disabled={busy !== null}
            style={{ textAlign: "left", cursor: "pointer", padding: 0, font: "inherit", color: "inherit" }}
          >
            <div className="card-head" style={{ justifyContent: "space-between" }}>
              <span>
                <span className="eyebrow">{p.title}</span>
                <h3 style={{ marginTop: 2 }}>{p.person?.display_name ?? p.id}</h3>
              </span>
              {!p.person?.has_tracker_account && (
                <span className="badge badge-hold">No tracker licence</span>
              )}
            </div>
            <div className="card-body">
              <p className="small" style={{ margin: 0 }}>{p.blurb}</p>
              <p className="small muted" style={{ margin: "10px 0 0" }}>
                <span className="eyebrow">Shows</span>
                <br />
                {p.shows}
              </p>
              <p className="small" style={{ margin: "14px 0 0", color: "var(--accent)" }}>
                {busy === p.id ? "Signing in…" : "Sign in as this person →"}
              </p>
            </div>
          </button>
        ))}
      </div>
    </>
  );
}
