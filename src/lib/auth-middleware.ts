import { createMiddleware } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";

export const SESSION_COOKIE = "al_session";
export const SESSION_TTL_DAYS = 30;

export type SessionUser = { id: string; email: string; full_name: string | null };

// Resolves the session cookie against the local DB. The db module is loaded
// dynamically inside the server callback so it never reaches the client bundle.
export const requireAuth = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const token = getCookie(SESSION_COOKIE);
  if (!token) throw new Error("Unauthorized: please sign in");
  const { db, now } = await import("@/server/db");
  const row = db()
    .prepare(
      "SELECT s.user_id, s.expires_at, u.email, u.full_name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?",
    )
    .get(token) as { user_id: string; expires_at: string; email: string; full_name: string | null } | undefined;
  if (!row || row.expires_at < now()) throw new Error("Unauthorized: session expired");
  return next({
    context: {
      userId: row.user_id,
      user: { id: row.user_id, email: row.email, full_name: row.full_name } satisfies SessionUser,
    },
  });
});
