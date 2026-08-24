import { apiUser } from "@/lib/session";
import { search } from "@/adapters/directory";

/** Typeahead over the demo directory — the directory seam, visible in the UI. */
export async function GET(request: Request) {
  const g = await apiUser();
  if ("error" in g) return g.error;
  const prefix = new URL(request.url).searchParams.get("prefix") ?? "";
  return Response.json(
    search(prefix).map((p) => ({
      id: p.id,
      display_name: p.display_name,
      email: p.email,
      team: p.team,
      has_tracker_account: p.has_tracker_account,
    })),
  );
}
