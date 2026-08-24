import { apiAdmin } from "@/lib/session";
import { getSetting } from "@/domain/settings";
import { SETTINGS_SEED } from "@/domain/defaults";
import { readAllSettings } from "@/adapters/store";

export async function GET() {
  const g = await apiAdmin();
  if ("error" in g) return g.error;
  const meta = Object.fromEntries(readAllSettings().map((r) => [r.key, { updated_by: r.updated_by, updated_at: r.updated_at }]));
  const values = Object.fromEntries(Object.keys(SETTINGS_SEED).map((k) => [k, getSetting(k)]));
  return Response.json({ settings: values, meta });
}
