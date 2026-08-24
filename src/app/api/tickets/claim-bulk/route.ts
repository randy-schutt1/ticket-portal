import { apiTeam } from "@/lib/session";
import { claim } from "@/adapters/tracker";

/** One request for the whole selection, not one per row. */
export async function POST(request: Request) {
  const g = await apiTeam();
  if ("error" in g) return g.error;
  const keys: string[] = (await request.json().catch(() => ({}))).keys ?? [];
  if (!Array.isArray(keys) || keys.length === 0) {
    return Response.json({ error: "Select at least one request." }, { status: 400 });
  }
  const claimed: string[] = [];
  const failed: string[] = [];
  for (const k of keys) {
    (claim(k, { id: g.user.id, display_name: g.user.display_name }) ? claimed : failed).push(k);
  }
  return Response.json({ claimed, failed });
}
