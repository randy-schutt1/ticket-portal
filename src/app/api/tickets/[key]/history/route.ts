import { apiUser } from "@/lib/session";
import { getDetail } from "@/adapters/tracker";

export async function GET(_r: Request, ctx: { params: Promise<{ key: string }> }) {
  const g = await apiUser();
  if ("error" in g) return g.error;
  const t = getDetail((await ctx.params).key);
  if (!t) return Response.json({ error: "No such request" }, { status: 404 });
  // to_label rides along, so the timeline reads in plain language.
  return Response.json({ history: t.history, claim_log: t.claim_log });
}
