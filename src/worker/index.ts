import { Hono } from 'hono'

import { authMode, clerkConfig, requireUser } from './auth'
import { requireDb } from './db'
import type { AppContext, Env } from './env'
import { account } from './routes/account'
import { auth } from './routes/auth'
import { catalog } from './routes/catalog'
import { courses } from './routes/courses'
import { decks } from './routes/decks'
import { marketplace } from './routes/marketplace'
import { tests } from './routes/tests'

const app = new Hono<AppContext>()

app.get('/api/auth/status', (c) => {
  c.header('Cache-Control', 'private, no-store')
  return c.json({
    mode: authMode(c.env),
    provider: clerkConfig(c.env).issuer,
    database: Boolean(c.env.DB),
    files: Boolean(c.env.FILES),
  })
})
app.get('/api/health', (c) => c.json({ ok: true }))

// ducklingAccount login (Clerk OAuth) and sign-out live outside /api.
app.route('/auth', auth)

const api = new Hono<AppContext>()
api.use('*', requireDb, requireUser)
api.route('/', account)
api.route('/catalog', catalog)
api.route('/courses', courses)
api.route('/decks', decks)
api.route('/marketplace', marketplace)
api.route('/tests', tests)
app.route('/api', api)

app.onError((error, c) => {
  console.error(error)
  return c.json({ error: 'Something went wrong.' }, 500)
})
app.notFound((c) => (c.req.path.startsWith('/api/') ? c.json({ error: 'Not found.' }, 404) : c.env.ASSETS.fetch(c.req.raw)))

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return Promise.resolve(app.fetch(request, env, ctx))
  },
}
