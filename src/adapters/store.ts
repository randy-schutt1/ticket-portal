/**
 * SEAM 3 — local store.
 *
 * The bookkeeping the tracker can't hold: the reporter/submitter split, portal
 * -only user flags, admin-edited settings, and the append-only claim audit.
 *
 * The original runs on SQL Server; this demo runs in memory so a clean clone
 * starts with no database server. The interface below is deliberately the same
 * shape a SQL implementation would expose (four tables, keyed reads, explicit
 * writes) so swapping in `better-sqlite3` or Postgres means replacing this file
 * and nothing else.
 *
 * Honest caveat, stated in the README too: mutations live for the lifetime of
 * the server process. On a serverless deploy each cold start re-seeds from the
 * fixture. That is a property of the demo, not a design opinion.
 */

import { SETTINGS_SEED } from "@/domain/defaults";
import type { ClaimLogEntry, Person } from "@/domain/types";

export type TicketStatusRow = {
  key: string;
  email: string | null;
  last_status: string;
  last_checked: string;
  submitter_name: string | null;
  submitter_id: string | null;
};

export type SettingRow = {
  key: string;
  /** JSON text — the values are dicts and arrays, not scalars. */
  value: string;
  updated_by: string | null;
  updated_at: string;
};

type Tables = {
  ticket_status: Map<string, TicketStatusRow>;
  users: Map<string, Person>;
  settings: Map<string, SettingRow>;
  claim_log: (ClaimLogEntry & { id: number; key: string })[];
  sessions: Map<string, { persona_id: string; created_at: string }>;
};

/**
 * Module singleton. Next.js hot-reloads modules in dev, so it hangs off
 * globalThis to survive a reload — otherwise every save wipes the demo state
 * mid-click.
 */
const g = globalThis as unknown as { __portalStore?: Tables };

function fresh(): Tables {
  const t: Tables = {
    ticket_status: new Map(),
    users: new Map(),
    settings: new Map(),
    claim_log: [],
    sessions: new Map(),
  };
  // Seed settings once. After this, code never reads the defaults again.
  for (const [key, value] of Object.entries(SETTINGS_SEED)) {
    t.settings.set(key, {
      key,
      value: JSON.stringify(value),
      updated_by: null,
      updated_at: new Date(0).toISOString(),
    });
  }
  return t;
}

function tables(): Tables {
  if (!g.__portalStore) g.__portalStore = fresh();
  return g.__portalStore;
}

/* ---------------------------------------------------------------- settings */

export function readSetting(key: string): unknown | undefined {
  const row = tables().settings.get(key);
  if (!row) return undefined;
  try {
    return JSON.parse(row.value);
  } catch {
    return undefined;
  }
}

export function readAllSettings(): SettingRow[] {
  return [...tables().settings.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export function writeSetting(key: string, value: unknown, updatedBy: string | null) {
  tables().settings.set(key, {
    key,
    value: JSON.stringify(value),
    updated_by: updatedBy,
    updated_at: new Date().toISOString(),
  });
}

export function resetSetting(key: string, updatedBy: string | null) {
  if (!(key in SETTINGS_SEED)) return false;
  writeSetting(key, SETTINGS_SEED[key], updatedBy);
  return true;
}

/* ------------------------------------------------------------------- users */

export function upsertUser(p: Person) {
  tables().users.set(p.id, p);
}

export function readUser(id: string): Person | undefined {
  return tables().users.get(id);
}

export function readUsers(): Person[] {
  return [...tables().users.values()].sort((a, b) =>
    a.display_name.localeCompare(b.display_name),
  );
}

export function patchUser(id: string, patch: Partial<Person>): Person | undefined {
  const existing = tables().users.get(id);
  if (!existing) return undefined;
  const next = { ...existing, ...patch, id: existing.id };
  tables().users.set(id, next);
  return next;
}

export function deleteUser(id: string): boolean {
  return tables().users.delete(id);
}

/* ----------------------------------------------------------- ticket_status */

export function readTicketStatus(key: string): TicketStatusRow | undefined {
  return tables().ticket_status.get(key);
}

export function writeTicketStatus(row: TicketStatusRow) {
  tables().ticket_status.set(row.key, row);
}

/* --------------------------------------------------------------- claim_log */

export function appendClaim(key: string, entry: ClaimLogEntry) {
  const t = tables();
  t.claim_log.push({ ...entry, id: t.claim_log.length + 1, key });
}

export function readClaimLog(key: string): ClaimLogEntry[] {
  return tables()
    .claim_log.filter((c) => c.key === key)
    .map((row) => {
      const { id, key: rowKey, ...rest } = row;
      void id;
      void rowKey;
      return rest;
    });
}

/* ---------------------------------------------------------------- sessions */

/** Sessions live in the store, not in a module variable, so a restart in dev
 *  doesn't sign everyone out mid-demo. */
export function createSession(id: string, personaId: string) {
  tables().sessions.set(id, { persona_id: personaId, created_at: new Date().toISOString() });
}

export function readSession(id: string): string | undefined {
  return tables().sessions.get(id)?.persona_id;
}

export function destroySession(id: string) {
  tables().sessions.delete(id);
}

/** Test helper — drop everything and re-seed. Not exported to any route. */
export function __resetStoreForTests() {
  g.__portalStore = fresh();
}
