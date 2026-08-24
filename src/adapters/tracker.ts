/**
 * SEAM 1 — the ticket source.
 *
 * Real deployment: the tracker's REST API. Demo: the JSON fixture held in
 * memory. Four functions and a narrow return shape; no route, page or
 * component reaches past this module to a raw tracker record. That discipline
 * is the entire reason the demo build was a day's work rather than a rewrite —
 * and if any caller did reach past it, the technique would collapse.
 *
 * The USE_FIXTURES branch happens once, here, at module load. Do not scatter
 * the flag.
 */
import fixture from "@/data/tickets.json";
import type {
  Attachment,
  ClaimLogEntry,
  Comment,
  HistoryEntry,
  Priority,
  TicketDetail,
  TicketSummary,
} from "@/domain/types";
import {
  loadStatusConfig,
  translate,
  stepIndex,
  holdStepIndex,
  isHoldLabel,
  isOverdue,
  type StatusConfig,
} from "@/domain/status";
import { TODAY_ISO, displayDate, displayDateTime } from "@/domain/clock";
import { readClaimLog, readTicketStatus, writeTicketStatus, appendClaim } from "./store";

const USE_FIXTURES = process.env.USE_FIXTURES !== "false";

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
  comments: Comment[];
  history: { date: string; from_status: string | null; to_status: string }[];
  attachments: Omit<Attachment, "is_image">[];
  project_fields?: TicketDetail["project_fields"];
};

const g = globalThis as unknown as { __tickets?: RawTicket[] };

function raw(): RawTicket[] {
  if (!g.__tickets) {
    if (!USE_FIXTURES) throw new Error("Live tracker adapter not configured in this build.");
    g.__tickets = JSON.parse(JSON.stringify(fixture.tickets)) as RawTicket[];
  }
  return g.__tickets;
}

/* --------------------------------------------------------------- mapping */

function toSummary(t: RawTicket, cfg: StatusConfig): TicketSummary {
  const { label, description } = translate(t.status, t.is_project, cfg);
  // The local store owns the submitter, because the tracker cannot hold it.
  const local = readTicketStatus(t.key);
  return {
    key: t.key,
    summary: t.summary,
    status: t.status,
    status_label: label,
    status_desc: description,
    priority: t.priority,
    assignee: t.assignee,
    reporter: t.reporter,
    submitter: local?.submitter_name ?? t.submitter,
    submitter_id: local?.submitter_id ?? t.submitter_id,
    application: t.application,
    component: t.component,
    team: t.team,
    request_type: t.request_type,
    due_date: displayDate(t.due_iso),
    due_date_iso: t.due_iso,
    overdue: isOverdue(label, t.due_iso, TODAY_ISO),
    created: displayDate(t.created_iso)!,
    created_iso: t.created_iso,
    updated: displayDateTime(t.updated_iso)!,
    updated_iso: t.updated_iso,
    resolved_iso: t.resolved_iso,
    is_project: t.is_project,
  };
}

const IMAGE_TYPES = /^image\//;

function toDetail(t: RawTicket, cfg: StatusConfig): TicketDetail {
  const summary = toSummary(t, cfg);
  const history: HistoryEntry[] = t.history.map((h) => ({
    date: displayDateTime(h.date)!,
    from_status: h.from_status,
    to_status: h.to_status,
    // carried server-side so the timeline never re-runs the map client-side
    to_label: translate(h.to_status, t.is_project, cfg).label,
  }));
  return {
    ...summary,
    description: t.description,
    comments: t.comments.map((c) => ({ ...c, created: displayDateTime(c.created)! })),
    history,
    claim_log: readClaimLog(t.key),
    attachments: t.attachments.map((a) => ({
      ...a,
      // precomputed so the template never sniffs MIME strings in JavaScript
      is_image: IMAGE_TYPES.test(a.mime_type),
    })),
    pipeline_step: isHoldLabel(summary.status_label)
      ? holdStepIndex(t.history.map((h) => h.to_status), t.is_project, cfg)
      : stepIndex(summary.status_label, t.is_project, cfg),
    project_fields: t.project_fields,
  };
}

/* ----------------------------------------------------------------- reads */

export type ListFilter = {
  isProject?: boolean;
  includeCompleted?: boolean;
  submitterId?: string;
};

export function getTickets(filter: ListFilter = {}): TicketSummary[] {
  const cfg = loadStatusConfig();
  let out = raw().map((t) => toSummary(t, cfg));
  if (filter.isProject !== undefined) out = out.filter((t) => t.is_project === filter.isProject);
  if (filter.submitterId) out = out.filter((t) => t.submitter_id === filter.submitterId);
  // A work queue that opens showing everything ever closed is not a work queue.
  if (!filter.includeCompleted) {
    out = out.filter((t) => !isTerminal(t.status_label));
  }
  return out;
}

function isTerminal(label: string) {
  return label === "Completed" || label === "Project Completed";
}

/** Everything, unfiltered — analytics needs the closed tickets too. */
export function getAll(): TicketSummary[] {
  const cfg = loadStatusConfig();
  return raw().map((t) => toSummary(t, cfg));
}

export function getDetail(key: string): TicketDetail | null {
  const cfg = loadStatusConfig();
  const t = raw().find((x) => x.key === key);
  return t ? toDetail(t, cfg) : null;
}

export function rawStatuses(isProject?: boolean): string[] {
  const set = new Set(
    raw()
      .filter((t) => isProject === undefined || t.is_project === isProject)
      .map((t) => t.status),
  );
  return [...set].sort();
}

export function assignees(isProject?: boolean): string[] {
  const set = new Set(
    raw()
      .filter((t) => isProject === undefined || t.is_project === isProject)
      .map((t) => t.assignee)
      .filter((a): a is string => !!a),
  );
  return [...set].sort();
}

export function attachmentBlob(key: string, id: string) {
  const t = raw().find((x) => x.key === key);
  const a = t?.attachments.find((x) => x.id === id);
  return a ? { ...a, is_image: IMAGE_TYPES.test(a.mime_type) } : null;
}

/* ---------------------------------------------------------------- writes */

/** The portal writes narrowly: create, comment, claim. It never transitions a
 *  ticket — the tracker stays the source of truth for workflow state. */

let createSeq = 90000;

export function create(input: {
  summary: string;
  description: string;
  priority: Priority;
  application: string;
  component: string;
  team: string;
  request_type: string;
  is_project: boolean;
  submitter: string;
  submitter_id: string;
  /** False routes the ticket through the fallback service account. */
  submitter_has_tracker_account: boolean;
  fallback_reporter: string;
  project_fields?: TicketDetail["project_fields"];
}): TicketSummary {
  const key = `${input.is_project ? "PRJ" : "REQ"}-${++createSeq}`;
  const now = TODAY_ISO;
  const status = input.is_project ? "Funnel" : "Open";

  // Reporter/submitter split: without a tracker licence the ticket is filed
  // under the service account, and the real person is prepended to the body
  // AND recorded locally. Skip the local record and the ticket becomes
  // untraceable back to whoever filed it.
  const reporter = input.submitter_has_tracker_account
    ? input.submitter
    : input.fallback_reporter;
  const description = input.submitter_has_tracker_account
    ? input.description
    : `Submitted via the portal by ${input.submitter}.\n\n${input.description}`;

  const t: RawTicket = {
    key,
    summary: input.summary,
    description,
    status,
    priority: input.priority,
    assignee: null,
    reporter,
    submitter: input.submitter,
    submitter_id: input.submitter_id,
    application: input.application,
    component: input.component,
    team: input.team,
    request_type: input.request_type,
    created_iso: now,
    updated_iso: now,
    due_iso: null,
    resolved_iso: null,
    is_project: input.is_project,
    comments: [],
    history: [{ date: now, from_status: null, to_status: status }],
    attachments: [],
    project_fields: input.project_fields,
  };
  raw().unshift(t);
  writeTicketStatus({
    key,
    email: null,
    last_status: status,
    last_checked: now,
    submitter_name: input.submitter,
    submitter_id: input.submitter_id,
  });
  return toSummary(t, loadStatusConfig());
}

export function addComment(key: string, author: string, body: string): Comment | null {
  const t = raw().find((x) => x.key === key);
  if (!t) return null;
  const c: Comment = { author, body, created: new Date().toISOString() };
  t.comments.push(c);
  t.updated_iso = c.created;
  return { ...c, created: displayDateTime(c.created)! };
}

/** Claiming rewrites the submitter and appends to the audit log — an audited
 *  action, not a UI toggle. */
export function claim(key: string, actor: { id: string; display_name: string }): boolean {
  const cfg = loadStatusConfig();
  const t = raw().find((x) => x.key === key);
  if (!t) return false;
  const current = readTicketStatus(key);
  const oldSubmitter = current?.submitter_name ?? t.submitter;
  if (oldSubmitter === actor.display_name) return true;

  writeTicketStatus({
    key,
    email: null,
    last_status: t.status,
    last_checked: new Date().toISOString(),
    submitter_name: actor.display_name,
    submitter_id: actor.id,
  });
  const entry: ClaimLogEntry = {
    actor_name: actor.display_name,
    actor_id: actor.id,
    old_submitter: oldSubmitter,
    new_submitter: actor.display_name,
    date: displayDateTime(new Date().toISOString())!,
  };
  appendClaim(key, entry);
  void cfg;
  return true;
}
