import { apiTeam } from "@/lib/session";
import { getAnalytics } from "@/lib/analytics-cache";
import { getSetting } from "@/domain/settings";

export async function GET(request: Request) {
  const g = await apiTeam();
  if ("error" in g) return g.error;
  const sp = new URL(request.url).searchParams;
  const fallback = getSetting<{ default_range_days: number }>("ANALYTICS").default_range_days;
  const days = Number(sp.get("days")) || fallback;
  return Response.json(getAnalytics(days, sp.get("refresh") === "true"));
}
