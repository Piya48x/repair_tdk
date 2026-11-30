# Ticket History API

Cloudflare Worker for private ticket attachments and archived ticket JSON in the
`ticket-history` R2 bucket.

R2 is the required primary store for ticket images and closed-ticket JSON.
The application must not fall back to Supabase Storage for ticket files. A
ticket is marked `CLOSED` only after `/archive` succeeds; Supabase keeps the
searchable ticket row plus `archive_object_key` and `archived_at` as the R2
index/pointer.

## Cloudflare configuration

Bind the R2 bucket with this exact binding name:

```text
TICKET_HISTORY -> ticket-history
```

Add these Worker runtime variables/secrets:

```text
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
ALLOWED_ORIGINS=http://localhost:5173,https://YOUR_PRODUCTION_DOMAIN
FILE_SIGNING_SECRET=A_LONG_RANDOM_SECRET
```

`FILE_SIGNING_SECRET` must be added as an encrypted secret. Do not prefix any of
these values with `VITE_` in Cloudflare.

## Dashboard deployment

Open the Worker code editor, replace the Hello World script with `worker.js`,
and select **Deploy**. Then open `/health`; a correctly configured deployment
returns:

```json
{"ok":true,"service":"ticket-history-api"}
```

## Endpoints

- `GET /health` verifies configuration.
- `POST /upload` accepts `multipart/form-data` fields `file`, `ticketId`, and
  `kind` (`before`, `after`, `chat`, or `general`).
- `POST /archive` accepts `{ "ticketId": "...", "record": { ... } }`.
- `POST /sign` accepts `{ "objectKey": "..." }` and returns a short-lived URL.
- `POST /it-work/upload` stores evidence for General IT Work records.
- `DELETE /it-work/files` removes General IT Work evidence by R2 object key.
- `POST /managed/upload` stores files for the approved `stock-files`,
  `it-assets`, `asset-audits`, and `asset-moves` scopes.
- `DELETE /managed/files` removes files from those managed scopes by R2 object
  key.
- `POST /files/upload` is the current authenticated upload endpoint. It stores
  new chat, work-note, notebook-proof, pickup, identity, avatar, employee-photo,
  stock, asset, audit, move, and IT-work files in R2 and writes a matching row
  to `public.r2_file_objects` in Supabase.
- `DELETE /files` removes an authorized R2 object and its metadata row.
- `GET /file?...` serves an object only through a valid short-lived signature.
- `GET /asset?...` serves a stable, signed capability URL used by the current UI.

Set this variable in the Vite/Vercel application (not in the Worker):

```text
VITE_TICKET_HISTORY_API_URL=https://ticket-history-api.YOUR_SUBDOMAIN.workers.dev
```

All write/sign endpoints require `Authorization: Bearer <Supabase access token>`.

Before deploying this Worker version, run
`database/20261127_r2_file_storage_metadata.sql` in the Supabase SQL Editor.
The Worker deliberately deletes a newly uploaded R2 object when its metadata
row cannot be recorded, so untracked files are not left behind.
