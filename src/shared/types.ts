// Types shared by the Worker (src/worker) and the app (src/app).

export const BRAND = 'studyling'

export type StudyMode = 'flashcards' | 'learn' | 'match'

/** `clerk` is the ducklingAccount login; `development` is the local demo access. */
export type AuthMode = 'clerk' | 'development'

export interface AuthStatus {
  mode: AuthMode
  provider: string
  database: boolean
  files: boolean
}

export interface Deck {
  id: string
  title: string
  description: string | null
  hue: number
  cardCount: number
  mastered: number
  mastery: number
  dueCount: number
  lastStudiedAt: number | null
  createdAt: number
  updatedAt: number
}

export interface Card {
  id: string
  deckId: string
  term: string
  definition: string
  hasImage: boolean
  position: number
  progress: { correct: number; incorrect: number; streak: number; mastery: number; nextDue: number | null; lastSeen: number | null }
}

export interface Session {
  id: string
  deckId: string
  deckTitle?: string
  mode: StudyMode
  score: number
  total: number
  accuracy: number
  durationMs: number
  createdAt: number
}

export interface Me {
  user: { sub: string; name?: string; email?: string; picture?: string }
  streak: number
  seeded: boolean
  capabilities: { database: boolean; files: boolean; auth: AuthMode }
}

export interface Stats {
  streak: number
  longestStreak: number
  sessions: number
  cardsMastered: number
  cardsTotal: number
  minutes: number
  days: { date: string; sessions: number; accuracy: number | null }[]
  recent: Session[]
  decks: { id: string; title: string; hue: number; mastery: number; cardCount: number }[]
}

export interface SessionResult {
  cardId: string
  correct: boolean
}

/** Ein fertiges Lernset aus dem Lehrplan-Katalog (siehe shared/curriculum). */
export interface CatalogSet {
  id: string
  grade: number
  subject: string
  title: string
  description: string
  cardCount: number
  addedDeckId: string | null
}

/** Ein von jemand anderem veröffentlichtes Lernset im Marktplatz. */
export interface MarketplaceListing {
  id: string
  title: string
  description: string | null
  author: string
  cardCount: number
  imports: number
  isMine: boolean
  importedDeckId: string | null
  createdAt: number
  updatedAt: number
}
