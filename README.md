# save-url

A tiny URL bookmarking service running on Cloudflare's edge. POST a URL, get back an id; list, fetch, and delete saved URLs. Data persists in Cloudflare KV.

**Live:** https://save-url.merritt.workers.dev

---

## Why this exists

Built as a learning project to get fluent with **Cloudflare Workers + Hono + TypeScript + KV** — and as the **URL-ingestion slice** of a larger lead-audit agent: a lead arrives, you save its URL, and later you fetch and audit it. Synthetic data only, zero confidentiality.

## What it does

| Method | Route | Does |
|---|---|---|
| `POST` | `/urls` | Save a URL (+ optional note) → returns the record with an id |
| `GET` | `/urls` | List saved URLs, newest first |
| `GET` | `/urls/:id` | Get one |
| `DELETE` | `/urls/:id` | Remove one |

Each record: `{ id, url, note, savedAt }`. The `url` is validated and normalized with the `URL` constructor on the way in.

## Architecture

```mermaid
flowchart LR
    Client["Client<br/>(curl / app)"] -->|"POST /urls<br/>GET /urls/:id<br/>DELETE /urls/:id"| Worker["Cloudflare Worker<br/>(Hono router)"]
    Worker -->|"validate URL<br/>mint UUID"| Worker
    Worker <-->|"put / get / list / delete<br/>JSON strings, key prefix url:"| KV[("KV namespace<br/>URLS")]
    Worker -->|"201 / 200 / 204<br/>400 / 404"| Client
```

A request hits the Worker at the edge. Hono routes it; the handler validates input, then reads or writes the `URLS` KV namespace (values are JSON strings keyed `url:<uuid>`). Status codes are explicit: `201` on create, `204` on delete, `400` for bad input, `404` for a missing id.

## Key decisions

- **Workers + KV over a database.** For a small key-value store with edge reads, KV is zero-ops and globally fast. A relational DB would be overkill here — that tradeoff flips once records need relationships or queries (a question I'm carrying into the Postgres week).
- **`url:` key prefix.** Lets `list({ prefix: 'url:' })` enumerate records without scooping up unrelated keys.
- **Validate with `new URL()`.** One line gives both validation (throws on garbage → 400) and normalization (adds the trailing slash).
- **Typed bindings.** `wrangler types` generates a `CloudflareBindings` interface so `c.env.URLS` is a typed `KVNamespace` — typos fail at compile time, not in prod.

## What I learned

Hono routing and typed `c.env` bindings; KV's `put/get/list/delete` (values are strings → `JSON.stringify`/`parse`); request validation with proper HTTP status codes; the local-vs-remote KV split (`wrangler dev` binds the *preview* namespace, `deploy` binds prod); and that data in KV survives a redeploy where in-memory state would not.

## Run it locally

```bash
npm install
npm run cf-typegen     # generate typed bindings
npm run dev            # local server (binds the preview KV namespace)
```

```bash
curl -s -X POST http://localhost:8787/urls \
  -H 'content-type: application/json' \
  -d '{"url":"https://example.com","note":"hello"}'
curl -s http://localhost:8787/urls
```

## Deploy

```bash
npm run deploy
```

## Stack

Cloudflare Workers · Hono · TypeScript · Cloudflare KV · Wrangler

## Next

- Title-fetch on save (`fetch(url)` → pull `<title>` → store it) — the first enrichment step of the audit agent.
- Dedupe by hashing the URL into the key.
- A minimal HTML UI on `GET /`.

<!-- TODO: add 2-min Loom walkthrough link -->
