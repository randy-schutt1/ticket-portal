"use client";
import { useMemo, useState } from "react";
import peopleFixture from "@/data/people.json";

type Person = { id: string; display_name: string; email: string; team: string; has_tracker_account: boolean };

/**
 * Runs against the fixture directly rather than /api/auth/suggest, because the
 * sign-in page is the one place with no session yet. Same data, same seam —
 * the authenticated pages use the route.
 */
export default function DirectoryTypeahead() {
  const [q, setQ] = useState("");

  // Derived during render, not synchronised in an effect — there is no external
  // system here, just a filter over data we already hold.
  const hits = useMemo<Person[]>(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    return (peopleFixture.people as Person[])
      .filter(
        (p) =>
          p.display_name.toLowerCase().includes(needle) ||
          p.email.toLowerCase().startsWith(needle) ||
          p.id.includes(needle),
      )
      .slice(0, 6);
  }, [q]);

  return (
    <div>
      <label className="field" style={{ marginBottom: 10 }}>
        <span className="label-text">Find a person</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Try “dana”, “raghu”, or “u-10”"
        />
      </label>
      {q.trim() && hits.length === 0 && (
        <p className="small muted" style={{ margin: 0 }}>Nobody in the directory matches that.</p>
      )}
      {hits.length > 0 && (
        <div className="table-wrap">
          <table className="grid">
            <thead>
              <tr><th>Name</th><th>Directory id</th><th>Email</th><th>Tracker licence</th></tr>
            </thead>
            <tbody>
              {hits.map((p) => (
                <tr key={p.id}>
                  <td>{p.display_name}</td>
                  <td className="mono">{p.id}</td>
                  <td className="mono">{p.email}</td>
                  <td>{p.has_tracker_account ? "Yes" : <span className="badge badge-hold">No</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
