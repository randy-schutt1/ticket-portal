import { apiAdmin } from "@/lib/session";
import { all } from "@/adapters/directory";

export async function GET() {
  const g = await apiAdmin();
  if ("error" in g) return g.error;
  return Response.json({ users: all() });
}
