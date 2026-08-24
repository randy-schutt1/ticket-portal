import { signIn } from "@/lib/session";
import { PERSONAS } from "@/domain/personas";

/** Takes a persona id and mints a session. There is no password, by design. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const id = String(body.persona_id ?? "");
  if (!(await signIn(id))) {
    return Response.json(
      { error: "Unknown persona", available: PERSONAS.map((p) => p.id) },
      { status: 400 },
    );
  }
  return Response.json({ ok: true });
}
