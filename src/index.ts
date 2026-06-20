import { Hono } from 'hono'

const app = new Hono<{ Bindings: CloudflareBindings }>()

// Health check
app.get('/', (c) => c.text('save-url is up ✅'))

// --- Save a URL ---
app.post('/urls', async (c) => {
  let body: { url?: string; note?: string }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Body must be JSON' }, 400)
  }

  let normalized: string
  try {
    normalized = new URL(body.url ?? '').toString()
  } catch {
    return c.json({ error: 'Invalid or missing "url"' }, 400)
  }

  const id = crypto.randomUUID()
  const record = {
    id,
    url: normalized,
    note: body.note ?? '',
    savedAt: new Date().toISOString(),
  }

  await c.env.URLS.put(`url:${id}`, JSON.stringify(record))
  return c.json(record, 201)
})

// --- List saved URLs ---
app.get('/urls', async (c) => {
  const { keys } = await c.env.URLS.list({ prefix: 'url:' })
  const records = await Promise.all(
    keys.map(async (k) => JSON.parse((await c.env.URLS.get(k.name)) ?? '{}')),
  )
  records.sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1)) // newest first
  return c.json({ count: records.length, urls: records })
})

// --- Get one ---
app.get('/urls/:id', async (c) => {
  const raw = await c.env.URLS.get(`url:${c.req.param('id')}`)
  if (!raw) return c.json({ error: 'Not found' }, 404)
  return c.json(JSON.parse(raw))
})

// --- Delete one ---
app.delete('/urls/:id', async (c) => {
  await c.env.URLS.delete(`url:${c.req.param('id')}`)
  return c.body(null, 204)
})

export default app
