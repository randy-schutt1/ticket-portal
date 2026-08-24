import type { Priority } from "@/domain/types";

const CLASS: Record<string, string> = {
  Submitted: "badge-submitted",
  "Being Reviewed": "badge-reviewing",
  "Work Has Started": "badge-started",
  Completed: "badge-complete",
  "On Hold": "badge-hold",
  "New Idea": "badge-submitted",
  "Requirements Gathering": "badge-submitted",
  "Technical Review In Progress": "badge-reviewing",
  "Business Case In Progress": "badge-reviewing",
  "Project Approved": "badge-started",
  "Project In Progress": "badge-started",
  "Project Completed": "badge-complete",
  Hold: "badge-hold",
};

/** The plain-language label, never the raw tracker status. */
export function StatusBadge({ label }: { label: string }) {
  return <span className={`badge ${CLASS[label] ?? "badge-submitted"}`}>{label}</span>;
}

/** Priority carries a severity mark AND the word — never colour alone. */
export function PriorityTag({ priority }: { priority: Priority }) {
  return (
    <span className={`prio prio-${priority}`}>
      <i aria-hidden />
      {priority}
    </span>
  );
}

export function OverdueTag() {
  return <span className="pill-overdue">Overdue</span>;
}
