/**
 * SEAM 2 — the directory.
 *
 * Real deployment: a corporate LDAP lookup. Demo: a dict of invented people
 * with @example.com addresses. Two functions, and nothing downstream knows
 * which implementation it is talking to.
 */
import peopleFixture from "@/data/people.json";
import type { Person } from "@/domain/types";
import { readUser, readUsers, upsertUser } from "./store";

const USE_FIXTURES = process.env.USE_FIXTURES !== "false";

/** The service account a ticket is filed under when the submitter has no
 *  tracker licence. See README on the reporter/submitter split. */
export const FALLBACK_REPORTER = peopleFixture.fallback_reporter;

let seeded = false;
function ensureSeeded() {
  if (seeded) return;
  if (!USE_FIXTURES) throw new Error("Live directory adapter not configured in this build.");
  for (const p of peopleFixture.people as Person[]) {
    if (!readUser(p.id)) upsertUser(p);
  }
  seeded = true;
}

export function lookup(id: string): Person | null {
  ensureSeeded();
  return readUser(id) ?? null;
}

export function search(prefix: string): Person[] {
  ensureSeeded();
  const q = prefix.trim().toLowerCase();
  if (!q) return [];
  return readUsers()
    .filter(
      (p) =>
        p.display_name.toLowerCase().includes(q) ||
        p.email.toLowerCase().startsWith(q) ||
        p.id.toLowerCase().includes(q),
    )
    .slice(0, 8);
}

export function all(): Person[] {
  ensureSeeded();
  return readUsers();
}

export function byName(name: string): Person | null {
  ensureSeeded();
  return readUsers().find((p) => p.display_name === name) ?? null;
}
