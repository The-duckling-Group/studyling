import { deleteCookie, setCookie } from 'hono/cookie'
import type { Context, MiddlewareHandler } from 'hono'

import type { AppContext, AuthUser, Env } from './env'

// Login runs against the "ducklingAccount" Clerk instance over OAuth 2.0
// (OpenID Connect). It is registered as a public client, so the code exchange
// uses PKCE and no client secret.
export const CLERK_DEFAULT_ISSUER = 'https://clerk.ducklingos.me'
export const CLERK_DEFAULT_CLIENT_ID = 'IfpbiNn0RLW8FW2h'

export const SESSION_COOKIE = 'studyling_session'
export const STATE_COOKIE = 'studyling_oauth'
const SESSION_TTL_MS = 30 * 86_400_000

export interface ClerkConfig {
  clientId: string
  issuer: string
}

export function clerkConfig(env: Env): ClerkConfig {
  const clientId = (env.CLERK_CLIENT_ID ?? '').trim() || CLERK_DEFAULT_CLIENT_ID
  const issuer = ((env.CLERK_ISSUER ?? '').trim() || CLERK_DEFAULT_ISSUER).replace(/\/+$/, '')
  return { clientId, issuer }
}

/** The demo identity keeps working on a local preview until the secret is set. */
export const DEV_USER: AuthUser = {
  sub: 'dev-user',
  name: 'Alex Morgan',
  email: 'alex@example.com',
  email_verified: true,
}

export function authMode(env: Env): 'clerk' | 'development' {
  return env.DEV_LOGIN === '1' ? 'development' : 'clerk'
}

/** The public origin used for OAuth redirects and Secure cookies. */
export function appOrigin(env: Env, request: Request): string {
  return (env.APP_ORIGIN?.trim() || new URL(request.url).origin).replace(/\/+$/, '')
}

export function isSameOriginRequest(request: Request, expectedOrigin: string): boolean {
  const origin = request.headers.get('origin')
  if (origin) return origin === expectedOrigin
  const referer = request.headers.get('referer')
  if (!referer) return false
  try {
    return new URL(referer).origin === expectedOrigin
  } catch {
    return false
  }
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie')
  if (!header) return null
  for (const part of header.split(';')) {
    const index = part.indexOf('=')
    if (index < 0) continue
    if (part.slice(0, index).trim() !== name) continue
    try {
      return decodeURIComponent(part.slice(index + 1).trim())
    } catch {
      return part.slice(index + 1).trim()
    }
  }
  return null
}

/** Only in-app paths may be used as a post-login target. */
export function safeReturnTo(value: string | null | undefined): string {
  const path = (value ?? '').trim()
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\') || path.length > 512) return '/'
  return path
}

export function base64url(bytes: Uint8Array): string {
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function encodeParam(value: string): string {
  return base64url(new TextEncoder().encode(value))
}

export function decodeParam(value: string | undefined): string {
  if (!value) return ''
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4)
    const raw = atob(padded)
    return new TextDecoder().decode(Uint8Array.from(raw, (char) => char.charCodeAt(0)))
  } catch {
    return ''
  }
}

export function randomToken(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)))
}

/** PKCE code verifier (RFC 7636): 43 characters from the unreserved set. */
export function pkceVerifier(): string {
  return randomToken()
}

export async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64url(new Uint8Array(digest))
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function sessionCookieOptions(origin: string) {
  return { httpOnly: true, sameSite: 'Lax' as const, path: '/', secure: origin.startsWith('https:') }
}

export async function createSession(c: Context<AppContext>, user: AuthUser): Promise<void> {
  const db = c.env.DB
  if (!db) throw new Error('database_missing')
  const token = randomToken()
  const signedInAt = Date.now()
  await db
    .prepare(
      `INSERT INTO auth_sessions (token_hash, owner_sub, name, email, picture, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(await hashToken(token), user.sub, user.name ?? null, user.email ?? null, user.picture ?? null, signedInAt, signedInAt + SESSION_TTL_MS)
    .run()
  await db.prepare(`DELETE FROM auth_sessions WHERE expires_at < ?`).bind(signedInAt).run()
  setCookie(c, SESSION_COOKIE, token, { ...sessionCookieOptions(appOrigin(c.env, c.req.raw)), maxAge: SESSION_TTL_MS / 1000 })
}

export async function deleteSession(c: Context<AppContext>): Promise<void> {
  const token = readCookie(c.req.raw, SESSION_COOKIE)
  if (token && c.env.DB) {
    await c.env.DB.prepare(`DELETE FROM auth_sessions WHERE token_hash = ?`).bind(await hashToken(token)).run()
  }
  deleteCookie(c, SESSION_COOKIE, sessionCookieOptions(appOrigin(c.env, c.req.raw)))
}

type SessionRow = { owner_sub: string; name: string | null; email: string | null; picture: string | null; expires_at: number }

export async function currentUser(db: D1Database, env: Env, request: Request): Promise<AuthUser | null> {
  const token = readCookie(request, SESSION_COOKIE)
  if (!token) return null
  const hash = await hashToken(token)
  const row = await db
    .prepare(`SELECT owner_sub, name, email, picture, expires_at FROM auth_sessions WHERE token_hash = ?`)
    .bind(hash)
    .first<SessionRow>()
  if (!row) return null
  if (Number(row.expires_at) <= Date.now()) {
    await db.prepare(`DELETE FROM auth_sessions WHERE token_hash = ?`).bind(hash).run()
    return null
  }
  // A demo session only counts while demo access is switched on.
  if (row.owner_sub === DEV_USER.sub && authMode(env) !== 'development') return null
  return {
    sub: row.owner_sub,
    name: row.name ?? undefined,
    email: row.email ?? undefined,
    picture: row.picture ?? undefined,
  }
}

/** Requires a signed-in user and, for mutations, a same-origin request. */
export const requireUser: MiddlewareHandler<AppContext> = async (c, next) => {
  c.header('Cache-Control', 'private, no-store')
  const request = c.req.raw
  const origin = appOrigin(c.env, request)
  if (request.method !== 'GET' && request.method !== 'HEAD' && !isSameOriginRequest(request, origin)) {
    return c.json({ error: 'Cross-origin request refused.' }, 403)
  }
  const user = await currentUser(c.get('db'), c.env, request)
  if (!user) return c.json({ error: 'Sign in required.' }, 401)
  c.set('user', user)
  await next()
}

export function privateJson<T>(c: Context<AppContext>, body: T, status = 200) {
  c.header('Cache-Control', 'private, no-store')
  return c.json(body as never, status as never)
}
