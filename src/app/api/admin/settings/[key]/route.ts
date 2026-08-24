import { apiAdmin } from "@/lib/session";
import { getSetting, putSetting, isKnownSettingKey } from "@/domain/settings";
import { invalidateAnalytics } from "@/lib/analytics-cache";

export async function GET(_r: Request, ctx: { params: Promise<{ key: string }> }) {
  const g = await apiAdmin();
  if ("error" in g) return g.error;
  const { key } = await ctx.params;
  if (!isKnownSettingKey(key)) return Response.json({ error: "Unknown setting" }, { status: 404 });
  return Response.json({ key, value: getSetting(key) });
}

/** Writes the settings row and invalidates the cache in the same call, so the
 *  admin who made the edit sees it immediately rather than waiting out the TTL. */
export async function PUT(request: Request, ctx: { params: Promise<{ key: string }> }) {
  const g = await apiAdmin();
  if ("error" in g) return g.error;
  const { key } = await ctx.params;
  if (!isKnownSettingKey(key)) return Response.json({ error: "Unknown setting" }, { status: 404 });
  const body = await request.json().catch(() => null);
  if (!body || !("value" in body)) {
    return Response.json({ error: "Send a JSON body with a `value` field." }, { status: 400 });
  }
  putSetting(key, body.value, g.user.display_name);
  // SLA budgets, age thresholds and the cluster settings are analytics inputs,
  // so a settings write has to drop the analytics cache as well as its own.
  invalidateAnalytics();
  return Response.json({ key, value: getSetting(key) });
}
