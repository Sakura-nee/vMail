import type { AddressDTO, UserDTO } from "../shared/types";

export interface UserRow extends UserDTO {
  password_hash: string;
  salt: string;
}

export async function findUserByUsername(db: D1Database, username: string): Promise<UserRow | null> {
  return db.prepare("SELECT * FROM users WHERE username = ?").bind(username).first<UserRow>();
}

export async function findUserById(db: D1Database, id: number): Promise<UserRow | null> {
  return db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first<UserRow>();
}

export async function createUser(
  db: D1Database,
  username: string,
  email: string | null,
  passwordHash: string,
  salt: string,
): Promise<number> {
  const res = await db
    .prepare("INSERT INTO users (username, email, password_hash, salt) VALUES (?, ?, ?, ?)")
    .bind(username, email, passwordHash, salt)
    .run();
  return res.meta.last_row_id as number;
}

// --- sessions ---

export async function createSession(
  db: D1Database,
  token: string,
  userId: number,
  expiresAt: string,
): Promise<void> {
  await db
    .prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(token, userId, expiresAt)
    .run();
}

export async function findSessionUser(db: D1Database, token: string): Promise<number | null> {
  const row = await db
    .prepare("SELECT user_id FROM sessions WHERE token = ? AND expires_at > datetime('now')")
    .bind(token)
    .first<{ user_id: number }>();
  return row ? row.user_id : null;
}

export async function deleteSession(db: D1Database, token: string): Promise<void> {
  await db.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
}

// --- addresses ---

export async function listAddresses(db: D1Database, userId: number): Promise<AddressDTO[]> {
  const res = await db
    .prepare("SELECT id, address, label, created_at FROM addresses WHERE user_id = ? ORDER BY address")
    .bind(userId)
    .all<AddressDTO>();
  return res.results ?? [];
}

export async function addressOwner(
  db: D1Database,
  address: string,
): Promise<{ id: number; user_id: number } | null> {
  return db
    .prepare("SELECT id, user_id FROM addresses WHERE address = ?")
    .bind(address)
    .first<{ id: number; user_id: number }>();
}

export async function claimAddress(
  db: D1Database,
  userId: number,
  address: string,
  label: string | null,
): Promise<AddressDTO> {
  const row = await db
    .prepare(
      "INSERT INTO addresses (user_id, address, label) VALUES (?, ?, ?) RETURNING id, address, label, created_at",
    )
    .bind(userId, address, label)
    .first<AddressDTO>();
  return row as AddressDTO;
}

export async function deleteAddress(db: D1Database, userId: number, id: number): Promise<void> {
  await db.prepare("DELETE FROM addresses WHERE id = ? AND user_id = ?").bind(id, userId).run();
}
