/**
 * THE STATUS TRANSLATION LAYER — the lead feature.
 *
 * A developer tracker exposes its workflow states directly: Funnel, Backlog,
 * Analyzing, Validating on Staging, Releasing, Deploying to Production. Those
 * names are meaningful to the four people who configured the board and nobody
 * else. A business user reading "Validating on Staging" learns nothing about
 * whether their request is going to happen.
 *
 * The tracker's vocabulary is an implementation detail that was leaking into a
 * user interface. One table fixes it. Three moves:
 *
 *   1. COLLAPSE  — fourteen raw statuses become five labels. A fifteenth
 *                  tracker status needs a table row, not a UI change.
 *   2. REASSURE  — each label carries a sentence written for the person who is
 *                  waiting. That sentence is most of the product.
 *   3. SEQUENCE  — the labels are ordered, so a status becomes a position on a
 *                  progress bar rather than a word in a badge.
 *
 * Pure functions over plain data. Every function here takes an explicit config
 * object; the `*FromSettings` wrappers at the bottom are the only things that
 * touch the settings accessor. That split is what makes the whole file
 * testable with no server and no fixtures.
 */

import { getSetting } from "./settings";

export type StatusConfig = {
  /** raw status -> [label, description] */
  statusLabels: Record<string, [string, string]>;
  /** raw status -> label (project board) */
  projectStatusLabels: Record<string, string>;
  pipelineSteps: string[];
  projectPipelineSteps: string[];
  /** label -> step index, so a label can point at a step it isn't named after */
  projectLabelSteps: Record<string, number>;
};

export type Translated = { label: string; description: string };

/** The one label that is a state a ticket is *in*, not a stage it has reached. */
export const ON_HOLD = "On Hold";
/** Its project-board equivalent. */
export const PROJECT_HOLD = "Hold";
/** Resolving to this label is what "terminal" means. Never a hardcoded status list. */
export const TERMINAL_SUPPORT_LABEL = "Completed";
export const TERMINAL_PROJECT_LABEL = "Project Completed";

/* -------------------------------------------------------------- translation */

/**
 * Support board. An unknown raw status returns the raw string with an empty
 * description and never throws — a tracker status you've never seen must
 * render as itself, not as a 500.
 */
export function translateSupport(raw: string, cfg: StatusConfig): Translated {
  const hit = cfg.statusLabels[raw];
  if (!hit) return { label: raw, description: "" };
  return { label: hit[0], description: hit[1] };
}

/**
 * Project board. Note `Backlog` resolves to "Submitted" under the support map
 * and "Requirements Gathering" here — the same raw status translates
 * differently depending on which board the ticket lives on.
 */
export function translateProject(raw: string, cfg: StatusConfig): Translated {
  const label = cfg.projectStatusLabels[raw];
  if (!label) return { label: raw, description: "" };
  return { label, description: projectDescription(label) };
}

export function translate(raw: string, isProject: boolean, cfg: StatusConfig): Translated {
  return isProject ? translateProject(raw, cfg) : translateSupport(raw, cfg);
}

/** Sentences for the project pipeline, keyed by label rather than raw status. */
const PROJECT_DESCRIPTIONS: Record<string, string> = {
  "New Idea": "Your idea has been logged and is waiting to be picked up.",
  "Requirements Gathering": "We're working out what this needs to do.",
  "Technical Review In Progress": "Our engineers are assessing how to build it.",
  "Business Case In Progress": "We're costing the work and confirming the value.",
  "Project Approved": "Approved and scheduled. Work will begin shortly.",
  "Project In Progress": "The team is actively building this.",
  "Project Completed": "This has been delivered.",
  Hold: "Paused pending a decision. Nothing is lost.",
};

export function projectDescription(label: string): string {
  return PROJECT_DESCRIPTIONS[label] ?? "";
}

/* ------------------------------------------------------------ pipeline bar */

/**
 * Support: `steps.index(label)`, resolved server-side so the client never
 * needs the maps at all. On Hold has no step — it is rendered as a warning
 * treatment on the current step, never as a fifth box. Inventing a box would
 * imply On Hold comes after Work Has Started, which is false.
 *
 * Unknown label falls back to step 0.
 */
export function supportStepIndex(label: string, cfg: StatusConfig): number {
  const i = cfg.pipelineSteps.indexOf(label);
  return i < 0 ? 0 : i;
}

/**
 * Project: read the explicit label-to-index table, not the step array, so
 * `Hold` can pin to `Project Approved` (index 4) without a box of its own.
 */
export function projectStepIndex(label: string, cfg: StatusConfig): number {
  const i = cfg.projectLabelSteps[label];
  return typeof i === "number" ? i : 0;
}

export function stepIndex(label: string, isProject: boolean, cfg: StatusConfig): number {
  return isProject ? projectStepIndex(label, cfg) : supportStepIndex(label, cfg);
}

/**
 * Where to draw the marker for a ticket that is On Hold.
 *
 * On Hold is not a step, so `stepIndex` would fall back to 0 — and drawing a
 * held ticket back at "Submitted" tells the requester something false: that
 * the work they watched start has been undone. What actually happened is that
 * progress paused wherever it had reached.
 *
 * So walk the raw history backwards to the last status that WASN'T a hold and
 * use its position. If a ticket was born on hold there is nothing to find, and
 * step 0 is then the honest answer.
 */
export function holdStepIndex(
  rawHistory: string[],
  isProject: boolean,
  cfg: StatusConfig,
): number {
  for (let i = rawHistory.length - 1; i >= 0; i--) {
    const { label } = translate(rawHistory[i], isProject, cfg);
    if (!isHoldLabel(label)) return stepIndex(label, isProject, cfg);
  }
  return 0;
}

export function stepsFor(isProject: boolean, cfg: StatusConfig): string[] {
  return isProject ? cfg.projectPipelineSteps : cfg.pipelineSteps;
}

/** True when the label is a state, not a stage — the bar gets a warning tint. */
export function isHoldLabel(label: string): boolean {
  return label === ON_HOLD || label === PROJECT_HOLD;
}

/** Terminal is decided by the label, not by a status list. Adding a tracker
 *  status must not silently break the overdue flag. */
export function isTerminalLabel(label: string): boolean {
  return label === TERMINAL_SUPPORT_LABEL || label === TERMINAL_PROJECT_LABEL;
}

/** overdue = not terminal AND due date is in the past. Computed, never stored. */
export function isOverdue(label: string, dueIso: string | null, todayIso: string): boolean {
  if (!dueIso) return false;
  if (isTerminalLabel(label)) return false;
  return dueIso.slice(0, 10) < todayIso.slice(0, 10);
}

/* ------------------------------------------- settings-backed conveniences */

export function loadStatusConfig(): StatusConfig {
  return {
    statusLabels: getSetting("STATUS_LABELS"),
    projectStatusLabels: getSetting("PROJECT_STATUS_LABELS"),
    pipelineSteps: getSetting("PIPELINE_STEPS"),
    projectPipelineSteps: getSetting("PROJECT_PIPELINE_STEPS"),
    projectLabelSteps: getSetting("PROJECT_LABEL_STEPS"),
  };
}

/** Distinct labels a board can produce, in pipeline order, for filter UIs. */
export function distinctLabels(isProject: boolean, cfg: StatusConfig): string[] {
  const produced = new Set(
    isProject
      ? Object.values(cfg.projectStatusLabels)
      : Object.values(cfg.statusLabels).map(([l]) => l),
  );
  const ordered = stepsFor(isProject, cfg).filter((s) => produced.has(s));
  const extras = [...produced].filter((l) => !ordered.includes(l));
  return [...ordered, ...extras];
}
