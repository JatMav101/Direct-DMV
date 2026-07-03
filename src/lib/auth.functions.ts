import { createServerFn } from "@tanstack/react-start";
import { getCookie, setCookie, deleteCookie } from "@tanstack/react-start/server";
import { z } from "zod";
import { SESSION_COOKIE, SESSION_TTL_DAYS, type SessionUser } from "./auth-middleware";

const credentialsSchema = z.object({
  email: z.email().max(255),
  password: z.string().min(8).max(72),
});
const signUpSchema = credentialsSchema.extend({
  full_name: z.string().trim().min(1).max(100),
});

function cookieOptions(expires: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    expires,
  };
}

async function startSession(userId: string) {
  const { db, now } = await import("@/server/db");
  const { randomBytes } = await import("node:crypto");
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  db()
    .prepare("INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?,?,?,?)")
    .run(token, userId, expires.toISOString(), now());
  setCookie(SESSION_COOKIE, token, cookieOptions(expires));
}

export const signUp = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => signUpSchema.parse(input))
  .handler(async ({ data }) => {
    const { db, now, uuid, hashPassword } = await import("@/server/db");
    const email = data.email.toLowerCase();
    const existing = db().prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (existing) throw new Error("An account with this email already exists — try signing in.");
    const userId = uuid();
    const t = now();
    db()
      .prepare("INSERT INTO users (id, email, password_hash, full_name, created_at) VALUES (?,?,?,?,?)")
      .run(userId, email, hashPassword(data.password), data.full_name, t);
    db()
      .prepare("INSERT INTO user_roles (id, user_id, role, created_at) VALUES (?,?,?,?)")
      .run(uuid(), userId, "customer", t);
    await startSession(userId);
    return { ok: true as const };
  });

export const signIn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => credentialsSchema.parse(input))
  .handler(async ({ data }) => {
    const { db, verifyPassword } = await import("@/server/db");
    const user = db()
      .prepare("SELECT id, password_hash FROM users WHERE email = ?")
      .get(data.email.toLowerCase()) as { id: string; password_hash: string } | undefined;
    if (!user || !verifyPassword(data.password, user.password_hash)) {
      throw new Error("Invalid email or password.");
    }
    await startSession(user.id);
    return { ok: true as const };
  });

export const signOut = createServerFn({ method: "POST" }).handler(async () => {
  const token = getCookie(SESSION_COOKIE);
  if (token) {
    const { db } = await import("@/server/db");
    db().prepare("DELETE FROM sessions WHERE token = ?").run(token);
  }
  deleteCookie(SESSION_COOKIE, { path: "/" });
  return { ok: true as const };
});

export const getSession = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ user: SessionUser } | null> => {
    const token = getCookie(SESSION_COOKIE);
    if (!token) return null;
    const { db, now } = await import("@/server/db");
    const row = db()
      .prepare(
        "SELECT s.expires_at, u.id, u.email, u.full_name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?",
      )
      .get(token) as { expires_at: string; id: string; email: string; full_name: string | null } | undefined;
    if (!row || row.expires_at < now()) return null;
    return { user: { id: row.id, email: row.email, full_name: row.full_name } };
  },
);
