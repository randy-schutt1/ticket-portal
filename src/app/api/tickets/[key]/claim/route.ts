import { apiTeam } from "@/lib/session";
import { claim, getDetail } from "@/adapters/tracker";

/** Claiming rewrites the submitter and appends to the claim log. It is an
 *  audited action, not a UI toggle. */
export async function POST(_r: Request, ctx: { params: Promise<{ key: string }> }) {
  const g = await apiTeam();
  if ("error" in g) return g.error;
  const { key } = await ctx.params;
  if (!claim(key, { id: g.user.id, display_name: g.user.display_name })) {
    return Response.json({ error: "No such request" }, { status: 404 });
  }
  return Response.json({ ticket: getDetail(key) });
}
