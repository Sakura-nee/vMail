import { Hono } from "hono";
import type { Env, Vars } from "../env";
import { generateApiKey, sha256Hex } from "../auth";
import { createApiKey, deleteApiKey, listApiKeys } from "../api-keys-db";

const app = new Hono<{ Bindings: Env; Variables: Vars }>();

app.get("/", async (c) => {
  const keys = await listApiKeys(c.env.DB, c.get("userId"));
  return c.json({ keys });
});

app.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const name = (body?.name ?? "").trim();
  if (name.length < 1 || name.length > 64) {
    return c.json({ error: "name must be 1-64 chars" }, 400);
  }
  const { key, prefix } = generateApiKey();
  const keyHash = await sha256Hex(key);
  const apiKey = await createApiKey(c.env.DB, c.get("userId"), name, keyHash, prefix);
  // The plaintext key is returned exactly once and never stored.
  return c.json({ key, apiKey });
});

app.delete("/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "bad id" }, 400);
  const ok = await deleteApiKey(c.env.DB, c.get("userId"), id);
  if (!ok) return c.json({ error: "not found" }, 404);
  return c.json({ ok: true });
});

export default app;
