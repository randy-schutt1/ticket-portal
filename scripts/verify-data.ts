/**
 * ASSERT ON YOUR OWN OUTPUT.
 *
 * Run: `npm run verify`
 *
 * These run before the UI is wired. A generator that quietly produces a
 * degenerate dataset — no repeat groups, 100% SLA compliance, an age histogram
 * with an empty red bucket — costs an afternoon of debugging the wrong layer.
 * Each failure below prints the diagnostic for what to change in the generator.
 */
import { getAll } from "../src/adapters/tracker";
import { compute } from "../src/domain/analytics";

const all = getAll();
const analytics = compute(all, 90);
const open = all.filter((t) => t.status_label !== "Completed" && t.status_label !== "Project Completed");

let failures = 0;
function check(name: string, ok: boolean, detail: string, diagnostic?: string) {
  if (ok) {
    console.log(`  ok    ${name}  ${detail}`);
  } else {
    failures++;
    console.log(`  FAIL  ${name}  ${detail}`);
    if (diagnostic) console.log(`        -> ${diagnostic}`);
  }
}

console.log("\nDataset assertions\n");

// The LIVE queue is the guide's 148. The closed archive on top of it is a
// deliberate departure — see the long comment in generate-data.ts.
const openWork = all.filter((t) => !isDone(t.status_label));
check(
  "open queue is legible without pagination",
  openWork.length >= 90 && openWork.length <= 150,
  `${openWork.length} open, ${all.length} total incl. archive`,
);

const support = all.filter((t) => !t.is_project).length;
check("two populations", support >= 240 && all.length - support === 28, `${support} support / ${all.length - support} project`);

function isDone(label: string) {
  return label === "Completed" || label === "Project Completed";
}

const overdueRatio = open.filter((t) => t.overdue).length / open.length;
check(
  "overdue share of open",
  overdueRatio >= 0.25 && overdueRatio <= 0.4,
  `${pct(overdueRatio)} (target 25–40%)`,
  "adjust the overdue coin-flip in makeSupport/makeProject",
);

check(
  "SLA compliance",
  analytics.sla.compliance_pct >= 78 && analytics.sla.compliance_pct <= 90,
  `${analytics.sla.compliance_pct}% (target 78–90%)`,
  "100% means every ticket resolved inside budget — widen the resolution-time spread",
);

const ages = analytics.age_buckets;
const ageTotal = ages.green + ages.yellow + ages.red;
check(
  "age buckets have a red tail, but not a red queue",
  ages.red / ageTotal >= 0.12 && ages.red / ageTotal <= 0.3,
  `red ${ages.red}/${ageTotal} = ${pct(ages.red / ageTotal)} (target 12–30%)`,
  "push the On Hold / Work Has Started age ranges older in AGE_BY_LABEL",
);
check("age buckets all populated", ages.green > 0 && ages.yellow > 0 && ages.red > 0, `${ages.green}/${ages.yellow}/${ages.red}`);

check(
  "repeat groups found",
  analytics.repeat_groups.length >= 4,
  `${analytics.repeat_groups.length} groups, largest ${analytics.repeat_groups[0]?.count ?? 0}`,
  "zero means the templates aren't repeating; one giant group means the threshold is too low",
);
check(
  "no single repeat group dominates",
  (analytics.repeat_groups[0]?.count ?? 0) <= all.length * 0.35,
  `largest group ${analytics.repeat_groups[0]?.count ?? 0}`,
);

check(
  "every volume grouping has enough populated buckets to draw a line",
  analytics.volume.month.filter((p) => p.created + p.resolved > 0).length >= 3 &&
    analytics.volume.week.filter((p) => p.created + p.resolved > 0).length >= 3 &&
    analytics.volume.day.filter((p) => p.created + p.resolved > 0).length >= 3,
  `month buckets: ${analytics.volume.month.map((p) => `${p.created}/${p.resolved}`).join(" ")}`,
  "widen the created-date spread so the 6-month grouping isn't empty at the left",
);

const recent = analytics.volume.week.slice(-3);
check(
  "backlog is growing in recent buckets (created > resolved)",
  recent.reduce((s, p) => s + p.created, 0) > recent.reduce((s, p) => s + p.resolved, 0),
  `last 3 weeks: created ${recent.reduce((s, p) => s + p.created, 0)} vs resolved ${recent.reduce((s, p) => s + p.resolved, 0)}`,
  "parallel lines say nothing — the gap is the story panel 4 tells",
);

const monthly = analytics.volume.month.filter((p) => p.created > 0);
const spike = Math.max(...monthly.map((p) => p.created)) / (monthly.reduce((s, p) => s + p.created, 0) / monthly.length);
check(
  "no implausible creation spike",
  spike <= 2.5,
  `busiest month is ${Math.round(spike * 100) / 100}x the average (target <=2.5x)`,
  "an obviously vertical last bar reads as synthetic — spread the open-ticket ages wider or densify the archive",
);

const byPriority = analytics.resolution_by_priority.filter((r) => r.measured > 0);
const monotonic = byPriority.every((r, i) => i === 0 || r.avg_hours >= byPriority[i - 1].avg_hours);
check(
  "resolution time correlates inversely with priority",
  monotonic,
  byPriority.map((r) => `${r.priority} ${r.avg_hours}h`).join("  "),
  "this is the sanity check a reviewer runs first — Blocker must be fastest",
);

const onHold = all.filter((t) => t.status_label === "On Hold").length;
check("On Hold slice is visible", onHold >= 9, `${onHold} tickets`, "8% of 120 is ten — enough to hit in a screenshot without hunting");

check("one team is visibly overloaded", analytics.by_team[0].open >= analytics.by_team[analytics.by_team.length - 1].open * 2,
  `${analytics.by_team[0].team} ${analytics.by_team[0].open} open vs ${analytics.by_team.at(-1)!.team} ${analytics.by_team.at(-1)!.open}`,
  "uniform randomness produces a ranking of nothing");

check("critical open table has rows", analytics.critical_open.length >= 4 && analytics.critical_open.length <= 10, `${analytics.critical_open.length} rows`);

console.log("\nPlanted edge cases\n");
check("an unassigned ticket exists", all.some((t) => !t.assignee), "");
check("a 110+ character summary exists", all.some((t) => t.summary.length >= 110), `longest ${Math.max(...all.map((t) => t.summary.length))} chars`);
check("a ticket with no due date exists", all.some((t) => !t.due_date_iso), "");
check("an On Hold project ticket exists (Hold pins to step 4)", all.some((t) => t.is_project && t.status_label === "Hold"), "");
check("a ticket open 90+ days exists", all.some((t) => !t.resolved_iso && t.created_iso < shift(-90)), "");
check("a same-day resolution exists", all.some((t) => t.resolved_iso && t.resolved_iso.slice(0, 10) === t.created_iso.slice(0, 10)), "");

console.log(
  failures === 0
    ? `\nAll assertions passed.\n`
    : `\n${failures} assertion(s) failed.\n`,
);
process.exit(failures === 0 ? 0 : 1);

function pct(n: number) {
  return `${Math.round(n * 1000) / 10}%`;
}
function shift(days: number) {
  return new Date(new Date("2026-08-24T12:00:00.000Z").getTime() + days * 86_400_000).toISOString();
}
