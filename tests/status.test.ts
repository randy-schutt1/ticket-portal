/**
 * The status layer is pure functions over plain data, so these are nine tests
 * with no fixtures, no HTTP and no server. The last two are the ones that
 * catch the precedence bug the original shipped: a map with three readers,
 * two of which bypassed the database and never saw an admin edit.
 */
import { describe, expect, it, beforeEach } from "vitest";
import {
  translateSupport,
  translateProject,
  supportStepIndex,
  projectStepIndex,
  isOverdue,
  loadStatusConfig,
  ON_HOLD,
  type StatusConfig,
} from "@/domain/status";
import {
  DEFAULT_STATUS_LABELS,
  DEFAULT_PROJECT_STATUS_LABELS,
  DEFAULT_PIPELINE_STEPS,
  DEFAULT_PROJECT_PIPELINE_STEPS,
  DEFAULT_PROJECT_LABEL_STEPS,
} from "@/domain/defaults";
import { getSetting, putSetting, invalidateSettings } from "@/domain/settings";
import { __resetStoreForTests } from "@/adapters/store";

const cfg: StatusConfig = {
  statusLabels: DEFAULT_STATUS_LABELS,
  projectStatusLabels: DEFAULT_PROJECT_STATUS_LABELS,
  pipelineSteps: DEFAULT_PIPELINE_STEPS,
  projectPipelineSteps: DEFAULT_PROJECT_PIPELINE_STEPS,
  projectLabelSteps: DEFAULT_PROJECT_LABEL_STEPS,
};

describe("status translation layer", () => {
  it("1. every raw support status returns a non-empty label and description", () => {
    for (const raw of Object.keys(cfg.statusLabels)) {
      const { label, description } = translateSupport(raw, cfg);
      expect(label, raw).toBeTruthy();
      expect(description, raw).toBeTruthy();
    }
  });

  it("2. an unknown raw status returns the raw string, an empty description, and does not raise", () => {
    const r = translateSupport("Validating on Mars", cfg);
    expect(r).toEqual({ label: "Validating on Mars", description: "" });
  });

  it("3. every label the support map produces is a pipeline step, except On Hold", () => {
    for (const [label] of Object.values(cfg.statusLabels)) {
      if (label === ON_HOLD) {
        expect(cfg.pipelineSteps).not.toContain(ON_HOLD);
        continue;
      }
      expect(cfg.pipelineSteps, label).toContain(label);
    }
  });

  it("4. every label the project map produces has a label-to-index entry", () => {
    for (const label of Object.values(cfg.projectStatusLabels)) {
      expect(cfg.projectLabelSteps, label).toHaveProperty(label);
    }
  });

  it("5. Backlog resolves differently under the support map and the project map", () => {
    expect(translateSupport("Backlog", cfg).label).toBe("Submitted");
    expect(translateProject("Backlog", cfg).label).toBe("Requirements Gathering");
  });

  it("6. step index for an unknown label is 0, on both boards", () => {
    expect(supportStepIndex("Nonsense", cfg)).toBe(0);
    expect(projectStepIndex("Nonsense", cfg)).toBe(0);
  });

  it("7. Hold resolves to the same step index as Project Approved", () => {
    expect(projectStepIndex("Hold", cfg)).toBe(projectStepIndex("Project Approved", cfg));
    // and it is NOT given a box of its own
    expect(cfg.projectPipelineSteps).not.toContain("Hold");
  });
});

describe("settings precedence — DB wins, defaults seed", () => {
  beforeEach(() => {
    __resetStoreForTests();
    invalidateSettings();
  });

  it("8. a settings-store override beats the code default", () => {
    expect(getSetting<Record<string, [string, string]>>("STATUS_LABELS")["In Review"][0]).toBe(
      "Being Reviewed",
    );
    putSetting(
      "STATUS_LABELS",
      { ...DEFAULT_STATUS_LABELS, "In Review": ["In Triage", "We're triaging this."] },
      "admin",
    );
    const after = getSetting<Record<string, [string, string]>>("STATUS_LABELS");
    expect(after["In Review"][0]).toBe("In Triage");
    // the whole layer reads through the accessor, so translation follows
    expect(translateSupport("In Review", loadStatusConfig()).label).toBe("In Triage");
  });

  it("9. invalidating the cache after a write makes the next read return the new value", () => {
    getSetting("PIPELINE_STEPS"); // warm the cache
    putSetting("PIPELINE_STEPS", ["A", "B", "C", "D"], "admin"); // writes + invalidates
    expect(getSetting<string[]>("PIPELINE_STEPS")).toEqual(["A", "B", "C", "D"]);
  });
});

describe("overdue is computed, not stored", () => {
  it("is false for a terminal label even when the due date has passed", () => {
    expect(isOverdue("Completed", "2026-01-01", "2026-08-24")).toBe(false);
    expect(isOverdue("Work Has Started", "2026-01-01", "2026-08-24")).toBe(true);
    expect(isOverdue("Work Has Started", null, "2026-08-24")).toBe(false);
  });
});

describe("On Hold is drawn where progress actually stopped", () => {
  it("uses the last non-hold status from history, not step 0", async () => {
    const { holdStepIndex } = await import("@/domain/status");
    // A ticket that reached In Progress and then got blocked belongs at
    // "Work Has Started", not back at "Submitted".
    expect(holdStepIndex(["Open", "In Review", "In Progress", "Blocked"], false, cfg)).toBe(2);
    // Born on hold: there is nothing earlier to find, so 0 is honest.
    expect(holdStepIndex(["Blocked"], false, cfg)).toBe(0);
    // Project board: Hold pins to Project Approved when that is where it paused.
    expect(holdStepIndex(["Funnel", "Backlog", "Releasing", "Deploying to Production"], true, cfg)).toBe(4);
  });
});
