// Sprachkurse als Einheiten mit Lektionen, jede Lektion ein kleiner
// Kartenstapel mit Merksätzen. Die Inhalte liegen als reine Daten hier, damit
// App und Worker dieselbe Quelle nutzen.

import { englisch } from './englisch'
import { franzoesisch } from './franzoesisch'
import { japanisch } from './japanisch'
import { spanisch } from './spanisch'
import { tuerkisch } from './tuerkisch'
import type { CourseCardData, CourseLessonData, CourseUnitData, LanguageCourseData } from './lesson'

export type { CourseCardData, CourseLessonData, CourseUnitData, LanguageCourseData, LessonKind } from './lesson'

export const MAX_STARS_PER_LESSON = 3

/** Anteil richtiger Antworten, ab dem ein Kapiteltest als bestanden gilt. */
export const CHAPTER_TEST_PASS = 0.7

/** Jedes Kapitel hat gleich viele Lektionen – vor der Wiederholung und dem Test. */
export const LESSONS_PER_CHAPTER = 3

const FLASHCARD_CARDS = 12
const REVIEW_CARDS = 12
const TEST_CARDS = 10

/** Alle Karten einer Einheit, ohne doppelte Begriffe. */
function chapterPool(lessons: CourseLessonData[]): CourseCardData[] {
  const seen = new Set<string>()
  const cards: CourseCardData[] = []
  for (const lesson of lessons) {
    for (const card of lesson.cards) {
      const key = card.term.trim().toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      cards.push(card)
    }
  }
  return cards
}

/**
 * Jedes Kapitel hat genau drei Lektionen. Kapitel mit einer vierten Lektion
 * behalten deren Inhalt: die Karten und Merksätze wandern in die dritte
 * Lektion, damit keine Vokabel verloren geht.
 */
function threeLessons(unit: CourseUnitData): CourseLessonData[] {
  const lessons = [...unit.lessons]
  if (lessons.length <= LESSONS_PER_CHAPTER) return lessons
  const kept = lessons.slice(0, LESSONS_PER_CHAPTER)
  const extra = lessons.slice(LESSONS_PER_CHAPTER)
  const last = kept[kept.length - 1]!
  kept[kept.length - 1] = {
    ...last,
    notes: [...last.notes, ...extra.flatMap((entry) => entry.notes)],
    cards: [...last.cards, ...extra.flatMap((entry) => entry.cards)],
  }
  return kept
}

/**
 * Baut jedes Kapitel gleich auf: erst Karteikarten zum Thema, dann die drei
 * Lektionen, am Ende Wiederholung und Test. Die bestehenden Lektionen bleiben
 * inhaltlich unverändert; die neuen Schritte nutzen die Karten des Kapitels und
 * schalten sich der Reihe nach frei.
 */
function withChapterWork(unit: CourseUnitData): CourseUnitData {
  const lessons = threeLessons(unit)
  const pool = chapterPool(lessons)
  const notes = lessons.flatMap((entry) => entry.notes).slice(0, 3)
  const flashcards: CourseLessonData = {
    id: `${unit.id}-cards`,
    kind: 'cards',
    title: `${unit.title} – Karteikarten`,
    intro: `Die Karten aus „${unit.title}“ zum Durchblättern: erst die Vorderseite lesen, dann umdrehen. Was du schon weißt, hakst du ab.`,
    notes,
    cards: pool.slice(0, FLASHCARD_CARDS),
  }
  const review: CourseLessonData = {
    id: `${unit.id}-review`,
    kind: 'review',
    title: `${unit.title} – Wiederholung`,
    intro: `Alles aus „${unit.title}“ in einer Runde: die Karten aus ${lessons.length} Lektionen gemischt.`,
    notes,
    cards: pool.slice(0, REVIEW_CARDS),
  }
  const test: CourseLessonData = {
    id: `${unit.id}-test`,
    kind: 'test',
    title: `${unit.title} – Test`,
    intro: `Kapiteltest zu „${unit.title}“. Bestehe mindestens ${Math.round(CHAPTER_TEST_PASS * 100)} % – sonst musst du das Kapitel wiederholen.`,
    notes,
    cards: pool.slice(-TEST_CARDS),
  }
  return { ...unit, lessons: [flashcards, ...lessons, review, test] }
}

const expand = (course: LanguageCourseData): LanguageCourseData => ({
  ...course,
  units: course.units.map(withChapterWork),
})

export const COURSES: LanguageCourseData[] = [spanisch, franzoesisch, englisch, tuerkisch, japanisch].map(expand)

export const COURSE_BY_ID = new Map(COURSES.map((course) => [course.id, course]))

export function courseLessons(course: LanguageCourseData): CourseLessonData[] {
  return course.units.flatMap((unit) => unit.lessons)
}

export function findCourseLesson(course: LanguageCourseData, lessonId: string): CourseLessonData | undefined {
  return courseLessons(course).find((item) => item.id === lessonId)
}

export function courseUnitOf(course: LanguageCourseData, lessonId: string): CourseUnitData | undefined {
  return course.units.find((unit) => unit.lessons.some((entry) => entry.id === lessonId))
}

export function courseLessonCount(course: LanguageCourseData): number {
  return courseLessons(course).length
}
