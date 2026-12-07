import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'

import { COURSES } from '../../shared/courses'
import { SpeakButton } from './SpeakButton'

// Vokabeln der normalen Lektionen je Kurs (Wiederholungen und Tests enthalten
// nur Kopien davon und würden manche Wörter doppelt gewichten).
const POOLS = COURSES.map((course) => ({
  course,
  cards: course.units.flatMap((unit) =>
    unit.lessons.filter((lesson) => !lesson.kind).flatMap((lesson) => lesson.cards),
  ),
}))

/** Kalendertag als Zahl seit 1970 (lokale Zeit), damit pro Tag genau ein Wort gilt. */
function dayNumber(date = new Date()): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)
}

/**
 * „Wort des Tages“: aus allen Sprachkursen wird pro Kalendertag genau eine
 * Vokabel gewählt – ohne Zufall, also über Reloads hinweg stabil.
 */
export function WordOfTheDay() {
  // Primzahl-Streuung, damit aufeinanderfolgende Tage weit auseinanderliegen.
  const seed = (dayNumber() * 2_654_435_761) % 4_294_967_296
  const pool = POOLS[seed % POOLS.length]
  if (!pool) return null
  const card = pool.cards[Math.floor(seed / POOLS.length) % pool.cards.length]
  if (!card) return null
  const { course } = pool

  return (
    <section
      aria-label="Wort des Tages"
      className="mt-4 flex flex-col gap-4 rounded-card bg-surface p-5 shadow-card sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11.5px] font-semibold uppercase tracking-wide text-accent">Wort des Tages</span>
          <span className="inline-flex h-6 items-center gap-1.5 rounded-[8px] bg-surface-2 px-2 text-[12px] font-medium text-muted">
            <span aria-hidden>{course.emoji}</span>
            {course.language}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-2.5">
          <p className="truncate text-[22px] font-semibold tracking-[-0.01em]">{card.term}</p>
          <SpeakButton text={card.term} language={course.language} size="sm" />
        </div>
        <p className="mt-0.5 text-[13.5px] text-muted">{card.definition}</p>
      </div>
      <Link
        to={`/courses/${course.id}`}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded-control px-3 text-[13px] font-semibold text-accent transition-colors hover:bg-accent-soft sm:self-auto"
      >
        Im Kurs öffnen
        <ArrowRight className="size-3.5" />
      </Link>
    </section>
  )
}
