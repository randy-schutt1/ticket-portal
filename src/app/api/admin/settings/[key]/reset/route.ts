import { apiAdmin } from "@/lib/session";
import { getSetting, restoreSetting } from "@/domain/settings";
import { invalidateAnalytics } from "@/lib/analytics-cache";

/** An admin who breaks the status map should be one click from a working
 *  portal, not one database edit. */
export async function POST(_r: Request, ctx: { params: Promise<{ key: string }> }) {
  const g = await apiAdmin();
  if ("error" in g) return g.error;
  const { key } = await ctx.params;
  if (!restoreSetting(key, g.user.display_name)) {
    return Response.json({ error: "Unknown setting" }, { status: 404 });
  }
  invalidateAnalytics();
  return Response.json({ key, value: getSetting(key) });
}
