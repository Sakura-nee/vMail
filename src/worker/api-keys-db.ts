import type { ApiKeyDTO } from "../shared/types";

export async function listApiKeys(db: D1Database, userId: number): Promise<ApiKeyDTO[]> {
  const res = await db
    .prepare(
      "SELECT id, name, prefix, last_used_at, created_at FROM api_keys WHERE user_id = ? ORDER BY id DESC",
    )
    .bind(userId)
    .all<ApiKeyDTO>();
  return res.results ?? [];
}

export async function createApiKey(
  db: D1Database,
  userId: number,
  name: string,
  keyHash: string,
  prefix: string,
): Promise<ApiKeyDTO> {
  const res = await db
    .prepare("INSERT INTO api_keys (user_id, name, key_hash, prefix) VALUES (?, ?, ?, ?)")
    .bind(userId, name, keyHash, prefix)
    .run();
  const id = res.meta.last_row_id as number;
  return db
    .prepare("SELECT id, name, prefix, last_used_at, created_at FROM api_keys WHERE id = ?")
    .bind(id)
    .first<ApiKeyDTO>() as Promise<ApiKeyDTO>;
}

export async function deleteApiKey(db: D1Database, userId: number, id: number): Promise<boolean> {
  const res = await db
    .prepare("DELETE FROM api_keys WHERE id = ? AND user_id = ?")
    .bind(id, userId)
    .run();
  return (res.meta.changes ?? 0) > 0;
}

export async function findUserByApiKeyHash(
  db: D1Database,
  keyHash: string,
): Promise<{ id: number; user_id: number } | null> {
  return db
    .prepare("SELECT id, user_id FROM api_keys WHERE key_hash = ?")
    .bind(keyHash)
    .first<{ id: number; user_id: number }>();
}

export async function touchApiKey(db: D1Database, id: number): Promise<void> {
  await db
    .prepare("UPDATE api_keys SET last_used_at = datetime('now') WHERE id = ?")
    .bind(id)
    .run();
}
