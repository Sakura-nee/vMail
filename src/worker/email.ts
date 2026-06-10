import PostalMime from "postal-mime";
import type { Env } from "./env";
import { addressOwner } from "./db";

export interface IngestResult {
  stored: boolean;
  reason?: string;
  emailId?: number;
  recipient?: string;
}

function snippetFrom(text: string | undefined, html: string | undefined): string {
  let base = text ?? "";
  if (!base && html) base = html.replace(/<[^>]+>/g, " ");
  return base.replace(/\s+/g, " ").trim().slice(0, 200);
}

function normalizeAddr(a: string | undefined | null): string {
  return (a ?? "").trim().toLowerCase();
}

// Parse a raw MIME message and persist it for whichever user owns the recipient.
export async function ingestEmail(
  env: Env,
  rawBytes: ArrayBuffer,
  envelopeTo?: string,
): Promise<IngestResult> {
  const parsed = await PostalMime.parse(rawBytes);

  // Recipient resolution: trust the routing envelope first, then the To header.
  const candidates: string[] = [];
  if (envelopeTo) candidates.push(normalizeAddr(envelopeTo));
  for (const t of parsed.to ?? []) candidates.push(normalizeAddr(t.address));

  let owner: { id: number; user_id: number } | null = null;
  let recipient = "";
  for (const addr of candidates) {
    if (!addr) continue;
    const o = await addressOwner(env.DB, addr);
    if (o) {
      owner = o;
      recipient = addr;
      break;
    }
  }

  if (!owner) {
    return { stored: false, reason: "no_matching_address", recipient: candidates[0] };
  }

  const userId = owner.user_id;
  const fromAddress = normalizeAddr(parsed.from?.address);
  const fromName = parsed.from?.name || null;
  const subject = parsed.subject ?? "";
  const snippet = snippetFrom(parsed.text, parsed.html);
  const text = parsed.text ?? null;
  const attachments = parsed.attachments ?? [];
  const hasAtt = attachments.length > 0 ? 1 : 0;

  // Insert the row first so we have an id for R2 keys.
  const ins = await env.DB.prepare(
    `INSERT INTO emails
       (user_id, address_id, message_id, from_address, from_name, to_address, subject, snippet, text_body, size, has_attachments)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      userId,
      owner.id,
      parsed.messageId ?? null,
      fromAddress,
      fromName,
      recipient,
      subject,
      snippet,
      text,
      rawBytes.byteLength,
      hasAtt,
    )
    .run();
  const emailId = ins.meta.last_row_id as number;

  // Store blobs in R2.
  const rawKey = `raw/${userId}/${emailId}.eml`;
  await env.BLOBS.put(rawKey, rawBytes);

  let htmlKey: string | null = null;
  if (parsed.html) {
    htmlKey = `html/${userId}/${emailId}.html`;
    await env.BLOBS.put(htmlKey, parsed.html, {
      httpMetadata: { contentType: "text/html; charset=utf-8" },
    });
  }

  await env.DB.prepare("UPDATE emails SET raw_key = ?, html_key = ? WHERE id = ?")
    .bind(rawKey, htmlKey, emailId)
    .run();

  for (const att of attachments) {
    const filename = att.filename || "attachment";
    const safe = filename.replace(/[^\w.\-]+/g, "_").slice(0, 120);
    const content =
      att.content instanceof ArrayBuffer ? att.content : new TextEncoder().encode(String(att.content));
    const size = content.byteLength;
    const attRow = await env.DB.prepare(
      "INSERT INTO attachments (email_id, filename, mime_type, size, content_id, r2_key) VALUES (?, ?, ?, ?, ?, ?)",
    )
      .bind(emailId, filename, att.mimeType || "application/octet-stream", size, att.contentId ?? null, "")
      .run();
    const attId = attRow.meta.last_row_id as number;
    const key = `att/${userId}/${emailId}/${attId}-${safe}`;
    await env.BLOBS.put(key, content, {
      httpMetadata: { contentType: att.mimeType || "application/octet-stream" },
    });
    await env.DB.prepare("UPDATE attachments SET r2_key = ? WHERE id = ?").bind(key, attId).run();
  }

  // Notify the user's live SSE connections. Never let a notify failure affect
  // the stored-mail result.
  try {
    const stub = env.USER_CHANNEL.get(env.USER_CHANNEL.idFromName(String(userId)));
    await stub.fetch("https://do/notify");
  } catch {
    /* ignore */
  }

  return { stored: true, emailId, recipient };
}

// Read a ReadableStream (message.raw) fully into an ArrayBuffer.
export async function streamToArrayBuffer(stream: ReadableStream, sizeHint = 0): Promise<ArrayBuffer> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  const out = new Uint8Array(sizeHint > total ? sizeHint : total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out.buffer.slice(0, total);
}
