# vMail

A multi-user inbound mail manager that runs entirely on Cloudflare Workers.

- **One Worker, two entry points**: `fetch` serves the REST API + React SPA;
  `email` ingests inbound mail from Cloudflare Email Routing.
- **Storage**: D1 (metadata, indexes) + R2 (raw `.eml`, HTML bodies, attachments).
- **Auth**: multi-user, PBKDF2-hashed passwords, opaque session cookies.
- **Scope**: inbound only (receive / read / organize). No sending yet.

## How inbound mail works (the "webhook")

Cloudflare Email Routing does **not** POST to an HTTP URL. Its **"Send to a
Worker"** action invokes this Worker's `email(message, env, ctx)` handler
directly — that handler *is* the webhook. The raw MIME is parsed with
[`postal-mime`](https://github.com/postalsys/postal-mime), then stored.

Mail is routed to a user by matching the recipient address against the
`addresses` table. Each user claims one or more addresses under your domain in
**Settings**. Mail to an unclaimed address is rejected (`message.setReject`).

There is also an optional `POST /api/ingest` (guarded by `INGEST_SECRET`) that
accepts raw MIME — handy for local testing and external forwarders.

## Prerequisites

- A Cloudflare account with a domain using **Email Routing**.
- `npm install`
- `npx wrangler login`

## Setup

### 1. Create D1 and R2

```bash
npx wrangler d1 create vmail-db
npx wrangler r2 bucket create vmail-blobs
```

Copy the D1 `database_id` from the output into `wrangler.jsonc`
(`d1_databases[0].database_id`). Set `vars.MAIL_DOMAIN` to your domain.

### 2. Run migrations

```bash
npm run db:migrate:local     # local dev DB
npm run db:migrate:remote    # production DB
```

### 3. Set secrets

```bash
npx wrangler secret put SESSION_SECRET   # any long random string
npx wrangler secret put INGEST_SECRET    # bearer token for POST /api/ingest
```

### 4. Create the first user

Registration is closed by default (`ALLOW_REGISTRATION: "false"`). Either flip
that var to `"true"` temporarily, or insert a user directly. To create one via
the API after enabling registration, POST to `/api/auth/register`. To seed
manually you need a PBKDF2 hash — easiest is to enable registration, create your
account, then set it back to `"false"` and redeploy.

### 5. Build & deploy

```bash
npm run deploy
```

### 6. Wire up Email Routing

In the Cloudflare dashboard → your domain → **Email → Email Routing**:

1. Under **Email Workers**, confirm the `vmail` Worker is available (deploying
   the Worker with an `email` handler registers it).
2. Under **Routing rules**, either:
   - add a rule for a specific address → action **Send to a Worker** → `vmail`, or
   - set the **Catch-all** address → **Send to a Worker** → `vmail` to capture
     every address under the domain.
3. In vMail **Settings**, claim the address(es) you want to receive — only mail
   to claimed addresses is stored; the rest is rejected.

## Local development

```bash
npm run dev
```

Vite + the Cloudflare plugin run the Worker and SPA together with HMR. Email
Routing can't reach localhost, so test ingest with the `/api/ingest` endpoint:

```bash
curl -X POST http://localhost:5173/api/ingest \
  -H "Authorization: Bearer $INGEST_SECRET" \
  -H "X-Envelope-To: you@yourdomain.com" \
  --data-binary @sample.eml
```

(`X-Envelope-To` should be an address you've claimed in Settings.)

## Data model

- `users`, `sessions`
- `addresses` — inbound addresses each user owns (recipient → user mapping)
- `emails` — metadata + snippet + R2 keys (`raw_key`, `html_key`) + inline text
- `attachments` — metadata + R2 key

R2 layout: `raw/{user}/{id}.eml`, `html/{user}/{id}.html`,
`att/{user}/{id}/{attId}-{name}`.

## Security notes

- HTML bodies render inside a fully `sandbox`ed `<iframe>` (no scripts, no
  same-origin) so hostile mail can't run code or read your session.
- Passwords hashed with PBKDF2-SHA256 (100k iterations) via WebCrypto.
- Session tokens are random, httpOnly, `Secure`, `SameSite=Lax`.

## What is not verified here

This repo compiles and the ingest path can be exercised via `/api/ingest`, but
live Email Routing delivery and a real Cloudflare deploy require your account,
domain, and the dashboard wiring above — those steps are not automated.
