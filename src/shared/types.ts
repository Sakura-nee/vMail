// DTOs shared between the Worker API and the React client.

export type Folder = "inbox" | "trash";

export interface UserDTO {
  id: number;
  username: string;
  email: string | null;
  created_at: string;
}

export interface AddressDTO {
  id: number;
  address: string;
  label: string | null;
  created_at: string;
}

export interface EmailListItem {
  id: number;
  from_address: string;
  from_name: string | null;
  to_address: string;
  subject: string;
  snippet: string;
  received_at: string;
  size: number;
  is_read: 0 | 1;
  is_starred: 0 | 1;
  folder: Folder;
  has_attachments: 0 | 1;
}

export interface AttachmentDTO {
  id: number;
  filename: string;
  mime_type: string;
  size: number;
}

export interface EmailDetail extends EmailListItem {
  message_id: string | null;
  html: string | null;
  text: string | null;
  attachments: AttachmentDTO[];
}

export interface ApiKeyDTO {
  id: number;
  name: string;
  prefix: string;
  last_used_at: string | null;
  created_at: string;
}

export interface EmailListResponse {
  emails: EmailListItem[];
  cursor: number | null;
}

export interface ApiError {
  error: string;
}
