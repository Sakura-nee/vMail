import type { AttachmentDTO, EmailListItem, EmailListResponse, Folder } from "../shared/types";

const LIST_COLS =
  "id, from_address, from_name, to_address, subject, snippet, received_at, size, is_read, is_starred, folder, has_attachments";

export interface ListOpts {
  folder: Folder;
  unread: boolean;
  starred: boolean;
  q: string | null;
  addressId: number | null;
  address: string | null; // filter by recipient address (to_address)
  cursor: number | null; // id to page before (descending)
  limit: number;
}

export async function listEmails(
  db: D1Database,
  userId: number,
  opts: ListOpts,
): Promise<EmailListResponse> {
  const where: string[] = ["user_id = ?", "folder = ?"];
  const binds: unknown[] = [userId, opts.folder];

  if (opts.unread) where.push("is_read = 0");
  if (opts.starred) where.push("is_starred = 1");
  if (opts.addressId !== null) {
    where.push("address_id = ?");
    binds.push(opts.addressId);
  }
  if (opts.address !== null) {
    where.push("to_address = ?");
    binds.push(opts.address);
  }
  if (opts.q) {
    where.push("(subject LIKE ? OR from_address LIKE ? OR snippet LIKE ?)");
    const like = `%${opts.q}%`;
    binds.push(like, like, like);
  }
  if (opts.cursor !== null) {
    where.push("id < ?");
    binds.push(opts.cursor);
  }

  const sql = `SELECT ${LIST_COLS} FROM emails WHERE ${where.join(" AND ")} ORDER BY id DESC LIMIT ?`;
  binds.push(opts.limit + 1);

  const res = await db
    .prepare(sql)
    .bind(...binds)
    .all<EmailListItem>();
  const rows = res.results ?? [];
  let cursor: number | null = null;
  if (rows.length > opts.limit) {
    rows.pop();
    cursor = rows[rows.length - 1]?.id ?? null;
  }
  return { emails: rows, cursor };
}

interface EmailRow extends EmailListItem {
  message_id: string | null;
  text_body: string | null;
  html_key: string | null;
}

export async function getEmail(
  db: D1Database,
  userId: number,
  id: number,
): Promise<{ row: EmailRow; attachments: AttachmentDTO[] } | null> {
  const row = await db
    .prepare(
      `SELECT ${LIST_COLS}, message_id, text_body, html_key FROM emails WHERE id = ? AND user_id = ?`,
    )
    .bind(id, userId)
    .first<EmailRow>();
  if (!row) return null;
  const att = await db
    .prepare("SELECT id, filename, mime_type, size FROM attachments WHERE email_id = ?")
    .bind(id)
    .all<AttachmentDTO>();
  return { row, attachments: att.results ?? [] };
}

export async function getEmailKeys(
  db: D1Database,
  userId: number,
  id: number,
): Promise<{ raw_key: string | null } | null> {
  return db
    .prepare("SELECT raw_key FROM emails WHERE id = ? AND user_id = ?")
    .bind(id, userId)
    .first<{ raw_key: string | null }>();
}

export async function getAttachment(
  db: D1Database,
  userId: number,
  emailId: number,
  attId: number,
): Promise<{ r2_key: string; filename: string; mime_type: string } | null> {
  return db
    .prepare(
      `SELECT a.r2_key, a.filename, a.mime_type FROM attachments a
       JOIN emails e ON e.id = a.email_id
       WHERE a.id = ? AND a.email_id = ? AND e.user_id = ?`,
    )
    .bind(attId, emailId, userId)
    .first<{ r2_key: string; filename: string; mime_type: string }>();
}

export interface PatchEmail {
  is_read?: boolean;
  is_starred?: boolean;
  folder?: Folder;
}

export async function patchEmail(
  db: D1Database,
  userId: number,
  id: number,
  patch: PatchEmail,
): Promise<boolean> {
  const sets: string[] = [];
  const binds: unknown[] = [];
  if (patch.is_read !== undefined) {
    sets.push("is_read = ?");
    binds.push(patch.is_read ? 1 : 0);
  }
  if (patch.is_starred !== undefined) {
    sets.push("is_starred = ?");
    binds.push(patch.is_starred ? 1 : 0);
  }
  if (patch.folder !== undefined) {
    sets.push("folder = ?");
    binds.push(patch.folder);
  }
  if (sets.length === 0) return true;
  binds.push(id, userId);
  const res = await db
    .prepare(`UPDATE emails SET ${sets.join(", ")} WHERE id = ? AND user_id = ?`)
    .bind(...binds)
    .run();
  return (res.meta.changes ?? 0) > 0;
}

// Returns R2 keys to clean up when an email is hard-deleted.
export async function deleteEmailHard(
  db: D1Database,
  userId: number,
  id: number,
): Promise<string[]> {
  const keys: string[] = [];
  const email = await db
    .prepare("SELECT raw_key, html_key FROM emails WHERE id = ? AND user_id = ?")
    .bind(id, userId)
    .first<{ raw_key: string | null; html_key: string | null }>();
  if (!email) return keys;
  if (email.raw_key) keys.push(email.raw_key);
  if (email.html_key) keys.push(email.html_key);
  const att = await db
    .prepare("SELECT r2_key FROM attachments WHERE email_id = ?")
    .bind(id)
    .all<{ r2_key: string }>();
  for (const a of att.results ?? []) keys.push(a.r2_key);
  await db.prepare("DELETE FROM emails WHERE id = ? AND user_id = ?").bind(id, userId).run();
  return keys;
}
