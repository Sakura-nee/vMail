import { Hono, type Context } from "hono";
import { setCookie, deleteCookie, getCookie } from "hono/cookie";
import type { Env, Vars } from "../env";
import {
  createSession,
  createUser,
  deleteSession,
  findUserById,
  findUserByUsername,
} from "../db";
import {
  SESSION_COOKIE,
  hashPassword,
  randomHex,
  requireAuth,
  sessionExpiry,
  verifyPassword,
} from "../auth";
import type { UserDTO } from "../../shared/types";

const app = new Hono<{ Bindings: Env; Variables: Vars }>();

function publicUser(u: { id: number; username: string; email: string | null; created_at: string }): UserDTO {
  return { id: u.id, username: u.username, email: u.email, created_at: u.created_at };
}

function setSessionCookie(c: Context, token: string) {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

app.post("/register", async (c) => {
  if (c.env.ALLOW_REGISTRATION !== "true") {
    return c.json({ error: "registration is closed" }, 403);
  }
  const body = await c.req.json().catch(() => null);
  const username = (body?.username ?? "").trim();
  const password = body?.password ?? "";
  const email = body?.email ? String(body.email).trim() : null;
  if (username.length < 3 || password.length < 8) {
    return c.json({ error: "username min 3 chars, password min 8 chars" }, 400);
  }
  if (await findUserByUsername(c.env.DB, username)) {
    return c.json({ error: "username taken" }, 409);
  }
  const salt = randomHex(16);
  const hash = await hashPassword(password, salt);
  const id = await createUser(c.env.DB, username, email, hash, salt);
  const token = randomHex(32);
  await createSession(c.env.DB, token, id, sessionExpiry());
  setSessionCookie(c, token);
  return c.json({ user: publicUser({ id, username, email, created_at: "" }) });
});

app.post("/login", async (c) => {
  const body = await c.req.json().catch(() => null);
  const username = (body?.username ?? "").trim();
  const password = body?.password ?? "";
  const user = await findUserByUsername(c.env.DB, username);
  if (!user || !(await verifyPassword(password, user.salt, user.password_hash))) {
    return c.json({ error: "invalid credentials" }, 401);
  }
  const token = randomHex(32);
  await createSession(c.env.DB, token, user.id, sessionExpiry());
  setSessionCookie(c, token);
  return c.json({ user: publicUser(user) });
});

app.post("/logout", async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) await deleteSession(c.env.DB, token);
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
  return c.json({ ok: true });
});

app.get("/me", requireAuth, async (c) => {
  const user = await findUserById(c.env.DB, c.get("userId"));
  if (!user) return c.json({ error: "unauthorized" }, 401);
  return c.json({ user: publicUser(user) });
});

app.post("/change-password", requireAuth, async (c) => {
  const user = await findUserById(c.env.DB, c.get("userId"));
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const body = await c.req.json().catch(() => null);
  const current = body?.current ?? "";
  const next = body?.next ?? "";
  if (next.length < 8) return c.json({ error: "new password min 8 chars" }, 400);
  if (!(await verifyPassword(current, user.salt, user.password_hash))) {
    return c.json({ error: "current password is incorrect" }, 401);
  }
  const salt = randomHex(16);
  const hash = await hashPassword(next, salt);
  await c.env.DB.prepare("UPDATE users SET password_hash = ?, salt = ? WHERE id = ?")
    .bind(hash, salt, user.id)
    .run();
  return c.json({ ok: true });
});

export default app;
