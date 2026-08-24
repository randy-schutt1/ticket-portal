import { apiUser } from "@/lib/session";
import { addComment } from "@/adapters/tracker";

export async function POST(request: Request, ctx: { params: Promise<{ key: string }> }) {
  const g = await apiUser();
  if ("error" in g) return g.error;
  const { key } = await ctx.params;
  const body = String((await request.json().catch(() => ({}))).body ?? "").trim();
  if (!body) return Response.json({ error: "Write something first." }, { status: 400 });
  const c = addComment(key, g.user.display_name, body);
  if (!c) return Response.json({ error: "No such request" }, { status: 404 });
  return Response.json({ comment: c }, { status: 201 });
}
