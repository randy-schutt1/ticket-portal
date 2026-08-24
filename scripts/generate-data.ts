/**
 * THE GENERATOR IS A DELIVERABLE.
 *
 * Run: `npm run generate`
 *
 * Five rules, applied throughout:
 *   1. Seeded RNG        — the demo looks identical every run; bugs reproduce.
 *   2. Pinned "today"     — data that silently drifts stale is worse than an
 *                           obvious snapshot.
 *   3. Signal built in    — if the UI ranks "worst team", one team genuinely is
 *                           worse. Uniform randomness is a ranking of nothing.
 *   4. Shape, not values  — skewed, with a long tail and some empty categories.
 *   5. Edge cases planted — one unassigned, one 120-char summary, one 90+ days
 *                           open, one submitter with no tracker account.
 *
 * Then `npm run verify` asserts on this output before any UI is wired. A
 * generator that quietly produces a degenerate dataset costs an afternoon of
 * debugging the wrong layer.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import {
  DEFAULT_APPLICATIONS,
  DEFAULT_COMPONENTS,
  DEFAULT_PROGRAMS,
  DEFAULT_BUSINESS_CASE_TYPES,
  DEFAULT_SLA_HOURS,
} from "../src/domain/defaults";
import { addBusinessHours, usesCalendarHours } from "../src/domain/business-hours";
import type { Priority } from "../src/domain/types";

/* ------------------------------------------------------------------- seed */

const SEED = 20260824;
/** Pinned. Every date in the dataset is derived from this one constant. */
export const TODAY = "2026-08-24T12:00:00.000Z";

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(SEED);

const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
const int = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
const chance = (p: number) => rnd() < p;

function weighted<T extends string>(table: Record<T, number>): T {
  const entries = Object.entries(table) as [T, number][];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rnd() * total;
  for (const [k, w] of entries) {
    r -= w;
    if (r <= 0) return k;
  }
  return entries[entries.length - 1][0];
}

const dayMs = 86_400_000;
const shiftDays = (iso: string, days: number) =>
  new Date(new Date(iso).getTime() + days * dayMs).toISOString();
const shiftHours = (iso: string, h: number) =>
  new Date(new Date(iso).getTime() + h * 3_600_000).toISOString();

/* ------------------------------------------------------------- vocabulary */

type Seed = { first: string; last: string; team: string; tracker: boolean; admin: boolean };

const PEOPLE_SEED: Seed[] = [
  { first: "Dana", last: "Whitfield", team: "Customer Operations", tracker: true, admin: true },
  { first: "Marcus", last: "Ellery", team: "Digital Channels", tracker: true, admin: true },
  { first: "Priya", last: "Raghunathan", team: "Data Platform", tracker: true, admin: false },
  { first: "Tomas", last: "Beaulieu", team: "Field Services", tracker: true, admin: false },
  { first: "Ingrid", last: "Sallow", team: "Billing & Revenue", tracker: true, admin: false },
  { first: "Kofi", last: "Mensah", team: "Metering", tracker: true, admin: false },
  { first: "Renata", last: "Duclos", team: "Customer Operations", tracker: true, admin: false },
  { first: "Owen", last: "Harkness", team: "Digital Channels", tracker: true, admin: false },
  { first: "Amara", last: "Sisulu", team: "Billing & Revenue", tracker: false, admin: false },
  { first: "Felix", last: "Nordmann", team: "Field Services", tracker: false, admin: false },
  { first: "Joelle", last: "Marchetti", team: "Data Platform", tracker: true, admin: false },
  { first: "Sunil", last: "Varma", team: "Metering", tracker: false, admin: false },
];

const people = PEOPLE_SEED.map((p, i) => ({
  id: `u-${String(1041 + i * 7)}`,
  display_name: `${p.first} ${p.last}`,
  email: `${p.first.toLowerCase()}.${p.last.toLowerCase()}@example.com`,
  is_admin: p.admin,
  is_blocked: false,
  has_tracker_account: p.tracker,
  team: p.team,
  created_at: shiftDays(TODAY, -int(200, 900)),
  last_login: null as string | null,
}));

/** The service account a ticket is filed under when the submitter has no
 *  tracker licence. Reporter and submitter diverge here — see README. */
const FALLBACK_REPORTER = {
  id: "svc-intake",
  display_name: "Portal Intake Service",
  email: "intake@example.com",
};

const withTracker = people.filter((p) => p.has_tracker_account);
const agents = withTracker.slice(0, 7);

/**
 * Signal, rule 3: Billing & Revenue is deliberately the overloaded team, so
 * the by-team panel ranks something real rather than six near-identical rows.
 */
const TEAM_WEIGHTS: Record<string, number> = {
  "Customer Operations": 18,
  "Billing & Revenue": 34,
  "Field Services": 14,
  "Data Platform": 13,
  "Digital Channels": 13,
  Metering: 8,
};

/* -------------------------------------------------------------- templates */

/**
 * Reused templates are what give the repeat-incident panel something real to
 * find. 120 unique summaries would cluster into nothing.
 */
const SUPPORT_TEMPLATES = [
  { s: "Timeout when opening large accounts in {app}", d: "Accounts with many service points take over a minute to load and often error out entirely. Several people in {ba} have hit this today.", c: "Batch Jobs", t: "Bug / Something is broken" },
  { s: "{app} login loop after password reset", d: "After resetting a password the sign-in page accepts the credentials and then bounces straight back to the login screen. Clearing cookies fixes it temporarily.", c: "Authentication", t: "Bug / Something is broken" },
  { s: "Nightly export from {app} finished with zero rows", d: "The scheduled export produced a file but it contained only the header row. Yesterday's run was fine. No error appeared in the confirmation email.", c: "Batch Jobs", t: "Bug / Something is broken" },
  { s: "Need read access to {app} for a new starter in {ba}", d: "A new team member joined this week and needs the same read-only access the rest of the team has. Manager approval is attached.", c: "Authentication", t: "Access request" },
  { s: "Duplicate notifications sent from {app}", d: "Customers are reporting they received the same message three times within a few minutes. It seems to happen after a retry.", c: "Integrations", t: "Bug / Something is broken" },
  { s: "{app} report totals do not match the source figures", d: "The summary at the top of the report is a few percent lower than the sum of the rows underneath it. It looks like something is being filtered out.", c: "Reporting", t: "Data or report request" },
  { s: "Search in {app} returns no results for valid records", d: "Searching by exact reference returns nothing, but the record opens fine from a direct link. Started sometime after the weekend.", c: "Search Index", t: "Bug / Something is broken" },
  { s: "How do I schedule a recurring extract from {app}?", d: "I need this to run every Monday morning and land in the shared folder for {ba}. I can't find the option anywhere in the interface.", c: "Scheduler", t: "How do I…? (question)" },
  { s: "Sync between {app} and the downstream system is hours behind", d: "Records updated this morning still show yesterday's values downstream. It's not clear whether the job is stuck or just slow.", c: "Data Sync", t: "Performance issue" },
  { s: "Add {ba} as an option in the {app} dropdown", d: "The list of business areas is missing ours, so we have to pick something else and correct it later. Small change, but it affects every submission.", c: "UI / Frontend", t: "Configuration change" },
  { s: "{app} page is blank on first load, works after refresh", d: "Nothing renders on the first visit of the day — just a white page. A hard refresh brings it back every time.", c: "UI / Frontend", t: "Bug / Something is broken" },
  { s: "Bulk upload to {app} rejects the file without saying why", d: "The upload fails with a generic error. The file opens fine in a spreadsheet and matches the template we were given.", c: "Integrations", t: "Bug / Something is broken" },
];

const PROJECT_TEMPLATES = [
  { s: "Consolidate billing exports into one nightly job", p: "Four separate exports run at different times and land in different places, so reconciliation is manual every morning.", r: "One scheduled job, one output location, a failure alert, and a retention policy agreed with {ba}." },
  { s: "Self-service access requests for {app}", p: "Every access change is a ticket that a person has to action by hand, which takes days and creates a backlog.", r: "A request form, a manager approval step, automatic provisioning, and an auditable record of who granted what." },
  { s: "Replace the manual {ba} reconciliation spreadsheet", p: "A single spreadsheet maintained by one person is the system of record for a process the whole team depends on.", r: "A stored dataset, a scheduled refresh, a reviewed variance report, and no single point of failure." },
  { s: "Single sign-on across {app} and the field tools", p: "Field staff maintain separate credentials for each tool, which drives password resets and slows shift handover.", r: "One identity provider, session continuity across tools, and a documented offboarding path." },
  { s: "Real-time status feed for {app} outages", p: "During an incident, customer-facing teams have no reliable source of truth and are answering from rumour.", r: "A published status endpoint, an internal dashboard, and an agreed update cadence during incidents." },
  { s: "Automated data quality checks on the {ba} feed", p: "Bad records are discovered downstream, days later, usually by a customer complaint.", r: "Validation at ingest, a quarantine path for failures, and a daily exceptions summary to the owning team." },
  { s: "Archive and retention policy for {app} records", p: "Nothing is ever deleted, so storage grows and search results are cluttered with records nobody needs.", r: "An agreed retention schedule, an archive tier, and a restore procedure that has actually been tested." },
  { s: "Consolidate the three {ba} reporting dashboards", p: "Three dashboards answer overlapping questions with slightly different numbers, so nobody trusts any of them.", r: "One dashboard, agreed definitions for each metric, and the other two retired rather than left running." },
  { s: "Mobile-friendly {app} for field crews", p: "The interface assumes a desktop, so crews photograph the screen or write details on paper and re-enter them later.", r: "A responsive layout for the three tasks crews actually do in the field, and offline tolerance for poor signal." },
  { s: "Standardise the intake form for {ba} requests", p: "Requests arrive by email in whatever shape the sender chose, so the first two days are spent asking for missing detail.", r: "A guided form per request type, required fields validated at submission, and routing based on the answers." },
  { s: "Retire the legacy {app} integration", p: "An unsupported integration is still in the critical path and nobody remaining has worked on it.", r: "A documented inventory of what depends on it, a replacement path, and a dated decommission plan." },
  { s: "Capacity forecasting for {ba} workload", p: "Staffing is planned from last month's volume, so peaks are absorbed by overtime rather than planned for.", r: "A volume model, a seasonal adjustment, and a monthly forecast the team lead actually reviews." },
];

/* ------------------------------------------------- label -> raw status map */

const SUPPORT_LABEL_WEIGHTS = {
  Submitted: 35,
  "Being Reviewed": 15,
  "Work Has Started": 20,
  "On Hold": 12,
  Completed: 22,
} as const;

const SUPPORT_RAW: Record<string, string[]> = {
  Submitted: ["Open", "Open", "To Do", "Backlog"],
  "Being Reviewed": ["In Review", "In Review", "Code Review", "UAT"],
  "Work Has Started": ["In Progress", "In Progress", "Implementing"],
  "On Hold": ["Blocked", "On Hold"],
  Completed: ["Done", "Done", "Closed", "Resolved"],
};

/** Weighted to the early stages — a pipeline where most work is already
 *  approved isn't a pipeline. */
const PROJECT_LABEL_WEIGHTS = {
  "New Idea": 22,
  "Requirements Gathering": 20,
  "Technical Review In Progress": 15,
  "Business Case In Progress": 12,
  "Project Approved": 10,
  Hold: 7,
  "Project In Progress": 8,
  "Project Completed": 6,
} as const;

const PROJECT_RAW: Record<string, string> = {
  "New Idea": "Funnel",
  "Requirements Gathering": "Backlog",
  "Technical Review In Progress": "Analyzing",
  "Business Case In Progress": "Validating on Staging",
  "Project Approved": "Releasing",
  Hold: "Deploying to Production",
  "Project In Progress": "In Progress",
  "Project Completed": "Done",
};

/**
 * Age by label, in days-ago. This is what produces a believable age-bucket
 * split: fresh Submitted tickets are green, the On Hold slice is the stale red
 * tail, and Completed spreads back six months so the volume chart has shape at
 * every grouping.
 */
const AGE_BY_LABEL: Record<string, [number, number]> = {
  Submitted: [0, 15],
  "Being Reviewed": [2, 19],
  "Work Has Started": [3, 26],
  "On Hold": [9, 60],
  Completed: [1, 66],
  "New Idea": [3, 40],
  "Requirements Gathering": [15, 80],
  "Technical Review In Progress": [25, 110],
  "Business Case In Progress": [40, 140],
  "Project Approved": [55, 160],
  Hold: [50, 165],
  "Project In Progress": [70, 175],
  "Project Completed": [90, 179],
};

const SUPPORT_PRIORITY_WEIGHTS: Record<Priority, number> = {
  Blocker: 5,
  Critical: 13,
  Major: 44,
  Minor: 38,
};
/** Projects aren't triaged by urgency. */
const PROJECT_PRIORITY_WEIGHTS: Record<Priority, number> = {
  Blocker: 0,
  Critical: 2,
  Major: 20,
  Minor: 78,
};

/* ------------------------------------------------------------------ types */

type RawTicket = {
  key: string;
  summary: string;
  description: string;
  status: string;
  priority: Priority;
  assignee: string | null;
  reporter: string | null;
  submitter: string | null;
  submitter_id: string | null;
  application: string;
  component: string;
  team: string;
  request_type: string;
  created_iso: string;
  updated_iso: string;
  due_iso: string | null;
  resolved_iso: string | null;
  is_project: boolean;
  comments: { author: string; body: string; created: string }[];
  history: { date: string; from_status: string | null; to_status: string }[];
  attachments: { id: string; filename: string; mime_type: string; size: number }[];
  project_fields?: {
    leader: string;
    program: string;
    problem_statement: string;
    requirements: string;
    business_case_type: string;
    business_case: string;
  };
};

/* -------------------------------------------------------------- resolution */

/**
 * SLA compliance is tuned to the low-to-mid 80s. 100% looks fake and 60% looks
 * broken. Resolution time correlates inversely with priority — that is the
 * sanity check a reviewer runs on the "avg resolution by priority" chart, and
 * failing it discredits everything else on the page.
 */
const SLA_COMPLIANCE_TARGET = 0.86;

function resolutionFor(priority: Priority, createdIso: string): string {
  const budget = DEFAULT_SLA_HOURS[priority];
  const compliant = chance(SLA_COMPLIANCE_TARGET);
  // inside budget: 15%–95% of it. outside: 1.1x–3.2x, so breaches are visible
  // as a real tail rather than a cluster just past the line.
  const factor = compliant ? 0.15 + rnd() * 0.8 : 1.1 + rnd() * 2.1;
  const hours = Math.max(0.4, budget * factor);
  return usesCalendarHours(priority)
    ? shiftHours(createdIso, hours)
    : addBusinessHours(createdIso, hours);
}

/* ------------------------------------------------------- ticket assembly */

const COMMENT_BODIES = [
  "Thanks for the detail — picking this up now.",
  "Could you confirm which browser you were using when this happened?",
  "Reproduced on my side. Raising it with the team that owns this component.",
  "We've applied a workaround for now; a permanent fix is scheduled.",
  "Waiting on approval from the owning team before we can proceed.",
  "This looks related to the change that went out last week. Investigating.",
  "Any update on this? It's now blocking two people on our side.",
  "Deployed the fix this morning. Please confirm it looks right to you.",
  "Closing this out — reopen if it comes back.",
];

let supportSeq = 30400;
let projectSeq = 1180;

function makeSupport(): RawTicket {
  const label = weighted(SUPPORT_LABEL_WEIGHTS as unknown as Record<string, number>);
  const status = pick(SUPPORT_RAW[label]);
  const priority = weighted(SUPPORT_PRIORITY_WEIGHTS) as Priority;
  const team = weighted(TEAM_WEIGHTS);
  const tpl = pick(SUPPORT_TEMPLATES);
  const app = pick(DEFAULT_APPLICATIONS);

  const [lo, hi] = AGE_BY_LABEL[label];
  const created = shiftDays(TODAY, -(lo + rnd() * (hi - lo)));
  const terminal = label === "Completed";
  const resolved = terminal ? resolutionFor(priority, created) : null;

  const submitter = pick(people);
  const noTracker = !submitter.has_tracker_account;
  const reporter = noTracker ? FALLBACK_REPORTER.display_name : submitter.display_name;
  const assignee = label === "Submitted" ? (chance(0.45) ? pick(agents).display_name : null)
    : noTracker && chance(0.5) ? FALLBACK_REPORTER.display_name
    : pick(agents).display_name;

  // Roughly a third of open tickets overdue: enough that the red rows read as
  // a feature, not so many the queue looks abandoned.
  const dueFinal = terminal
    ? shiftDays(created, int(5, 40))
    : chance(0.34)
      ? shiftDays(TODAY, -int(1, 22))
      : shiftDays(TODAY, int(1, 34));

  const comments = buildComments(label, submitter.display_name, assignee);
  const history = buildHistory(created, status, resolved, false);
  const updated = resolved ?? history[history.length - 1]?.date ?? created;

  return {
    key: `REQ-${++supportSeq}`,
    summary: fill(tpl.s, app, team),
    description: fill(tpl.d, app, team),
    status,
    priority,
    assignee,
    reporter,
    submitter: submitter.display_name,
    submitter_id: submitter.id,
    application: app,
    component: tpl.c,
    team,
    request_type: tpl.t,
    created_iso: created,
    updated_iso: updated,
    due_iso: dueFinal,
    resolved_iso: resolved,
    is_project: false,
    comments,
    history,
    attachments: chance(0.22) ? [randomAttachment()] : [],
  };
}

/** Closed support work, spread evenly back six months. Same templates, so the
 *  clustering has real history to find rather than only this month's tickets. */
function makeArchivedSupport(i: number): RawTicket {
  const t = makeSupport();
  const status = pick(SUPPORT_RAW.Completed);
  void i;
  const created = shiftDays(TODAY, -(9 + rnd() * 173));
  t.status = status;
  t.created_iso = created;
  t.resolved_iso = resolutionFor(t.priority, created);
  t.due_iso = shiftDays(created, int(5, 40));
  t.history = buildHistory(created, status, t.resolved_iso, false);
  t.updated_iso = t.resolved_iso;
  return t;
}

function makeProject(): RawTicket {
  const label = weighted(PROJECT_LABEL_WEIGHTS as unknown as Record<string, number>);
  const status = PROJECT_RAW[label];
  const priority = weighted(PROJECT_PRIORITY_WEIGHTS) as Priority;
  const team = weighted(TEAM_WEIGHTS);
  const tpl = pick(PROJECT_TEMPLATES);
  const app = pick(DEFAULT_APPLICATIONS);

  const [lo, hi] = AGE_BY_LABEL[label];
  const created = shiftDays(TODAY, -(lo + rnd() * (hi - lo)));
  const terminal = label === "Project Completed";
  const resolved = terminal ? shiftDays(created, int(30, 90)) : null;

  const submitter = pick(people);
  const leader = pick(agents);
  const history = buildHistory(created, status, resolved, true);
  const updated = resolved ?? history[history.length - 1]?.date ?? created;

  return {
    key: `PRJ-${++projectSeq}`,
    summary: fill(tpl.s, app, team),
    description: fill(tpl.p, app, team),
    status,
    priority,
    assignee: chance(0.85) ? leader.display_name : null,
    reporter: submitter.has_tracker_account ? submitter.display_name : FALLBACK_REPORTER.display_name,
    submitter: submitter.display_name,
    submitter_id: submitter.id,
    application: app,
    component: pick(DEFAULT_COMPONENTS),
    team,
    request_type: "Project request",
    created_iso: created,
    updated_iso: updated,
    due_iso: terminal ? shiftDays(created, int(40, 120)) : chance(0.3) ? shiftDays(TODAY, -int(2, 30)) : shiftDays(TODAY, int(10, 120)),
    resolved_iso: resolved,
    is_project: true,
    comments: buildComments(label, submitter.display_name, leader.display_name),
    history,
    attachments: chance(0.3) ? [randomAttachment()] : [],
    project_fields: {
      leader: leader.display_name,
      program: pick(DEFAULT_PROGRAMS),
      problem_statement: fill(tpl.p, app, team),
      requirements: fill(tpl.r, app, team),
      business_case_type: pick(DEFAULT_BUSINESS_CASE_TYPES),
      business_case: `Estimated annual impact of ${(int(18, 340) * 1000).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })}, based on ${int(2, 14)} hours per week currently spent on this across ${team}.`,
    },
  };
}

function fill(s: string, app: string, ba: string) {
  return s.replaceAll("{app}", app).replaceAll("{ba}", ba);
}

function buildComments(label: string, submitter: string, assignee: string | null) {
  const n = label === "Submitted" ? int(0, 1) : label === "Completed" ? int(2, 4) : int(1, 3);
  const out: { author: string; body: string; created: string }[] = [];
  for (let i = 0; i < n; i++) {
    out.push({
      author: i % 2 === 0 ? (assignee ?? "Support Team") : submitter,
      body: pick(COMMENT_BODIES),
      created: "",
    });
  }
  return out;
}

/**
 * History carries raw transitions; the status layer adds the plain-language
 * label at read time so the timeline never re-runs the map client-side.
 *
 * The path is built from where the status actually sits on the pipeline, which
 * matters most for held tickets: a ticket that reached In Progress and then got
 * Blocked must show that it got there. Emitting Open → Blocked would make the
 * detail page draw the hold marker back at Submitted, telling the requester the
 * work they watched start had been undone.
 */
const SUPPORT_CHAIN = ["Open", "In Review", "In Progress", "Done"];
const PROJECT_CHAIN = [
  "Funnel", "Backlog", "Analyzing", "Validating on Staging", "Releasing", "In Progress", "Done",
];
const SUPPORT_STEP_OF: Record<string, number> = {
  Open: 0, "To Do": 0, Backlog: 0,
  "In Review": 1, "Code Review": 1, UAT: 1,
  "In Progress": 2, Implementing: 2,
  Done: 3, Closed: 3, Resolved: 3, Production: 3,
};
const PROJECT_STEP_OF: Record<string, number> = {
  Funnel: 0, Backlog: 1, Analyzing: 2, "Validating on Staging": 3,
  Releasing: 4, "In Progress": 5, Implementing: 5, Done: 6,
};

function buildHistory(created: string, status: string, resolved: string | null, isProject: boolean) {
  const chain = isProject ? PROJECT_CHAIN : SUPPORT_CHAIN;
  const stepOf = isProject ? PROJECT_STEP_OF : SUPPORT_STEP_OF;
  const step = stepOf[status];

  const path =
    step === undefined
      ? // A hold status has no step of its own, so it paused somewhere partway.
        [...chain.slice(0, isProject ? int(2, 5) : int(1, 3)), status]
      : [...chain.slice(0, step), status];

  const end = resolved ?? TODAY;
  const span = new Date(end).getTime() - new Date(created).getTime();
  const out: { date: string; from_status: string | null; to_status: string }[] = [];
  path.forEach((s, i) => {
    const at = new Date(new Date(created).getTime() + (span * i) / Math.max(path.length, 1));
    out.push({ date: at.toISOString(), from_status: i === 0 ? null : path[i - 1], to_status: s });
  });
  return out;
}

let attachSeq = 0;
function randomAttachment() {
  attachSeq++;
  const image = chance(0.5);
  // Types the demo can actually synthesize bytes for. A fixture that declares
  // image/png and then serves something else is a small lie that shows up as a
  // broken image in the one screenshot people look at.
  return image
    ? { id: `att-${attachSeq}`, filename: `screenshot-${attachSeq}.svg`, mime_type: "image/svg+xml", size: int(48, 900) * 1024 }
    : { id: `att-${attachSeq}`, filename: pick(["error-log.txt", "approval-note.txt", "sample-export.csv", "steps-to-reproduce.txt"]), mime_type: pick(["text/plain", "text/plain", "text/csv"]), size: int(2, 400) * 1024 };
}

/* -------------------------------------------------------------- assembly */

/**
 * THE LIVE QUEUE — 120 support + 28 project, the counts the guide specifies.
 * These are what the work queue shows by default, and their status shares are
 * the ones the guide tunes (Submitted 35%, Being Reviewed 15%, Work Has
 * Started 20%, On Hold 8%, Completed 22%).
 */
const tickets: RawTicket[] = [];
for (let i = 0; i < 120; i++) tickets.push(makeSupport());
for (let i = 0; i < 28; i++) tickets.push(makeProject());

/**
 * THE ARCHIVE — 180 more closed support tickets, spread back six months.
 *
 * This is a deliberate departure from the guide's flat ~148, and the reason is
 * worth stating. The guide asks the volume chart to show created running
 * slightly ahead of resolved. At 148 tickets with 22% closed there are only
 * ~26 resolutions across the whole history, so the resolved line sits near
 * zero and the chart reads as a team that has never closed anything — a much
 * worse story than the one intended, and an obviously synthetic one.
 *
 * Real queues carry far more closed tickets than open ones. Adding the archive
 * fixes the volume chart, gives SLA compliance a real sample to measure, and
 * feeds the repeat-incident clustering genuine history. The live queue the
 * user actually sees is still 148, because every list endpoint excludes
 * completed work by default.
 */
for (let i = 0; i < 180; i++) tickets.push(makeArchivedSupport(i));

/* --------------------------------------------------------- planted edges */

/**
 * Planted deliberately rather than hoped for. These are the states that break
 * layouts, and finding them in a fixture beats finding them live.
 */
const noTrackerPerson = people.find((p) => !p.has_tracker_account)!;

// 1. unassigned
tickets[0].assignee = null;
// 2. summary at the form's 120-character maximum
tickets[1].summary =
  "Scheduled overnight reconciliation between the Billing Engine and the Meter Data Hub silently drops records after retry".slice(0, 120);
// 3. six comments — tests detail-page scroll
tickets[2].comments = COMMENT_BODIES.slice(0, 7).map((body, i) => ({
  author: i % 2 === 0 ? tickets[2].assignee ?? "Support Team" : tickets[2].submitter!,
  body,
  created: "",
}));
// 4. one image attachment and one download-only attachment on the same ticket
tickets[3].attachments = [
  { id: "att-img-1", filename: "error-screen.svg", mime_type: "image/svg+xml", size: 184_320 },
  { id: "att-doc-1", filename: "browser-console.txt", mime_type: "text/plain", size: 4_096 },
];
// 5. completed same day
tickets[4].status = "Done";
tickets[4].priority = "Blocker";
tickets[4].created_iso = shiftDays(TODAY, -9);
tickets[4].resolved_iso = shiftHours(tickets[4].created_iso, 5);
tickets[4].updated_iso = tickets[4].resolved_iso;
tickets[4].due_iso = shiftDays(tickets[4].created_iso, 6);
tickets[4].history = buildHistory(tickets[4].created_iso, "Done", tickets[4].resolved_iso, false);
// 6. open 90+ days
tickets[5].status = "Blocked";
tickets[5].created_iso = shiftDays(TODAY, -104);
tickets[5].resolved_iso = null;
tickets[5].due_iso = shiftDays(TODAY, -61);
tickets[5].updated_iso = shiftDays(TODAY, -38);
tickets[5].history = buildHistory(tickets[5].created_iso, "Blocked", null, false);
// 7. submitted by a user with no tracker account — reporter/submitter split
tickets[6].submitter = noTrackerPerson.display_name;
tickets[6].submitter_id = noTrackerPerson.id;
tickets[6].reporter = FALLBACK_REPORTER.display_name;
tickets[6].description =
  `Submitted via the portal by ${noTrackerPerson.display_name} (${noTrackerPerson.email}).\n\n` +
  tickets[6].description;
// 8. missing every optional field
tickets[7].assignee = null;
tickets[7].due_iso = null;
tickets[7].attachments = [];
tickets[7].comments = [];
// 9. an On Hold project ticket, so Hold-pinned-to-step-4 renders
const heldProject = tickets.find((t) => t.is_project)!;
heldProject.status = "Deploying to Production";
heldProject.resolved_iso = null;
heldProject.history = buildHistory(heldProject.created_iso, "Releasing", null, true);

/* ----------------------------------------- comment timestamps, then sort */

for (const t of tickets) {
  const end = new Date(t.resolved_iso ?? t.updated_iso ?? TODAY).getTime();
  const start = new Date(t.created_iso).getTime();
  t.comments.forEach((c, i) => {
    c.created = new Date(start + ((end - start) * (i + 1)) / (t.comments.length + 1)).toISOString();
  });
  t.updated_iso =
    t.resolved_iso ??
    [...t.comments.map((c) => c.created), ...t.history.map((h) => h.date), t.created_iso].sort().pop()!;
}

tickets.sort((a, b) => b.created_iso.localeCompare(a.created_iso));

/* ------------------------------------------------------------------ write */

const outDir = path.join(process.cwd(), "src", "data");
mkdirSync(outDir, { recursive: true });

writeFileSync(
  path.join(outDir, "tickets.json"),
  JSON.stringify({ generated_from_seed: SEED, pinned_today: TODAY, tickets }, null, 2),
);
writeFileSync(
  path.join(outDir, "people.json"),
  JSON.stringify({ people, fallback_reporter: FALLBACK_REPORTER }, null, 2),
);

const support = tickets.filter((t) => !t.is_project).length;
const live = tickets.filter(
  (t) => !["Done", "Closed", "Resolved"].includes(t.status) || t.key.startsWith("PRJ"),
).length;
console.log(
  `Wrote ${tickets.length} tickets (${support} support, ${tickets.length - support} project; ~${live} in the live queue) ` +
    `and ${people.length} directory records. Seed ${SEED}, today pinned to ${TODAY.slice(0, 10)}.`,
);
