import { getSetting } from "@/domain/settings";

/**
 * The client fetches these rather than hardcoding them, so an admin rename
 * propagates without a redeploy. That is the payoff for the settings table.
 */
export async function GET() {
  return Response.json({
    request_types: getSetting<string[]>("REQUEST_TYPES"),
    applications: getSetting<string[]>("APPLICATIONS"),
    components: getSetting<string[]>("COMPONENTS"),
    teams: getSetting<string[]>("TEAMS"),
    programs: getSetting<string[]>("PROGRAMS"),
    business_case_types: getSetting<string[]>("BUSINESS_CASE_TYPES"),
  });
}
