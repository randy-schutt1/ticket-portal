/**
 * DEMO PERSONAS — deliberately not authentication.
 *
 * Building real auth for a public demo is work that demonstrates nothing and
 * creates a security surface you now own. A persona picker is honest, it is
 * instant for anyone evaluating the app, and it still exercises every
 * role-branching code path — which is the only thing real auth would have
 * bought here. The sign-in page says so plainly.
 *
 * The four personas differ in ways the app actually branches on. The fourth
 * exists so the reporter/submitter fallback path is reachable by clicking
 * rather than only visible in fixtures.
 */

export type Role = "user" | "team" | "admin";

export type Persona = {
  /** Directory id — resolved through the directory seam, not hardcoded here. */
  id: string;
  role: Role;
  title: string;
  blurb: string;
  shows: string;
};

export const PERSONAS: Persona[] = [
  {
    id: "u-1076",
    role: "user",
    title: "Requester",
    blurb: "A business user with a tracker licence. Files requests and watches them.",
    shows: "Submit a request, My Requests, request detail with the pipeline bar",
  },
  {
    id: "u-1097",
    role: "user",
    title: "Requester without a tracker licence",
    blurb:
      "Same as above, except they have no account on the underlying tracker. Their tickets are filed under a service account and traced back through the local store.",
    shows: "The reporter/submitter split — the detail page names both",
  },
  {
    id: "u-1055",
    role: "team",
    title: "Team member",
    blurb: "IT delivery. Works the queue, claims tickets, reads the analytics.",
    shows: "All Requests with claiming and bulk claim, the analytics suite",
  },
  {
    id: "u-1041",
    role: "admin",
    title: "Administrator",
    blurb: "Everything a team member can do, plus the configuration page.",
    shows: "Admin — edit the status labels and see the change take effect live",
  },
];

export function personaFor(id: string): Persona | undefined {
  return PERSONAS.find((p) => p.id === id);
}

export const canSeeQueue = (role: Role) => role === "team" || role === "admin";
export const canAdmin = (role: Role) => role === "admin";
