import { Hono } from "hono";
import type { Env, Vars } from "./env";
import { requireApiKey, requireAuth, safeEqual } from "./auth";
import authRoutes from "./routes/auth";
import addressRoutes from "./routes/addresses";
import keyRoutes from "./routes/keys";
import { createEmailRoutes } from "./routes/emails";
import { ingestEmail, streamToArrayBuffer } from "./email";

export { UserChannel } from "./channel";

const app = new Hono<{ Bindings: Env; Variables: Vars }>();

const api = new Hono<{ Bindings: Env; Variables: Vars }>();

// Public auth endpoints.
api.route("/auth", authRoutes);

// Inbound ingest for external forwarders / local testing. Guarded by a bearer
// secret; the native path is the email() handler below.
api.post("/ingest", async (c) => {
  const auth = c.req.header("Authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!c.env.INGEST_SECRET || !safeEqual(token, c.env.INGEST_SECRET)) {
    return c.json({ error: "unauthorized" }, 401);
  }
  const to = c.req.header("X-Envelope-To") ?? undefined;
  const raw = await c.req.arrayBuffer();
  const result = await ingestEmail(c.env, raw, to);
  return c.json(result, result.stored ? 200 : 422);
});

// Everything below requires a session.
api.use("/addresses/*", requireAuth);
api.use("/emails/*", requireAuth);
api.use("/keys/*", requireAuth);
api.use("/events", requireAuth);
api.route("/addresses", addressRoutes);
api.route("/emails", createEmailRoutes());
api.route("/keys", keyRoutes);

// Public REST API: same handlers as the session routes, but authenticated with
// a per-user API key. The key's owner is the only user whose mail is visible.
api.use("/v1/*", requireApiKey);
api.route("/v1/emails", createEmailRoutes());
api.route("/v1/addresses", addressRoutes);

// Live updates: a per-user Durable Object holds the SSE connections and pushes
// a "mail" event when new mail is ingested for that user.
api.get("/events", (c) => {
  const userId = c.get("userId");
  const stub = c.env.USER_CHANNEL.get(c.env.USER_CHANNEL.idFromName(String(userId)));
  return stub.fetch("https://do/subscribe", { signal: c.req.raw.signal });
});

app.route("/api", api);

// SPA fallback: anything not handled above is served from static assets.
// not_found_handling=single-page-application returns index.html for client routes.
app.all("*", (c) => c.env.ASSETS.fetch(c.req.raw));

export default {
  fetch: app.fetch,

  // Cloudflare Email Routing "Send to a Worker" invokes this handler.
  async email(message: ForwardableEmailMessage, env: Env, _ctx: ExecutionContext) {
    const raw = await streamToArrayBuffer(message.raw, message.rawSize);
    const result = await ingestEmail(env, raw, message.to);
    if (!result.stored) {
      // No local mailbox for this recipient — reject so the sender is informed.
      message.setReject("Recipient address not found");
    }
  },
};
