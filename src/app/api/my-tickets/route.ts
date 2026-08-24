import { apiUser } from "@/lib/session";
import { getTickets } from "@/adapters/tracker";

export async function GET(request: Request) {
  const g = await apiUser();
  if ("error" in g) return g.error;
  const includeCompleted =
    new URL(request.url).searchParams.get("include_completed") !== "false";
  return Response.json({
    tickets: getTickets({ submitterId: g.user.id, includeCompleted }),
  });
}
