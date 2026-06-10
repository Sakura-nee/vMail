import { Hono } from "hono";
import type { Env, Vars } from "../env";
import { addressOwner, claimAddress, deleteAddress, listAddresses } from "../db";

const app = new Hono<{ Bindings: Env; Variables: Vars }>();

app.get("/", async (c) => {
  return c.json({ addresses: await listAddresses(c.env.DB, c.get("userId")) });
});

app.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const address = String(body?.address ?? "").trim().toLowerCase();
  const label = body?.label ? String(body.label).trim() : null;

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) {
    return c.json({ error: "invalid email address" }, 400);
  }
  const domain = c.env.MAIL_DOMAIN.toLowerCase();
  if (!address.endsWith("@" + domain)) {
    return c.json({ error: `address must be under @${domain}` }, 400);
  }
  if (await addressOwner(c.env.DB, address)) {
    return c.json({ error: "address already claimed" }, 409);
  }
  const id = await claimAddress(c.env.DB, c.get("userId"), address, label);
  return c.json({ address: { id, address, label, created_at: "" } });
});

app.delete("/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "bad id" }, 400);
  await deleteAddress(c.env.DB, c.get("userId"), id);
  return c.json({ ok: true });
});

export default app;
