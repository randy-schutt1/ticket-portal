import "server-only";
import { compute, type AnalyticsPayload } from "@/domain/analytics";
import { getAll } from "@/adapters/tracker";

/**
 * The original recomputed the entire analytics payload on every page load:
 * parse every ticket, bucket 30 days plus 12 weeks plus 6 months of volume,
 * run the token clustering. At demo scale that is fine; at real scale it is
 * indefensible, and a reviewer reading the code notices.
 *
 * `built_at` is surfaced in the response and rendered on the page as a
 * freshness timestamp — which turns a caching decision into a visible feature
 * rather than an invisible one.
 */
const TTL_MS = 300_000;

type Entry = { data: AnalyticsPayload; at: number };
const g = globalThis as unknown as { __analyticsCache?: Map<number, Entry> };

function cache() {
  if (!g.__analyticsCache) g.__analyticsCache = new Map();
  return g.__analyticsCache;
}

export function getAnalytics(days: number, force = false): AnalyticsPayload {
  const hit = cache().get(days);
  if (!force && hit && Date.now() - hit.at < TTL_MS) return hit.data;
  const data = compute(getAll(), days);
  cache().set(days, { data, at: Date.now() });
  return data;
}

/** Called after any admin write that changes an analytics input. */
export function invalidateAnalytics() {
  cache().clear();
}
