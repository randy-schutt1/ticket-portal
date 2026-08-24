import { apiUser } from "@/lib/session";
import { getDetail } from "@/adapters/tracker";
import { getSetting } from "@/domain/settings";
import { stepsFor, loadStatusConfig, isHoldLabel } from "@/domain/status";

export async function GET(_request: Request, ctx: { params: Promise<{ key: string }> }) {
  const g = await apiUser();
  if ("error" in g) return g.error;
  const { key } = await ctx.params;
  const ticket = getDetail(key);
  if (!ticket) return Response.json({ error: "No such request" }, { status: 404 });

  const cfg = loadStatusConfig();
  return Response.json({
    ticket,
    // Steps travel with the detail so the client never needs the status maps.
    steps: stepsFor(ticket.is_project, cfg),
    on_hold: isHoldLabel(ticket.status_label),
    sla_hours: getSetting<Record<string, number>>("SLA_HOURS")[ticket.priority] ?? null,
  });
}
