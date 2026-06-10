import { Hono } from "hono";
import type { Env, Vars } from "../env";
import type { EmailDetail, Folder } from "../../shared/types";
import {
  deleteEmailHard,
  getAttachment,
  getEmail,
  getEmailKeys,
  listEmails,
  patchEmail,
} from "../emails-db";

function parseFolder(v: string | undefined): Folder {
  return v === "trash" ? "trash" : "inbox";
}

// Factory so the same handlers can be mounted twice with different auth in
// front: at /api/emails (session cookie) and /api/v1/emails (API key). All
// handlers read the owner from c.var.userId, so they are auth-agnostic.
export function createEmailRoutes() {
  const app = new Hono<{ Bindings: Env; Variables: Vars }>();

  app.get("/", async (c) => {
  const userId = c.get("userId");
  const q = c.req.query();
  const cursor = q.cursor ? Number(q.cursor) : null;
  const addressId = q.addressId ? Number(q.addressId) : null;
  const result = await listEmails(c.env.DB, userId, {
    folder: parseFolder(q.folder),
    unread: q.unread === "1",
    starred: q.starred === "1",
    q: q.q?.trim() || null,
    addressId: addressId && Number.isInteger(addressId) ? addressId : null,
    address: q.address?.trim().toLowerCase() || null,
    cursor: cursor && Number.isInteger(cursor) ? cursor : null,
    limit: 50,
  });
  return c.json(result);
});

app.get("/:id", async (c) => {
  const userId = c.get("userId");
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "bad id" }, 400);
  const found = await getEmail(c.env.DB, userId, id);
  if (!found) return c.json({ error: "not found" }, 404);

  let html: string | null = null;
  if (found.row.html_key) {
    const obj = await c.env.BLOBS.get(found.row.html_key);
    html = obj ? await obj.text() : null;
  }

  // Mark read on open.
  if (!found.row.is_read) await patchEmail(c.env.DB, userId, id, { is_read: true });

  const detail: EmailDetail = {
    id: found.row.id,
    from_address: found.row.from_address,
    from_name: found.row.from_name,
    to_address: found.row.to_address,
    subject: found.row.subject,
    snippet: found.row.snippet,
    received_at: found.row.received_at,
    size: found.row.size,
    is_read: 1,
    is_starred: found.row.is_starred,
    folder: found.row.folder,
    has_attachments: found.row.has_attachments,
    message_id: found.row.message_id,
    html,
    text: found.row.text_body,
    attachments: found.attachments,
  };
  return c.json({ email: detail });
});

app.patch("/:id", async (c) => {
  const userId = c.get("userId");
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "bad id" }, 400);
  const body = await c.req.json().catch(() => ({}));
  const folder = body.folder === "inbox" || body.folder === "trash" ? body.folder : undefined;
  const ok = await patchEmail(c.env.DB, userId, id, {
    is_read: typeof body.is_read === "boolean" ? body.is_read : undefined,
    is_starred: typeof body.is_starred === "boolean" ? body.is_starred : undefined,
    folder,
  });
  if (!ok) return c.json({ error: "not found" }, 404);
  return c.json({ ok: true });
});

app.delete("/:id", async (c) => {
  const userId = c.get("userId");
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "bad id" }, 400);
  // Purge if already in trash, otherwise move to trash.
  const keys = await getEmailKeys(c.env.DB, userId, id);
  if (!keys) return c.json({ error: "not found" }, 404);
  const purge = c.req.query("purge") === "1";
  if (purge) {
    const r2keys = await deleteEmailHard(c.env.DB, userId, id);
    await Promise.all(r2keys.map((k) => c.env.BLOBS.delete(k)));
    return c.json({ ok: true, purged: true });
  }
  await patchEmail(c.env.DB, userId, id, { folder: "trash" });
  return c.json({ ok: true, purged: false });
});

app.get("/:id/raw", async (c) => {
  const userId = c.get("userId");
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "bad id" }, 400);
  const keys = await getEmailKeys(c.env.DB, userId, id);
  if (!keys?.raw_key) return c.json({ error: "not found" }, 404);
  const obj = await c.env.BLOBS.get(keys.raw_key);
  if (!obj) return c.json({ error: "not found" }, 404);
  return new Response(obj.body, {
    headers: {
      "Content-Type": "message/rfc822",
      "Content-Disposition": `attachment; filename="email-${id}.eml"`,
    },
  });
});

app.get("/:id/attachments/:aid", async (c) => {
  const userId = c.get("userId");
  const id = Number(c.req.param("id"));
  const aid = Number(c.req.param("aid"));
  if (!Number.isInteger(id) || !Number.isInteger(aid)) return c.json({ error: "bad id" }, 400);
  const att = await getAttachment(c.env.DB, userId, id, aid);
  if (!att) return c.json({ error: "not found" }, 404);
  const obj = await c.env.BLOBS.get(att.r2_key);
  if (!obj) return c.json({ error: "not found" }, 404);
  const safe = att.filename.replace(/[^\w.\-]+/g, "_");
  return new Response(obj.body, {
    headers: {
      "Content-Type": att.mime_type,
      "Content-Disposition": `attachment; filename="${safe}"`,
    },
  });
});

  return app;
}
