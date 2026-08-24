import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { patchUser } from "@/adapters/store";
import { lookup } from "@/adapters/directory";
import { personaFor, canSeeQueue, canAdmin, type Persona } from "@/domain/personas";
import type { Person } from "@/domain/types";

/**
 * Not employer-prefixed, and the value is the persona id in the clear.
 *
 * That is deliberate and safe HERE, and would not be anywhere else: the cookie
 * carries a choice from a four-item menu on a public demo, not an identity
 * claim. Nothing behind it is private and there is nothing to forge — any
 * visitor can pick any persona from the sign-in page in one click.
 *
 * The alternative, a server-side session table keyed by a random id, is what
 * this started as and it broke on deploy: serverless instances don't share
 * memory, so signing in on one instance and loading the next page on another
 * bounced the user back to the login screen. A stateless cookie removes the
 * cross-instance dependency entirely. A real deployment would sign the cookie
 * (or, per the README, take the identity from a trusted SSO header) — the
 * point is that the storage decision follows from what the value is worth.
 */
export const SESSION_COOKIE = "portal_persona";

export type SessionUser = Person & { role: Persona["role"]; persona: Persona };

export async function signIn(personaId: string): Promise<boolean> {
  const persona = personaFor(personaId);
  if (!persona) return false;
  patchUser(personaId, { last_login: new Date().toISOString() });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, personaId, {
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
  jar.delete(SESSION_COOKIE);
}

/** Resolves the cookie to a directory record on every request. Returns null
 *  rather than throwing so callers decide what an anonymous visitor gets. */
export async function currentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const personaId = jar.get(SESSION_COOKIE)?.value;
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
