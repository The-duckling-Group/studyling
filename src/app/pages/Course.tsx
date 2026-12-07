import { ArrowLeft, ArrowRight, BookOpen, Check, ClipboardCheck, Layers, Lock, RotateCcw, Star } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'

import { CHAPTER_TEST_PASS, MAX_STARS_PER_LESSON } from '../../shared/courses'
import { Button, Skeleton } from '../components/ui'
import { useCourse } from '../lib/api'
import { cx } from '../lib/cx'

export function Course() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data, isLoading } = useCourse(id)

  if (isLoading || !data) {
    return (
      <div className="grid gap-3">
        <Skeleton className="h-24 rounded-card" />
        <Skeleton className="h-[420px] rounded-card" />
      </div>
    )
  }

  const { course, units, progress } = data
  const byLesson = new Map(progress.map((entry) => [entry.lessonId, entry]))
  const allLessons = units.flatMap((unit) => unit.lessons)
  const next = allLessons.find((lesson) => {
    const entry = byLesson.get(lesson.id)
    return entry?.unlocked && !entry.completed
  }) ?? allLessons.find((lesson) => !byLesson.get(lesson.id)?.completed) ?? allLessons[0]
  const percent = Math.round((data.completed / Math.max(1, data.lessonCount)) * 100)

  return (
    <div>
      <Link to="/discover" className="inline-flex h-8 items-center gap-1.5 text-[13.5px] text-muted hover:text-fg">
        <ArrowLeft className="size-4" />
        Lernen
      </Link>

      <header className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="grid size-16 place-items-center rounded-[20px] text-[32px]" style={{ background: `hsl(${course.hue} 70% 95%)` }}>
            {course.emoji}
          </span>
          <div>
            <h1 className="text-[28px] font-bold tracking-[-0.02em]">{course.language}</h1>
            <p className="text-[13px] text-muted">{course.native} · {course.description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to={`/courses/${course.id}/glossar`}
            className="inline-flex h-9 items-center gap-1.5 rounded-control bg-surface px-3 text-[13px] font-medium text-muted shadow-card transition-colors hover:text-fg"
          >
            <BookOpen className="size-4" />
            Glossar
          </Link>
          <span className="inline-flex h-9 items-center gap-1.5 rounded-control bg-warning-soft px-3 text-[13px] font-semibold text-warning">
            <Star className="size-4" fill="currentColor" />
            {data.stars} / {data.maxStars}
          </span>
          <Button variant="primary" onClick={() => next && navigate(`/courses/${course.id}/lessons/${next.id}`)}>
            {data.completed === data.lessonCount ? 'Wiederholen' : 'Weiterlernen'}
            <ArrowRight />
          </Button>
        </div>
      </header>

      <div className="mt-5 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-raised">
          <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${percent}%`, background: `hsl(${course.hue} 70% 55%)` }} />
        </div>
        <span className="shrink-0 text-[12.5px] tabular-nums text-muted">
          {data.completed} / {data.lessonCount} Lektionen
        </span>
      </div>

      <p className="mt-2 text-[12.5px] text-faint">
        Jedes Kapitel hat denselben Aufbau: erst Karteikarten zum Thema, dann drei Lektionen, am Ende Wiederholung und Test. Alles schaltet sich der Reihe
        nach frei; den Test musst du mit mindestens {Math.round(CHAPTER_TEST_PASS * 100)} % bestehen, sonst beginnt das Kapitel von vorn.
      </p>

      <div className="mt-8 flex flex-col gap-7">
        {units.map((unit, unitIndex) => {
          const done = unit.lessons.filter((lesson) => byLesson.get(lesson.id)?.completed).length
          return (
            <section key={unit.id}>
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-3">
                  <span
                    className="grid size-8 shrink-0 place-items-center rounded-tile text-[12.5px] font-semibold tabular-nums"
                    style={{ background: `hsl(${course.hue} 70% 95%)`, color: `hsl(${course.hue} 55% 32%)` }}
                  >
                    {unitIndex + 1}
                  </span>
                  <div>
                    <h2 className="text-[15.5px] font-semibold leading-tight">{unit.title}</h2>
                    <p className="text-[12.5px] text-muted">{unit.subtitle}</p>
                  </div>
                </div>
                <span className="text-[12px] font-medium tabular-nums text-faint">
                  {done} / {unit.lessons.length}
                </span>
              </div>

              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card bg-surface shadow-card">
                {unit.lessons.map((lesson, index) => {
                  const entry = byLesson.get(lesson.id)
                  const completed = Boolean(entry?.completed)
                  const unlocked = Boolean(entry?.unlocked)
                  const recommended = next?.id === lesson.id
                  const kind = lesson.kind ?? 'lesson'
                  const lessonNumber =
                    unit.lessons.filter((entry) => (entry.kind ?? 'lesson') === 'lesson').findIndex((entry) => entry.id === lesson.id) + 1
                  const row = (
                    <>
                      <span
                        className={cx(
                          'grid size-9 shrink-0 place-items-center rounded-full text-[12.5px] font-semibold tabular-nums',
                          completed
                            ? 'bg-success text-white'
                            : !unlocked
                              ? 'bg-raised text-faint'
                              : kind === 'test'
                                ? 'bg-warning-soft text-warning'
                                : 'bg-accent-soft text-accent',
                        )}
                      >
                        {completed ? (
                          <Check className="size-4" />
                        ) : !unlocked ? (
                          <Lock className="size-3.5" />
                        ) : kind === 'cards' ? (
                          <Layers className="size-4" />
                        ) : kind === 'review' ? (
                          <RotateCcw className="size-4" />
                        ) : kind === 'test' ? (
                          <ClipboardCheck className="size-4" />
                        ) : (
                          lessonNumber || index + 1
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cx('block truncate text-[14px] font-semibold', !unlocked && 'text-muted')}>{lesson.title}</span>
                        <span className={cx('mt-0.5 block text-[11.5px]', recommended ? 'font-medium text-accent' : 'text-faint')}>
                          {completed
                            ? kind === 'test'
                              ? 'Test bestanden'
                              : kind === 'review'
                                ? 'Wiederholung geschafft'
                                : kind === 'cards'
                                  ? 'Karteikarten durchgeblättert'
                                  : 'geschafft'
                            : !unlocked
                              ? 'gesperrt'
                              : kind === 'test'
                                ? `Test · ab ${Math.round(CHAPTER_TEST_PASS * 100)} % · ${lesson.cards.length} Karten`
                                : kind === 'review'
                                  ? `Wiederholung · ${lesson.cards.length} Karten`
                                  : kind === 'cards'
                                    ? `Karteikarten · ${lesson.cards.length} Begriffe`
                                    : recommended
                                      ? 'jetzt lernen'
                                      : `${lesson.cards.length} Karten`}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-0.5">
                        {Array.from({ length: MAX_STARS_PER_LESSON }).map((_, starIndex) => (
                          <Star
                            key={starIndex}
                            className={cx('size-3.5', starIndex < (entry?.stars ?? 0) ? 'text-warning' : 'text-raised')}
                            fill="currentColor"
                          />
                        ))}
                      </span>
                      {unlocked && <ArrowRight className="size-4 shrink-0 text-faint" />}
                    </>
                  )
                  return (
                    <li key={lesson.id}>
                      {unlocked ? (
                        <Link
                          to={`/courses/${course.id}/lessons/${lesson.id}`}
                          className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2"
                        >
                          {row}
                        </Link>
                      ) : (
                        <div className="flex cursor-not-allowed items-center gap-3 px-4 py-3 opacity-70" aria-disabled>
                          {row}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}
