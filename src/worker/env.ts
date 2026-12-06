export interface AuthUser {
  sub: string
  name?: string
  email?: string
  picture?: string
  email_verified?: boolean
}

export interface Env {
  ASSETS: Fetcher
  // Attached by Freebuff Sites once provisioned (sites_add_storage). Optional so
  // the app can explain what is missing instead of crashing.
  DB?: D1Database
  FILES?: R2Bucket
  // ducklingAccount (Clerk) OAuth. The login is a public PKCE client, so only
  // the client ID and issuer are needed – both have public defaults in auth.ts.
  CLERK_CLIENT_ID?: string
  CLERK_ISSUER?: string
  // Optional canonical origin for OAuth redirects behind a proxy.
  APP_ORIGIN?: string
  // `1` enables the shared demo sign-in (local development only).
  DEV_LOGIN?: string
}

export type Variables = {
  user: AuthUser
  db: D1Database
}

export type AppContext = { Bindings: Env; Variables: Variables }
