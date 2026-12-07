// Gemeinsame Bausteine der Sprachkurs-Daten. Jede Sprache liegt in einer
// eigenen Datei; App und Worker lesen ausschließlich über ./index.

export interface CourseCardData {
  term: string
  definition: string
}

export type LessonKind = 'cards' | 'lesson' | 'review' | 'test'

export interface CourseLessonData {
  id: string
  title: string
  intro: string
  notes: string[]
  cards: CourseCardData[]
  /** Fehlt bei normalen Lektionen; `cards` = Karteikarten, `review` = Wiederholung, `test` = Kapiteltest. */
  kind?: LessonKind
}

export interface CourseUnitData {
  id: string
  title: string
  subtitle: string
  lessons: CourseLessonData[]
}

export interface LanguageCourseData {
  id: string
  language: string
  native: string
  emoji: string
  hue: number
  description: string
  units: CourseUnitData[]
}

export const lesson = (
  id: string,
  title: string,
  intro: string,
  notes: string[],
  cards: [string, string][],
): CourseLessonData => ({
  id,
  title,
  intro,
  notes,
  cards: cards.map(([term, definition]) => ({ term, definition })),
})
