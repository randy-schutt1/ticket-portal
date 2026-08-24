/**
 * DOMAIN TYPES
 *
 * Two ticket shapes and the local bookkeeping tables. Everything the UI reads
 * comes from one of these; nothing downstream touches the tracker's raw JSON.
 */

export type Priority = "Blocker" | "Critical" | "Major" | "Minor";

export const PRIORITIES: Priority[] = ["Blocker", "Critical", "Major", "Minor"];

/** The five plain-language labels the support map collapses to. */
export type SupportLabel =
  | "Submitted"
  | "Being Reviewed"
  | "Work Has Started"
  | "Completed"
  | "On Hold";

/** The list-view shape. Keep it small — a queue page renders a hundred. */
export type TicketSummary = {
  key: string;
  summary: string;
  /** Raw tracker status. Kept for team users and queue filters. */
  status: string;
  /** Plain-language label — see domain/status.ts */
  status_label: string;
  /** The reassuring sentence for that label. */
  status_desc: string;
  priority: Priority;
  /** Null means unassigned. Render it, don't hide it. */
  assignee: string | null;
  /** Who the ticket is filed under in the tracker. */
  reporter: string | null;
  /** Who actually used the portal. Diverges from reporter — see README. */
  submitter: string | null;
  submitter_id: string | null;
  application: string;
  component: string;
  team: string;
  request_type: string;
  /** Display-formatted, e.g. "August 12, 2026" */
  due_date: string | null;
  /** Raw ISO twin. Client-side sorting needs it: "August 12" sorts before "January". */
  due_date_iso: string | null;
  /** Computed, never stored. */
  overdue: boolean;
  created: string;
  created_iso: string;
  updated: string;
  updated_iso: string;
  resolved_iso: string | null;
  is_project: boolean;
};

export type Comment = { author: string; body: string; created: string };

export type HistoryEntry = {
  date: string;
  from_status: string | null;
  to_status: string;
  /** Carried so the timeline reads in plain language without re-running the map. */
  to_label: string;
};

export type ClaimLogEntry = {
  actor_name: string;
  actor_id: string;
  old_submitter: string | null;
  new_submitter: string;
  date: string;
};

export type Attachment = {
  id: string;
  filename: string;
  mime_type: string;
  size: number;
  /** Precomputed server-side so the template never sniffs MIME strings in JS. */
  is_image: boolean;
};

export type TicketDetail = TicketSummary & {
  description: string | null;
  comments: Comment[];
  history: HistoryEntry[];
  claim_log: ClaimLogEntry[];
  attachments: Attachment[];
  /** 0-based index into the relevant step set. */
  pipeline_step: number;
  /** Project-only questionnaire fields. */
  project_fields?: {
    leader: string;
    program: string;
    problem_statement: string;
    requirements: string;
    business_case_type: string;
    business_case: string;
  };
};

export type Person = {
  id: string;
  display_name: string;
  email: string;
  is_admin: boolean;
  is_blocked: boolean;
  /** Decides the reporter path at submit time. */
  has_tracker_account: boolean;
  team: string;
  created_at: string;
  last_login: string | null;
};
