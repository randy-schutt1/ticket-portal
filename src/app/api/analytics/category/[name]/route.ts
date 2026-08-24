import { apiTeam } from "@/lib/session";
import { getAnalytics } from "@/lib/analytics-cache";
import { getAll } from "@/adapters/tracker";
import { getSetting } from "@/domain/settings";

/**
 * The drill-down. A skeptical viewer's first move on a "repeat incidents"
 * panel is to check whether the grouping is real — showing the member tickets
 * and the shared terms is more persuasive than asserting a count.
 */
export async function GET(request: Request, ctx: { params: Promise<{ name: string }> }) {
  const g = await apiTeam();
  if ("error" in g) return g.error;
  const { name } = await ctx.params;
  const groupId = decodeURIComponent(name);
  const sp = new URL(request.url).searchParams;
  const days = Number(sp.get("days")) || getSetting<{ default_range_days: number }>("ANALYTICS").default_range_days;

  const analytics = getAnalytics(days);
  const group = analytics.repeat_groups.find((x) => x.id === groupId);
  if (group) {
    const byKey = new Map(getAll().map((t) => [t.key, t]));
    return Response.json({
      kind: "repeat_group",
      group,
      tickets: group.keys.map((k) => byKey.get(k)).filter(Boolean),
    });
  }

  // Otherwise treat the name as an application category.
  const tickets = getAll().filter((t) => t.application === groupId);
  if (!tickets.length) return Response.json({ error: "No such category" }, { status: 404 });
  return Response.json({ kind: "application", application: groupId, tickets });
}
