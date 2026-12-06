import { expect, test } from 'bun:test'
import { Hono } from 'hono'

import {
  appOrigin,
  authMode,
  clerkConfig,
  CLERK_DEFAULT_CLIENT_ID,
  CLERK_DEFAULT_ISSUER,
  isSameOriginRequest,
  pkceChallenge,
  pkceVerifier,
  readCookie,
  requireUser,
  safeReturnTo,
} from '../src/worker/auth'
import type { AppContext, Env } from '../src/worker/env'

test('ducklingAccount is a public PKCE client without a secret', () => {
  const config = clerkConfig({})
  expect(config.issuer).toBe(CLERK_DEFAULT_ISSUER)
  expect(config.clientId).toBe(CLERK_DEFAULT_CLIENT_ID)
  expect(authMode({})).toBe('clerk')
  expect(authMode({ DEV_LOGIN: '1' })).toBe('development')
  expect(clerkConfig({ CLERK_CLIENT_ID: ' other ', CLERK_ISSUER: 'https://clerk.example/' }).clientId).toBe('other')
  expect(clerkConfig({ CLERK_ISSUER: 'https://clerk.example/' }).issuer).toBe('https://clerk.example')
})

test('PKCE verifier and challenge follow RFC 7636', async () => {
  const verifier = pkceVerifier()
  expect(verifier).toMatch(/^[A-Za-z0-9_-]{43}$/)
  const challenge = await pkceChallenge(verifier)
  expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/)
  expect(await pkceChallenge(verifier)).toBe(challenge)
  expect(await pkceChallenge(pkceVerifier())).not.toBe(challenge)
})

test('the OAuth redirect origin comes from APP_ORIGIN or the request', () => {
  expect(appOrigin({ APP_ORIGIN: 'https://studyling.example/' }, new Request('http://localhost:3000/'))).toBe('https://studyling.example')
  expect(appOrigin({}, new Request('http://localhost:3000/auth/clerk/callback'))).toBe('http://localhost:3000')
})

test('same-origin mutations need a matching origin or referer', () => {
  const origin = 'https://studyling.example'
  expect(isSameOriginRequest(new Request(origin, { method: 'POST', headers: { origin } }), origin)).toBe(true)
  expect(isSameOriginRequest(new Request(origin, { method: 'POST', headers: { referer: `${origin}/settings` } }), origin)).toBe(true)
  expect(isSameOriginRequest(new Request(origin, { method: 'POST', headers: { origin: 'https://evil.example' } }), origin)).toBe(false)
  expect(isSameOriginRequest(new Request(origin, { method: 'POST' }), origin)).toBe(false)
})

test('return targets stay on this site', () => {
  expect(safeReturnTo('/decks/abc?x=1')).toBe('/decks/abc?x=1')
  expect(safeReturnTo('https://evil.example')).toBe('/')
  expect(safeReturnTo('//evil.example')).toBe('/')
  expect(safeReturnTo('/\\evil.example')).toBe('/')
  expect(safeReturnTo(null)).toBe('/')
})

test('cookies are read by name', () => {
  const request = new Request('https://studyling.example/', { headers: { cookie: 'a=1; studyling_session=abc; b=2' } })
  expect(readCookie(request, 'studyling_session')).toBe('abc')
  expect(readCookie(request, 'missing')).toBeNull()
})

test('private routes refuse anonymous and foreign-origin requests without caching them', async () => {
  const db = {
    prepare: () => ({ bind: () => ({ first: async () => null, run: async () => ({}) }) }),
  } as unknown as D1Database
  const app = new Hono<AppContext>()
  app.use('*', async (c, next) => {
    c.set('db', db)
    await next()
  })
  app.use('*', requireUser)
  app.all('*', (c) => c.json({ user: c.get('user').sub }))

  const anonymous = await app.request('https://app.example.test/private', {}, {} as Env)
  expect(anonymous.status).toBe(401)
  expect(anonymous.headers.get('Cache-Control')).toBe('private, no-store')

  const foreign = await app.request(
    'https://app.example.test/private',
    { method: 'POST', headers: { origin: 'https://evil.example' } },
    {} as Env,
  )
  expect(foreign.status).toBe(403)
})
