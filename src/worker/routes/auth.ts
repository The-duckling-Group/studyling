import { Hono } from 'hono'
import type { Context } from 'hono'
import { deleteCookie, setCookie } from 'hono/cookie'

import {
  appOrigin,
  authMode,
  clerkConfig,
  createSession,
  decodeParam,
  deleteSession,
  DEV_USER,
  encodeParam,
  isSameOriginRequest,
  pkceChallenge,
  pkceVerifier,
  randomToken,
  readCookie,
  safeReturnTo,
  STATE_COOKIE,
  type ClerkConfig,
} from '../auth'
import { ensureSchema } from '../db'
import type { AppContext, AuthUser } from '../env'

export const auth = new Hono<AppContext>()

type TokenResponse = { access_token?: string; id_token?: string }

function stateCookieOptions(origin: string) {
  return { httpOnly: true, sameSite: 'Lax' as const, path: '/', secure: origin.startsWith('https:'), maxAge: 600 }
}

function profileFrom(claims: Record<string, unknown>): AuthUser | null {
  // Clerk's userinfo returns both `sub` and `user_id`; e-mail is the last resort
  // so the account key stays stable if a scope is restricted.
  const sub =
    (typeof claims.sub === 'string' && claims.sub) ||
    (typeof claims.user_id === 'string' && claims.user_id) ||
    (typeof claims.email === 'string' ? `email:${claims.email.toLowerCase()}` : '')
  if (!sub) return null
  const name =
    (typeof claims.name === 'string' && claims.name.trim()) ||
    [claims.given_name, claims.family_name].filter((part): part is string => typeof part === 'string' && Boolean(part.trim())).join(' ') ||
    (typeof claims.preferred_username === 'string' ? claims.preferred_username : '')
  return {
    sub,
    name: name || undefined,
    email: typeof claims.email === 'string' ? claims.email : undefined,
    picture: typeof claims.picture === 'string' ? claims.picture : typeof claims.image_url === 'string' ? claims.image_url : undefined,
    email_verified: claims.email_verified === true,
  }
}

function decodeIdToken(idToken: string): Record<string, unknown> | null {
  const payload = idToken.split('.')[1]
  if (!payload) return null
  try {
    const padded = payload.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (payload.length % 4)) % 4)
    return JSON.parse(atob(padded)) as Record<string, unknown>
  } catch {
    return null
  }
}

async function fetchProfile(config: ClerkConfig, tokens: TokenResponse): Promise<AuthUser | null> {
  if (tokens.access_token) {
    const response = await fetch(`${config.issuer}/oauth/userinfo`, {
      headers: { authorization: `Bearer ${tokens.access_token}`, accept: 'application/json' },
    })
    if (response.ok) {
      const claims = (await response.json().catch(() => null)) as Record<string, unknown> | null
      const profile = claims ? profileFrom(claims) : null
      if (profile) return profile
    }
  }
  if (tokens.id_token) {
    const claims = decodeIdToken(tokens.id_token)
    if (claims) return profileFrom(claims)
  }
  return null
}

function failure(c: Context<AppContext>, reason: string) {
  return c.redirect(`/?authError=${encodeURIComponent(reason)}`, 302)
}

// Step 1: send the browser to Clerk with a one-time state value and the PKCE
// challenge. The matching verifier waits in an HttpOnly cookie.
auth.get('/clerk/signin', async (c) => {
  const config = clerkConfig(c.env)
  const origin = appOrigin(c.env, c.req.raw)
  const state = randomToken()
  const verifier = pkceVerifier()
  const returnTo = safeReturnTo(c.req.query('returnTo'))
  setCookie(c, STATE_COOKIE, `${state}.${encodeParam(verifier)}.${encodeParam(returnTo)}`, stateCookieOptions(origin))
  const target = new URL(`${config.issuer}/oauth/authorize`)
  target.searchParams.set('response_type', 'code')
  target.searchParams.set('client_id', config.clientId)
  target.searchParams.set('redirect_uri', `${origin}/auth/clerk/callback`)
  // This Clerk app is not allowed the `openid` scope, so the profile comes from
  // /oauth/userinfo instead of an id_token.
  target.searchParams.set('scope', 'profile email')
  target.searchParams.set('state', state)
  target.searchParams.set('code_challenge', await pkceChallenge(verifier))
  target.searchParams.set('code_challenge_method', 'S256')
  return c.redirect(target.toString(), 302)
})

// Step 2: Clerk returns with a code; exchange it and open a local session.
auth.get('/clerk/callback', async (c) => {
  const config = clerkConfig(c.env)
  const origin = appOrigin(c.env, c.req.raw)
  const url = new URL(c.req.url)
  const stored = readCookie(c.req.raw, STATE_COOKIE) ?? ''
  const [expected, encodedVerifier, encodedReturn] = stored.split('.')
  const verifier = decodeParam(encodedVerifier)
  const returnTo = safeReturnTo(decodeParam(encodedReturn))
  deleteCookie(c, STATE_COOKIE, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: origin.startsWith('https:'),
  })

  const providerError = url.searchParams.get('error')
  if (providerError) {
    console.error('ducklingAccount authorize error', providerError, (url.searchParams.get('error_description') ?? '').slice(0, 300))
    if (providerError === 'access_denied') return failure(c, 'access_denied')
    return c.redirect(`/?authError=provider&reason=${encodeURIComponent(providerError)}`, 302)
  }

  const code = url.searchParams.get('code') ?? ''
  const state = url.searchParams.get('state') ?? ''
  if (!code || !verifier || !expected || state !== expected) return failure(c, 'state')

  const db = c.env.DB
  if (!db) return failure(c, 'database')

  // Public client: client_id plus the PKCE verifier, never a client secret.
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: `${origin}/auth/clerk/callback`,
    client_id: config.clientId,
    code_verifier: verifier,
  })
  const tokenResponse = await fetch(`${config.issuer}/oauth/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body,
  }).catch(() => null)
  if (!tokenResponse?.ok) {
    const detail = await tokenResponse?.text().catch(() => '')
    console.error('ducklingAccount token exchange failed', tokenResponse?.status, detail?.slice(0, 300))
    return failure(c, 'token')
  }
  const tokens = (await tokenResponse.json().catch(() => ({}))) as TokenResponse
  const profile = await fetchProfile(config, tokens).catch(() => null)
  if (!profile) return failure(c, 'profile')

  await ensureSchema(db)
  await createSession(c, profile)
  return c.redirect(returnTo, 302)
})

// Local demo access, only when DEV_LOGIN=1 (set in a local .dev.vars).
auth.get('/dev/signin', async (c) => {
  if (authMode(c.env) !== 'development') return failure(c, 'dev_disabled')
  const db = c.env.DB
  if (!db) return failure(c, 'database')
  await ensureSchema(db)
  await createSession(c, DEV_USER)
  return c.redirect(safeReturnTo(c.req.query('returnTo')), 302)
})

// Sign out closes the local session; Clerk's own session is left untouched.
auth.post('/signout', async (c) => {
  const origin = appOrigin(c.env, c.req.raw)
  if (!isSameOriginRequest(c.req.raw, origin)) return c.json({ error: 'Cross-origin request refused.' }, 403)
  await deleteSession(c)
  return c.redirect('/', 303)
})
