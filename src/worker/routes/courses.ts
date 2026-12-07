import { Hono } from 'hono'

import { CHAPTER_TEST_PASS, COURSE_BY_ID, COURSES, MAX_STARS_PER_LESSON, courseLessons, courseUnitOf, findCourseLesson } from '../../shared/courses'
import type { CourseDetail, CourseSummary, LessonProgress } from '../../shared/types'
import { privateJson } from '../auth'
import { id, now } from '../db'
import type { AppContext } from '../env'

export const courses = new Hono<AppContext>()

type ProgressRow = { lesson_id: string; stars: number; best_score: number; total: number; completed_at: number | null }

function starsFor(score: number, total: number): number {
  if (total <= 0) return 0
  const ratio = score / total
  if (ratio >= 0.9) return 3
  if (ratio >= 0.7) return 2
  if (ratio >= 0.5) return 1
  return 0
}

const summaryOf = (course: (typeof COURSES)[number], rows: ProgressRow[], next: CourseSummary['nextLesson']): CourseSummary => ({
  id: course.id,
  language: course.language,
  native: course.native,
  emoji: course.emoji,
  hue: course.hue,
  description: course.description,
  unitCount: course.units.length,
  lessonCount: courseLessons(course).length,
  completed: rows.filter((row) => row.completed_at !== null).length,
  stars: rows.reduce((sum, row) => sum + Number(row.stars ?? 0), 0),
  maxStars: courseLessons(course).length * MAX_STARS_PER_LESSON,
  nextLesson: next,
})

courses.get('/', async (c) => {
  const rows = await c
    .get('db')
    .prepare(`SELECT course_id, lesson_id, stars, best_score, total, completed_at FROM lesson_progress WHERE owner_sub = ?`)
    .bind(c.get('user').sub)
    .all<ProgressRow & { course_id: string }>()
  const byCourse = new Map<string, ProgressRow[]>()
  for (const row of rows.results) {
    const list = byCourse.get(row.course_id) ?? []
    list.push(row)
    byCourse.set(row.course_id, list)
  }
  const items = COURSES.map((course) => {
    const progressRows = byCourse.get(course.id) ?? []
    const done = new Set(progressRows.filter((row) => row.completed_at !== null).map((row) => row.lesson_id))
    const nextLesson = courseLessons(course).find((lesson) => !done.has(lesson.id))
    const unit = nextLesson ? course.units.find((entry) => entry.lessons.some((lesson) => lesson.id === nextLesson.id)) : undefined
    return summaryOf(course, progressRows, nextLesson ? { id: nextLesson.id, title: nextLesson.title, unitTitle: unit?.title ?? '' } : null)
  })
  return privateJson(c, { items })
})

courses.get('/:id', async (c) => {
  const course = COURSE_BY_ID.get(c.req.param('id'))
  if (!course) return c.json({ error: 'Unbekannter Sprachkurs.' }, 404)
  const rows = await c
    .get('db')
    .prepare(`SELECT lesson_id, stars, best_score, total, completed_at FROM lesson_progress WHERE owner_sub = ? AND course_id = ?`)
    .bind(c.get('user').sub, course.id)
    .all<ProgressRow>()
  const byLesson = new Map(rows.results.map((row) => [row.lesson_id, row]))

  // Eine Lektion ist frei, sobald die vorherige abgeschlossen ist. So bleibt
  // der Pfad offen, ohne dass irgendetwas blockiert wird, was schon geschafft ist.
  const lessons = courseLessons(course)
  const progress: LessonProgress[] = []
  let previousDone = true
  for (const lesson of lessons) {
    const row = byLesson.get(lesson.id)
    const completed = Boolean(row?.completed_at)
    progress.push({
      lessonId: lesson.id,
      stars: Number(row?.stars ?? 0),
      bestScore: Number(row?.best_score ?? 0),
      total: Number(row?.total ?? 0),
      completed,
      unlocked: previousDone || completed,
      completedAt: row?.completed_at ? Number(row.completed_at) : null,
    })
    previousDone = completed
  }

  const body: CourseDetail = {
    course: {
      id: course.id,
      language: course.language,
      native: course.native,
      emoji: course.emoji,
      hue: course.hue,
      description: course.description,
    },
    units: course.units,
    progress,
    completed: progress.filter((entry) => entry.completed).length,
    lessonCount: lessons.length,
    stars: progress.reduce((sum, entry) => sum + entry.stars, 0),
    maxStars: lessons.length * MAX_STARS_PER_LESSON,
  }
  return privateJson(c, body)
})

courses.post('/:id/lessons/:lessonId/complete', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const course = COURSE_BY_ID.get(c.req.param('id'))
  const lesson = course ? findCourseLesson(course, c.req.param('lessonId')) : undefined
  if (!course || !lesson) return c.json({ error: 'Unbekannte Lektion.' }, 404)

  const input = await c.req
    .json<{ score?: number; total?: number; durationMs?: number }>()
    .catch((): { score?: number; total?: number; durationMs?: number } => ({}))
  // Nur die nächste offene Lektion und bereits geschaffte Lektionen dürfen
  // abgeschlossen werden – der Pfad schaltet sich der Reihe nach frei.
  const beforeRows = await db
    .prepare(`SELECT lesson_id FROM lesson_progress WHERE owner_sub = ? AND course_id = ? AND completed_at IS NOT NULL`)
    .bind(owner, course.id)
    .all<{ lesson_id: string }>()
  const done = new Set(beforeRows.results.map((row) => row.lesson_id))
  const ordered = courseLessons(course)
  const position = ordered.findIndex((entry) => entry.id === lesson.id)
  const unlocked = position <= 0 || done.has(ordered[position - 1]!.id) || done.has(lesson.id)
  if (!unlocked) return c.json({ error: 'Diese Lektion ist noch gesperrt. Schließe zuerst die vorherige Lektion ab.' }, 403)

  const total = Math.max(0, Math.min(200, Math.round(Number(input.total) || 0)))
  const score = Math.max(0, Math.min(total, Math.round(Number(input.score) || 0)))
  const stars = starsFor(score, total)
  // Karteikarten gelten als geschafft, sobald alle Karten einmal dran waren –
  // bei einer Vokabel, die man noch nicht kann, soll das Kapitel nicht hängen.
  const completed = lesson.kind === 'cards' ? total > 0 : stars >= 1
  const t = now()

  // Kapiteltest nicht bestanden: das Kapitel wird zurückgesetzt, damit es
  // wirklich wiederholt werden muss. Erst danach ist der Test wieder frei.
  const unit = courseUnitOf(course, lesson.id)
  if (lesson.kind === 'test' && total > 0 && score / total < CHAPTER_TEST_PASS) {
    if (unit) {
      const chapterIds = unit.lessons.map((entry) => entry.id)
      const placeholders = chapterIds.map(() => '?').join(', ')
      await db
        .prepare(`DELETE FROM lesson_progress WHERE owner_sub = ? AND course_id = ? AND lesson_id IN (${placeholders})`)
        .bind(owner, course.id, ...chapterIds)
        .run()
    }
    return privateJson(c, {
      passed: false,
      resetChapter: true,
      passPercent: Math.round(CHAPTER_TEST_PASS * 100),
      stars: 0,
      score,
      total,
      completed: false,
      nextLesson: null,
    })
  }

  const existing = await db
    .prepare(`SELECT stars, best_score, total, completed_at FROM lesson_progress WHERE owner_sub = ? AND course_id = ? AND lesson_id = ?`)
    .bind(owner, course.id, lesson.id)
    .first<{ stars: number; best_score: number; total: number; completed_at: number | null }>()

  const bestStars = Math.max(Number(existing?.stars ?? 0), stars)
  const bestScore = Math.max(Number(existing?.best_score ?? 0), score)
  const firstCompletion = completed && !existing?.completed_at

  await db
    .prepare(
      `INSERT INTO lesson_progress (owner_sub, course_id, lesson_id, stars, best_score, total, completed_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(owner_sub, course_id, lesson_id) DO UPDATE SET
         stars = excluded.stars,
         best_score = excluded.best_score,
         total = excluded.total,
         completed_at = COALESCE(lesson_progress.completed_at, excluded.completed_at),
         updated_at = excluded.updated_at`,
    )
    .bind(owner, course.id, lesson.id, bestStars, bestScore, total, completed ? t : null, t)
    .run()

  // Die erste volle Runde zählt als Einheit für Serie und Tagesziel; reine
  // Wiederholungen blähen die Statistik nicht auf.
  if (firstCompletion) {
    await db
      .prepare(`INSERT INTO sessions (id, owner_sub, deck_id, mode, score, total, duration_ms, created_at) VALUES (?, ?, ?, 'path', ?, ?, ?, ?)`)
      .bind(id(), owner, `course:${course.id}`, score, total, Math.max(0, Math.round(Number(input.durationMs) || 0)), t)
      .run()
  }

  // Nächste offene Lektion aus dem aktuellen Stand bestimmen.
  if (completed) done.add(lesson.id)
  const nextLesson = courseLessons(course).find((entry) => !done.has(entry.id))
  const nextUnit = nextLesson ? course.units.find((entry) => entry.lessons.some((item) => item.id === nextLesson.id)) : undefined
  return privateJson(c, {
    passed: true,
    resetChapter: false,
    stars: bestStars,
    score,
    total,
    completed: completed || Boolean(existing?.completed_at),
    nextLesson: nextLesson ? { id: nextLesson.id, title: nextLesson.title, unitTitle: nextUnit?.title ?? '' } : null,
  })
})
