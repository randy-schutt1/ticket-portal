import { apiUser } from "@/lib/session";
import { lookup } from "@/adapters/directory";

export async function GET(request: Request) {
  const g = await apiUser();
  if ("error" in g) return g.error;
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const p = lookup(id);
  if (!p) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(p);
}
