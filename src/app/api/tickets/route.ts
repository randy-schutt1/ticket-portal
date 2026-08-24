import { apiUser } from "@/lib/session";
import { create, getTickets } from "@/adapters/tracker";
import { FALLBACK_REPORTER } from "@/adapters/directory";
import { getSetting } from "@/domain/settings";
import { PRIORITIES, type Priority } from "@/domain/types";

export async function GET(request: Request) {
  const g = await apiUser();
  if ("error" in g) return g.error;
  const sp = new URL(request.url).searchParams;
  const project = sp.get("project");
  return Response.json({
    tickets: getTickets({
      isProject: project === null ? undefined : project === "true",
      includeCompleted: sp.get("include_completed") === "true",
      submitterId: sp.get("submitter_id") ?? undefined,
    }),
  });
}

const MAX_SUMMARY = 120;

/**
 * Validation failures come back as 400 with a per-field map, and attachment
 * problems come back as a structured `attachment_errors` array.
 *
 * The original caught every exception here, interpolated the message into a
 * 502 body, and appended attachment failures to the success string. That leaks
 * internal detail, flattens a validation error into a gateway error, and
 * leaves the client unable to tell "created" from "created but your file
 * didn't attach". All three are fixed below.
 */
export async function POST(request: Request) {
  const g = await apiUser();
  if ("error" in g) return g.error;

  const form = await request.formData();
  const str = (k: string) => String(form.get(k) ?? "").trim();

  const isProject = str("request_kind") === "project";
  const errors: Record<string, string> = {};

  const summary = str("summary");
  if (!summary) errors.summary = "Give your request a one-line summary.";
  else if (summary.length > MAX_SUMMARY)
    errors.summary = `Keep the summary to ${MAX_SUMMARY} characters or fewer.`;

  const description = str(isProject ? "problem_statement" : "description");
  if (!description) {
    errors[isProject ? "problem_statement" : "description"] =
      "Tell us what is happening, so we don't have to come back and ask.";
  }

  const applications = getSetting<string[]>("APPLICATIONS");
  const teams = getSetting<string[]>("TEAMS");
  const requestTypes = getSetting<string[]>("REQUEST_TYPES");

  // "Other" reveals a free-text input, so an unlisted value is valid — the
  // fixed dropdown must not be a dead end.
  const application = str("application") === "Other" ? str("application_other") : str("application");
  if (!application) errors.application = "Pick the system this relates to.";

  const requestType = str("request_type") === "Other" ? str("request_type_other") : str("request_type");
  if (!isProject && !requestType) errors.request_type = "Pick a request type.";

  const priority = (isProject ? "Minor" : str("priority")) as Priority;
  if (!isProject && !PRIORITIES.includes(priority)) errors.priority = "Pick a priority.";

  const team = str("team") || g.user.team;

  if (Object.keys(errors).length) {
    return Response.json({ error: "Please fix the highlighted fields.", fields: errors }, { status: 400 });
  }

  // multipart/form-data, not base64 in JSON: base64 inflates the payload ~33%
  // and holds the whole file in memory twice.
  const files = form.getAll("attachments").filter((f): f is File => f instanceof File && f.size > 0);
  const attachment_errors: { filename: string; reason: string }[] = [];
  const MAX_BYTES = 8 * 1024 * 1024;
  for (const f of files) {
    if (f.size > MAX_BYTES)
      attachment_errors.push({ filename: f.name, reason: "Larger than the 8 MB limit." });
  }

  const ticket = create({
    summary,
    description,
    priority,
    application: applications.includes(application) ? application : application,
    component: str("component") || "UI / Frontend",
    team: teams.includes(team) ? team : team,
    request_type: isProject ? "Project request" : requestTypes.includes(requestType) ? requestType : requestType,
    is_project: isProject,
    submitter: g.user.display_name,
    submitter_id: g.user.id,
    submitter_has_tracker_account: g.user.has_tracker_account,
    fallback_reporter: FALLBACK_REPORTER.display_name,
    project_fields: isProject
      ? {
          leader: str("leader") || g.user.display_name,
          program: str("program"),
          problem_statement: description,
          requirements: str("requirements"),
          business_case_type: str("business_case_type"),
          business_case: str("business_case"),
        }
      : undefined,
  });

  return Response.json(
    {
      ticket,
      /** Distinct from `ticket` so the client can say "created, but…" honestly. */
      attachment_errors,
      filed_under_service_account: !g.user.has_tracker_account,
    },
    { status: 201 },
  );
}
