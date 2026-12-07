// Types shared by the Worker (src/worker) and the app (src/app).

export const BRAND = 'studyling'

export type StudyMode = 'flashcards' | 'learn' | 'match' | 'test' | 'path'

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
  starred: boolean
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
  goal: number
  today: { cards: number; minutes: number }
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

/** Ein Sprachkurs als Lernpfad: Einheiten → Lektionen → Karten. */
export interface CourseSummary {
  id: string
  language: string
  native: string
  emoji: string
  hue: number
  description: string
  unitCount: number
  lessonCount: number
  completed: number
  stars: number
  maxStars: number
  nextLesson: { id: string; title: string; unitTitle: string } | null
}

export interface CourseCard {
  term: string
  definition: string
}

export type LessonKind = 'cards' | 'lesson' | 'review' | 'test'

export interface CourseLesson {
  id: string
  title: string
  intro: string
  notes: string[]
  cards: CourseCard[]
  /** Fehlt bei normalen Lektionen; `cards` = Karteikarten, `review` = Wiederholung, `test` = Kapiteltest. */
  kind?: LessonKind
}

export interface CourseUnit {
  id: string
  title: string
  subtitle: string
  lessons: CourseLesson[]
}

export interface LessonProgress {
  lessonId: string
  stars: number
  bestScore: number
  total: number
  completed: boolean
  unlocked: boolean
  completedAt: number | null
}

export interface CourseDetail {
  course: { id: string; language: string; native: string; emoji: string; hue: number; description: string }
  units: CourseUnit[]
  progress: LessonProgress[]
  completed: number
  lessonCount: number
  stars: number
  maxStars: number
}

/** Ein Ergebnis einer Prüfung / eines Tests über ein Set. */
export interface TestResult {
  id: string
  deckId: string
  deckTitle: string | null
  title: string
  score: number
  total: number
  accuracy: number
  durationMs: number
  createdAt: number
}

export interface TestQuestionReview {
  cardId: string
  term: string
  definition: string
  correct: boolean
  answer: string
}

export interface TestDetail extends TestResult {
  questions: TestQuestionReview[]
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
