/**
 * THE ONE ACCESSOR.
 *
 * Precedence rule, stated once so it never has to be guessed:
 *
 *     DB WINS, DEFAULTS SEED.
 *
 * Constants in domain/defaults.ts are written to the settings store at first
 * boot and are never read again. Every read of a status map, pipeline array,
 * SLA table or branding string goes through `getSetting()` here. There are no
 * module-level aliases and no direct imports of the default dicts anywhere
 * downstream — that is what guarantees an admin edit is visible everywhere.
 *
 * Caching: a short TTL so rendering a hundred-row queue doesn't run a hundred
 * store reads, plus an explicit invalidate on write so an admin sees their own
 * change immediately instead of waiting out the TTL. Both halves matter — TTL
 * alone makes the admin page feel broken.
 */

import { SETTINGS_SEED } from "./defaults";
import { readSetting, writeSetting, resetSetting } from "@/adapters/store";

const TTL_MS = 30_000;

type CacheEntry = { value: unknown; at: number };
const g = globalThis as unknown as { __settingsCache?: Map<string, CacheEntry> };

function cache(): Map<string, CacheEntry> {
  if (!g.__settingsCache) g.__settingsCache = new Map();
  return g.__settingsCache;
}

export function getSetting<T>(key: string): T {
  const hit = cache().get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T;

  const stored = readSetting(key);
  // A store miss falls back to the seed rather than throwing: a settings row
  // someone deleted must not take the portal down.
  const value = stored === undefined ? SETTINGS_SEED[key] : stored;
  cache().set(key, { value, at: Date.now() });
  return value as T;
}

export function invalidateSettings(key?: string) {
  if (key) cache().delete(key);
  else cache().clear();
}

export function putSetting(key: string, value: unknown, updatedBy: string | null) {
  writeSetting(key, value, updatedBy);
  invalidateSettings(key);
}

export function restoreSetting(key: string, updatedBy: string | null): boolean {
  const ok = resetSetting(key, updatedBy);
  if (ok) invalidateSettings(key);
  return ok;
}

export function isKnownSettingKey(key: string): boolean {
  return key in SETTINGS_SEED;
}
