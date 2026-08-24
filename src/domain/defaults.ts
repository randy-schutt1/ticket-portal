/**
 * SEED VALUES ONLY.
 *
 * "DB wins, defaults seed." These constants are written into the settings
 * store once at first boot and never read again by application code. Every
 * read goes through `getSetting()` in domain/settings.ts. Do not import a
 * default map directly from a page, route or component — that is exactly the
 * bug this file's placement is meant to prevent (the original kept three
 * readers for the same map, two of which bypassed the database and never saw
 * an admin edit).
 */

import type { Priority } from "./types";

/** raw tracker status -> [plain-language label, reassuring sentence] */
export const DEFAULT_STATUS_LABELS: Record<string, [string, string]> = {
  Open: ["Submitted", "We've received your request."],
  "To Do": ["Submitted", "We've received your request."],
  Backlog: ["Submitted", "We've received your request."],
  "In Review": ["Being Reviewed", "Our team is looking into this."],
  "Code Review": ["Being Reviewed", "Our team is looking into this."],
  UAT: ["Being Reviewed", "Our team is looking into this."],
  "In Progress": ["Work Has Started", "Someone is actively working on your request."],
  Implementing: ["Work Has Started", "Someone is actively working on your request."],
  Production: ["Completed", "Your request has been resolved."],
  Done: ["Completed", "Your request has been resolved."],
  Closed: ["Completed", "Your request has been resolved."],
  Resolved: ["Completed", "Your request has been resolved."],
  Blocked: ["On Hold", "We need more information before we proceed."],
  "On Hold": ["On Hold", "We need more information before we proceed."],
};

/**
 * The second map. Note `Backlog` means "Submitted" on the support map and
 * "Requirements Gathering" here — the same raw status translates differently
 * depending on which board the ticket lives on. That is the whole argument for
 * two maps rather than one merged table.
 */
export const DEFAULT_PROJECT_STATUS_LABELS: Record<string, string> = {
  Funnel: "New Idea",
  Backlog: "Requirements Gathering",
  Analyzing: "Technical Review In Progress",
  "Validating on Staging": "Business Case In Progress",
  Releasing: "Project Approved",
  "In Progress": "Project In Progress",
  Implementing: "Project In Progress",
  "Deploying to Production": "Hold",
  Done: "Project Completed",
};

export const DEFAULT_PIPELINE_STEPS = [
  "Submitted",
  "Being Reviewed",
  "Work Has Started",
  "Completed",
];

export const DEFAULT_PROJECT_PIPELINE_STEPS = [
  "New Idea",
  "Requirements Gathering",
  "Technical Review In Progress",
  "Business Case In Progress",
  "Project Approved",
  "Project In Progress",
  "Project Completed",
];

/**
 * Kept separate from the step array precisely so a label can point at a step
 * it isn't named after: `Hold` pins to `Project Approved` rather than getting
 * a box of its own.
 */
export const DEFAULT_PROJECT_LABEL_STEPS: Record<string, number> = {
  "New Idea": 0,
  "Requirements Gathering": 1,
  "Technical Review In Progress": 2,
  "Business Case In Progress": 3,
  "Project Approved": 4,
  Hold: 4,
  "Project In Progress": 5,
  "Project Completed": 6,
};

/**
 * Hours budget per priority. Blocker and Critical are measured in CALENDAR
 * hours (an outage doesn't wait for Monday); Major and Minor in BUSINESS
 * hours. The budgets match the turnaround the submit form promises against
 * each priority option, so a user who self-triages honestly gets the service
 * the dropdown described.
 */
export const DEFAULT_SLA_HOURS: Record<Priority, number> = {
  Blocker: 12,
  Critical: 24,
  Major: 16,
  Minor: 80,
};

export const DEFAULT_SLA_TARGET_PCT = 90;

/** Green / yellow / red split, in days. */
export const DEFAULT_AGE_THRESHOLDS = { green_max_days: 7, yellow_max_days: 14 };

export const DEFAULT_REQUEST_TYPES = [
  "Bug / Something is broken",
  "Access request",
  "How do I…? (question)",
  "Data or report request",
  "New feature",
  "Configuration change",
  "Performance issue",
  "Other",
];

export const DEFAULT_APPLICATIONS = [
  "Customer Web Portal",
  "Billing Engine",
  "Field Dispatch",
  "Meter Data Hub",
  "Outage Map",
  "Payment Gateway",
  "Service Order API",
  "Notification Service",
];

export const DEFAULT_COMPONENTS = [
  "Authentication",
  "Batch Jobs",
  "Reporting",
  "Data Sync",
  "UI / Frontend",
  "Integrations",
  "Scheduler",
  "Search Index",
];

export const DEFAULT_TEAMS = [
  "Customer Operations",
  "Billing & Revenue",
  "Field Services",
  "Data Platform",
  "Digital Channels",
  "Metering",
];

export const DEFAULT_PROGRAMS = [
  "Existing program",
  "New program",
  "Enhancement to existing work",
];

export const DEFAULT_BUSINESS_CASE_TYPES = [
  "Cost savings",
  "Revenue growth",
  "Regulatory / compliance",
  "Operational efficiency",
];

export const DEFAULT_BRANDING = {
  portal_title: "Frontdesk",
  tagline: "A tracker your users don't need training to use.",
  footer_text: "Frontdesk — public demo. All data is synthetic.",
};

export const DEFAULT_ANALYTICS_SETTINGS = {
  default_range_days: 90,
  show_critical_table: true,
  show_sla: true,
  show_age_buckets: true,
  show_volume: true,
  show_resolution_by_priority: true,
  show_by_team: true,
  show_categories: true,
  /** Jaccard similarity threshold for repeat-incident clustering. */
  cluster_threshold: 0.5,
  cluster_min_group: 3,
};

/** Every settings key, with its seed value. Written once at first boot. */
export const SETTINGS_SEED: Record<string, unknown> = {
  STATUS_LABELS: DEFAULT_STATUS_LABELS,
  PROJECT_STATUS_LABELS: DEFAULT_PROJECT_STATUS_LABELS,
  PIPELINE_STEPS: DEFAULT_PIPELINE_STEPS,
  PROJECT_PIPELINE_STEPS: DEFAULT_PROJECT_PIPELINE_STEPS,
  PROJECT_LABEL_STEPS: DEFAULT_PROJECT_LABEL_STEPS,
  SLA_HOURS: DEFAULT_SLA_HOURS,
  SLA_TARGET_PCT: DEFAULT_SLA_TARGET_PCT,
  AGE_THRESHOLDS: DEFAULT_AGE_THRESHOLDS,
  REQUEST_TYPES: DEFAULT_REQUEST_TYPES,
  APPLICATIONS: DEFAULT_APPLICATIONS,
  COMPONENTS: DEFAULT_COMPONENTS,
  TEAMS: DEFAULT_TEAMS,
  PROGRAMS: DEFAULT_PROGRAMS,
  BUSINESS_CASE_TYPES: DEFAULT_BUSINESS_CASE_TYPES,
  BRANDING: DEFAULT_BRANDING,
  ANALYTICS: DEFAULT_ANALYTICS_SETTINGS,
};

export type SettingKey = keyof typeof SETTINGS_SEED;
