import { createMiddleware } from "hono/factory";
import { getCookie } from "hono/cookie";
import type { Env, Vars } from "./env";
import { findSessionUser } from "./db";

const PBKDF2_ITERATIONS = 100_000;
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
export const SESSION_COOKIE = "vmail_session";

const enc = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomHex(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return [...arr].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    key,
    256,
  );
  return toHex(bits);
}

// Constant-time-ish comparison to avoid trivial timing leaks.
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyPassword(
  password: string,
  salt: string,
  expectedHash: string,
): Promise<boolean> {
  const actual = await hashPassword(password, salt);
  return safeEqual(actual, expectedHash);
}

export function sessionExpiry(): string {
  // ISO without milliseconds, comparable to SQLite datetime('now').
  return new Date(Date.now() + SESSION_TTL_MS).toISOString().replace("T", " ").slice(0, 19);
}

// Hono middleware: requires a valid session, sets c.var.userId.
export const requireAuth = createMiddleware<{ Bindings: Env; Variables: Vars }>(
  async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE);
    if (!token) return c.json({ error: "unauthorized" }, 401);
    const userId = await findSessionUser(c.env.DB, token);
    if (userId === null) return c.json({ error: "unauthorized" }, 401);
    c.set("userId", userId);
    await next();
  },
);
