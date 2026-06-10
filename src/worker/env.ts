export interface Env {
  DB: D1Database;
  BLOBS: R2Bucket;
  ASSETS: Fetcher;
  USER_CHANNEL: DurableObjectNamespace<import("./channel").UserChannel>;
  MAIL_DOMAIN: string;
  ALLOW_REGISTRATION: string;
  SESSION_SECRET: string;
  INGEST_SECRET: string;
}

// Hono context variables
export interface Vars {
  userId: number;
}
