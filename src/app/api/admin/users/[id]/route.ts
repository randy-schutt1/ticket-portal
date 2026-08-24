import { apiAdmin } from "@/lib/session";
import { patchUser, deleteUser } from "@/adapters/store";

export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await apiAdmin();
  if ("error" in g) return g.error;
  const { id } = await ctx.params;
  const body = await request.json().catch(() => ({}));
  const patch: Record<string, boolean> = {};
  if (typeof body.is_admin === "boolean") patch.is_admin = body.is_admin;
  // is_blocked is separate from deletion on purpose: disabling someone must
  // not lose the audit trail attached to their name.
  if (typeof body.is_blocked === "boolean") patch.is_blocked = body.is_blocked;
  if (id === g.user.id && patch.is_admin === false) {
    return Response.json({ error: "You can't remove your own administrator access." }, { status: 400 });
  }
  const updated = patchUser(id, patch);
  if (!updated) return Response.json({ error: "No such user" }, { status: 404 });
  return Response.json({ user: updated });
}

export async function DELETE(_r: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await apiAdmin();
  if ("error" in g) return g.error;
  const { id } = await ctx.params;
  if (id === g.user.id) {
    return Response.json({ error: "You can't delete yourself." }, { status: 400 });
  }
  if (!deleteUser(id)) return Response.json({ error: "No such user" }, { status: 404 });
  return Response.json({ ok: true });
}
