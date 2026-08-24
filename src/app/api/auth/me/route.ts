import { apiUser } from "@/lib/session";

export async function GET() {
  const g = await apiUser();
  if ("error" in g) return g.error;
  const { id, display_name, email, is_admin, has_tracker_account, team, role } = g.user;
  return Response.json({ id, display_name, email, is_admin, has_tracker_account, team, role });
}
