/**
 * THE AGGREGATION PIPELINE.
 *
 * Seven panels, seven facts. Every number here is derived from the ticket set
 * at call time — nothing is stored, so nothing goes stale.
 *
 * Two decisions worth calling out because they are where dashboards usually go
 * wrong:
 *
 *   - Resolution time uses BUSINESS hours for non-urgent priorities (see
 *     domain/business-hours.ts). Wall-clock makes every SLA number wrong in
 *     the same direction.
 *   - Age thresholds and SLA budgets are read from settings, not hardcoded,
 *     because the admin page exposes both.
 */
import type { Priority, TicketSummary } from "./types";
import { PRIORITIES } from "./types";
import { getSetting } from "./settings";
import { resolutionHours, calendarHoursBetween } from "./business-hours";
import { TODAY_ISO, ageDays, displayDate } from "./clock";
import { clusterRepeats, type RepeatGroup } from "./clustering";

const isTerminal = (label: string) => label === "Completed" || label === "Project Completed";

export type AnalyticsPayload = {
  built_at: string;
  window_days: number;
  summary: {
    total: number;
    open: number;
    resolved_in_window: number;
    created_in_window: number;
    overdue: number;
    unassigned: number;
    /** Comparison against the immediately preceding window of equal length. */
    created_delta_pct: number | null;
    resolved_delta_pct: number | null;
  };
  critical_open: {
    key: string;
    summary: string;
    status_label: string;
    priority: Priority;
    age_days: number;
    assignee: string | null;
    due_date: string | null;
    overdue: boolean;
  }[];
  sla: {
    target_pct: number;
    compliance_pct: number;
    within: number;
    breached: number;
    measured: number;
    by_priority: { priority: Priority; budget_hours: number; compliance_pct: number; measured: number }[];
  };
  age_buckets: { green: number; yellow: number; red: number; green_max_days: number; yellow_max_days: number };
  volume: {
    day: VolumePoint[];
    week: VolumePoint[];
    month: VolumePoint[];
  };
  /**
   * Elapsed (calendar) hours for EVERY priority, deliberately. Mixing units in
   * one chart — business hours for Major, calendar for Critical — produces a
   * bar chart where Major appears faster than Critical, which is false and is
   * the first thing a reviewer would (rightly) call out. SLA compliance above
   * still uses the correct per-priority basis; this panel answers a different
   * question ("how long does a requester actually wait?") and needs one unit.
   */
  resolution_by_priority: { priority: Priority; avg_hours: number; measured: number; sla_basis: "calendar" | "business" }[];
  by_team: {
    team: string;
    open: number;
    resolved: number;
    avg_resolution_hours: number | null;
    green: number;
    yellow: number;
    red: number;
    overdue: number;
  }[];
  categories: { application: string; count: number; open: number }[];
  repeat_groups: RepeatGroup[];
};

export type VolumePoint = { bucket: string; label: string; created: number; resolved: number };

export function compute(all: TicketSummary[], windowDays?: number): AnalyticsPayload {
  const analytics = getSetting<{
    default_range_days: number;
    cluster_threshold: number;
    cluster_min_group: number;
  }>("ANALYTICS");
  const days = windowDays ?? analytics.default_range_days;

  const slaHours = getSetting<Record<Priority, number>>("SLA_HOURS");
  const slaTarget = getSetting<number>("SLA_TARGET_PCT");
  const ageCfg = getSetting<{ green_max_days: number; yellow_max_days: number }>("AGE_THRESHOLDS");
  const teams = getSetting<string[]>("TEAMS");

  const windowStart = shift(TODAY_ISO, -days);
  const prevStart = shift(TODAY_ISO, -days * 2);

  const open = all.filter((t) => !isTerminal(t.status_label));
  const inWindow = (iso: string | null) => !!iso && iso >= windowStart;
  const inPrev = (iso: string | null) => !!iso && iso >= prevStart && iso < windowStart;

  const createdInWindow = all.filter((t) => inWindow(t.created_iso)).length;
  const createdPrev = all.filter((t) => inPrev(t.created_iso)).length;
  const resolvedInWindow = all.filter((t) => inWindow(t.resolved_iso)).length;
  const resolvedPrev = all.filter((t) => inPrev(t.resolved_iso)).length;

  /* -- panel 1: critical open ------------------------------------------- */
  const critical_open = open
    .filter((t) => t.priority === "Blocker" || t.priority === "Critical")
    .sort((a, b) => a.created_iso.localeCompare(b.created_iso))
    .slice(0, 10)
    .map((t) => ({
      key: t.key,
      summary: t.summary,
      status_label: t.status_label,
      priority: t.priority,
      age_days: ageDays(t.created_iso),
      assignee: t.assignee,
      due_date: t.due_date,
      overdue: t.overdue,
    }));

  /* -- panel 2: SLA compliance ------------------------------------------ */
  const resolved = all.filter((t) => t.resolved_iso && inWindow(t.resolved_iso));
  let within = 0;
  const byPriorityCounts: Record<string, { within: number; total: number; elapsedSum: number }> = {};
  for (const t of resolved) {
    // SLA verdict uses the correct basis for that priority...
    const hours = resolutionHours(t.priority, t.created_iso, t.resolved_iso!);
    const budget = slaHours[t.priority] ?? 40;
    const ok = hours <= budget;
    if (ok) within++;
    const b = (byPriorityCounts[t.priority] ??= { within: 0, total: 0, elapsedSum: 0 });
    b.total++;
    // ...while the "how long did the requester wait" average uses elapsed time
    // for everyone, so the bars are comparable.
    b.elapsedSum += calendarHoursBetween(t.created_iso, t.resolved_iso!);
    if (ok) b.within++;
  }

  /* -- panel 3: age buckets --------------------------------------------- */
  // Open SUPPORT tickets only. A 7-day / 14-day green-yellow-red split is a
  // meaningful health signal for a support queue and meaningless for project
  // work that is expected to run for months — including projects would paint
  // the whole bar red and the panel would stop saying anything.
  const openSupport = open.filter((t) => !t.is_project);
  const age_buckets = { green: 0, yellow: 0, red: 0, ...ageCfg };
  for (const t of openSupport) {
    const a = ageDays(t.created_iso);
    if (a <= ageCfg.green_max_days) age_buckets.green++;
    else if (a <= ageCfg.yellow_max_days) age_buckets.yellow++;
    else age_buckets.red++;
  }

  /* -- panel 4: volume over time ---------------------------------------- */
  const volume = {
    day: bucketVolume(all, 30, "day"),
    week: bucketVolume(all, 12, "week"),
    month: bucketVolume(all, 6, "month"),
  };

  /* -- panel 5: avg resolution by priority ------------------------------ */
  const resolution_by_priority = PRIORITIES.map((p) => {
    const b = byPriorityCounts[p];
    return {
      priority: p,
      avg_hours: b && b.total ? round1(b.elapsedSum / b.total) : 0,
      measured: b?.total ?? 0,
      sla_basis: (p === "Blocker" || p === "Critical" ? "calendar" : "business") as "calendar" | "business",
    };
  });

  /* -- panel 6: by team -------------------------------------------------- */
  const by_team = teams
    .map((team) => {
      const mine = all.filter((t) => t.team === team);
      const myOpen = mine.filter((t) => !isTerminal(t.status_label));
      const myResolved = mine.filter((t) => t.resolved_iso && inWindow(t.resolved_iso));
      const hours = myResolved.map((t) => resolutionHours(t.priority, t.created_iso, t.resolved_iso!));
      // same support-only basis as panel 3, so the two panels agree
      const ages = myOpen.filter((t) => !t.is_project).map((t) => ageDays(t.created_iso));
      return {
        team,
        open: myOpen.length,
        resolved: myResolved.length,
        avg_resolution_hours: hours.length ? round1(hours.reduce((s, h) => s + h, 0) / hours.length) : null,
        green: ages.filter((a) => a <= ageCfg.green_max_days).length,
        yellow: ages.filter((a) => a > ageCfg.green_max_days && a <= ageCfg.yellow_max_days).length,
        red: ages.filter((a) => a > ageCfg.yellow_max_days).length,
        overdue: myOpen.filter((t) => t.overdue).length,
      };
    })
    .sort((a, b) => b.open - a.open);

  /* -- panel 7: categories + repeat incidents --------------------------- */
  const appCounts = new Map<string, { count: number; open: number }>();
  for (const t of all) {
    const e = appCounts.get(t.application) ?? { count: 0, open: 0 };
    e.count++;
    if (!isTerminal(t.status_label)) e.open++;
    appCounts.set(t.application, e);
  }
  const categories = [...appCounts.entries()]
    .map(([application, v]) => ({ application, ...v }))
    .sort((a, b) => b.count - a.count);

  const repeat_groups = clusterRepeats(
    all.filter((t) => inWindow(t.created_iso)),
    { threshold: analytics.cluster_threshold, minGroup: analytics.cluster_min_group },
  );

  return {
    built_at: new Date().toISOString(),
    window_days: days,
    summary: {
      total: all.length,
      open: open.length,
      resolved_in_window: resolvedInWindow,
      created_in_window: createdInWindow,
      overdue: open.filter((t) => t.overdue).length,
      unassigned: open.filter((t) => !t.assignee).length,
      created_delta_pct: pctDelta(createdInWindow, createdPrev),
      resolved_delta_pct: pctDelta(resolvedInWindow, resolvedPrev),
    },
    critical_open,
    sla: {
      target_pct: slaTarget,
      compliance_pct: resolved.length ? round1((within / resolved.length) * 100) : 0,
      within,
      breached: resolved.length - within,
      measured: resolved.length,
      by_priority: PRIORITIES.map((p) => {
        const b = byPriorityCounts[p];
        return {
          priority: p,
          budget_hours: slaHours[p],
          compliance_pct: b && b.total ? round1((b.within / b.total) * 100) : 0,
          measured: b?.total ?? 0,
        };
      }),
    },
    age_buckets,
    volume,
    resolution_by_priority,
    by_team,
    categories,
    repeat_groups,
  };
}

/* ------------------------------------------------------------- helpers */

function bucketVolume(all: TicketSummary[], count: number, unit: "day" | "week" | "month"): VolumePoint[] {
  const points: VolumePoint[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const [start, end, label] = boundsFor(i, unit);
    points.push({
      bucket: start,
      label,
      created: all.filter((t) => t.created_iso >= start && t.created_iso < end).length,
      resolved: all.filter((t) => t.resolved_iso && t.resolved_iso >= start && t.resolved_iso < end).length,
    });
  }
  return points;
}

function boundsFor(agoIndex: number, unit: "day" | "week" | "month"): [string, string, string] {
  const today = new Date(TODAY_ISO);
  if (unit === "day") {
    const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - agoIndex + 1));
    const start = new Date(end.getTime() - 86_400_000);
    return [start.toISOString(), end.toISOString(), displayShort(start)];
  }
  if (unit === "week") {
    const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - agoIndex * 7 + 1));
    const start = new Date(end.getTime() - 7 * 86_400_000);
    return [start.toISOString(), end.toISOString(), displayShort(start)];
  }
  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - agoIndex, 1));
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - agoIndex + 1, 1));
  return [
    start.toISOString(),
    end.toISOString(),
    new Intl.DateTimeFormat("en-US", { month: "short", year: "2-digit", timeZone: "UTC" }).format(start),
  ];
}

function displayShort(d: Date) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(d);
}

function shift(iso: string, days: number) {
  return new Date(new Date(iso).getTime() + days * 86_400_000).toISOString();
}

function pctDelta(now: number, prev: number): number | null {
  if (!prev) return null;
  return round1(((now - prev) / prev) * 100);
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

export { displayDate };
