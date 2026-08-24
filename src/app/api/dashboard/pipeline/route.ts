import { apiTeam } from "@/lib/session";
import { getTickets } from "@/adapters/tracker";

export async function GET(request: Request) {
  const g = await apiTeam();
  if ("error" in g) return g.error;
  // include_completed defaults to false: a work queue that opens showing
  // everything ever closed is not a work queue.
  const includeCompleted =
    new URL(request.url).searchParams.get("include_completed") === "true";
  return Response.json({ tickets: getTickets({ isProject: true, includeCompleted }) });
}
