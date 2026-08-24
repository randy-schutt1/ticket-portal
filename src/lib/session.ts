import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSession, destroySession, readSession, patchUser } from "@/adapters/store";
import { lookup } from "@/adapters/directory";
import { personaFor, canSeeQueue, canAdmin, type Persona } from "@/domain/personas";
import type { Person } from "@/domain/types";

/** Not employer-prefixed, and not guessable enough to matter either way — the
 *  session holds a persona choice, not an identity claim. */
export const SESSION_COOKIE = "portal_session";

export type SessionUser = Person & { role: Persona["role"]; persona: Persona };

export async function signIn(personaId: string): Promise<boolean> {
  const persona = personaFor(personaId);
  if (!persona) return false;
  const sid = `s-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  createSession(sid, personaId);
  patchUser(personaId, { last_login: new Date().toISOString() });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, sid, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 8,
  });
  return true;
}

export async function signOut() {
  const jar = await cookies();
  const sid = jar.get(SESSION_COOKIE)?.value;
  if (sid) destroySession(sid);
  jar.delete(SESSION_COOKIE);
}

/** Resolves the cookie to a directory record on every request. Returns null
 *  rather than throwing so callers decide what an anonymous visitor gets. */
export async function currentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const sid = jar.get(SESSION_COOKIE)?.value;
  if (!sid) return null;
  const personaId = readSession(sid);
  if (!personaId) return null;
  const persona = personaFor(personaId);
  const person = lookup(personaId);
  if (!persona || !person) return null;
  if (person.is_blocked) return null;
  return { ...person, role: persona.role, persona };
}

/* ------------------------------------------------------------- page guards */

export async function requireUser(): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}

export async function requireTeam(): Promise<SessionUser> {
  const u = await requireUser();
  if (!canSeeQueue(u.role)) redirect("/my-requests?denied=queue");
  return u;
}

export async function requireAdmin(): Promise<SessionUser> {
  const u = await requireUser();
  if (!canAdmin(u.role)) redirect("/my-requests?denied=admin");
  return u;
}

/* -------------------------------------------------------------- API guards */

export type ApiGuard = { user: SessionUser } | { error: Response };

export async function apiUser(): Promise<ApiGuard> {
  const u = await currentUser();
  if (!u) return { error: Response.json({ error: "Not signed in" }, { status: 401 }) };
  return { user: u };
}

export async function apiTeam(): Promise<ApiGuard> {
  const g = await apiUser();
  if ("error" in g) return g;
  if (!canSeeQueue(g.user.role))
    return { error: Response.json({ error: "Team access required" }, { status: 403 }) };
  return g;
}

/** Enforced server-side. A client-side check is a suggestion, not a control. */
export async function apiAdmin(): Promise<ApiGuard> {
  const g = await apiUser();
  if ("error" in g) return g;
  if (!canAdmin(g.user.role))
    return { error: Response.json({ error: "Administrator access required" }, { status: 403 }) };
  return g;
}
