import type {
  AddressDTO,
  ApiKeyDTO,
  EmailDetail,
  EmailListResponse,
  Folder,
  UserDTO,
} from "../shared/types";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    ...init,
  });
  if (!res.ok) {
    let msg = `request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) msg = data.error;
    } catch {
      /* ignore */
    }
    throw new ApiError(msg, res.status);
  }
  return (await res.json()) as T;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export interface ListParams {
  folder: Folder;
  unread?: boolean;
  starred?: boolean;
  q?: string;
  addressId?: number | null;
  cursor?: number | null;
}

export const api = {
  me: () => req<{ user: UserDTO }>("/api/auth/me"),
  login: (username: string, password: string) =>
    req<{ user: UserDTO }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  register: (username: string, password: string, email?: string) =>
    req<{ user: UserDTO }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, password, email }),
    }),
  logout: () => req<{ ok: true }>("/api/auth/logout", { method: "POST" }),
  changePassword: (current: string, next: string) =>
    req<{ ok: true }>("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ current, next }),
    }),

  addresses: () => req<{ addresses: AddressDTO[] }>("/api/addresses"),
  claimAddress: (address: string, label?: string) =>
    req<{ address: AddressDTO }>("/api/addresses", {
      method: "POST",
      body: JSON.stringify({ address, label }),
    }),
  deleteAddress: (id: number) =>
    req<{ ok: true }>(`/api/addresses/${id}`, { method: "DELETE" }),

  listEmails: (p: ListParams) => {
    const q = new URLSearchParams({ folder: p.folder });
    if (p.unread) q.set("unread", "1");
    if (p.starred) q.set("starred", "1");
    if (p.q) q.set("q", p.q);
    if (p.addressId) q.set("addressId", String(p.addressId));
    if (p.cursor) q.set("cursor", String(p.cursor));
    return req<EmailListResponse>(`/api/emails?${q.toString()}`);
  },
  getEmail: (id: number) => req<{ email: EmailDetail }>(`/api/emails/${id}`),
  patchEmail: (id: number, patch: { is_read?: boolean; is_starred?: boolean; folder?: Folder }) =>
    req<{ ok: true }>(`/api/emails/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteEmail: (id: number, purge = false) =>
    req<{ ok: true }>(`/api/emails/${id}${purge ? "?purge=1" : ""}`, { method: "DELETE" }),
  rawUrl: (id: number) => `/api/emails/${id}/raw`,
  attachmentUrl: (id: number, aid: number) => `/api/emails/${id}/attachments/${aid}`,

  listApiKeys: () => req<{ keys: ApiKeyDTO[] }>("/api/keys"),
  createApiKey: (name: string) =>
    req<{ key: string; apiKey: ApiKeyDTO }>("/api/keys", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  deleteApiKey: (id: number) => req<{ ok: true }>(`/api/keys/${id}`, { method: "DELETE" }),
};
