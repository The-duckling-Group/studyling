import { ArrowRight, Brain, ClipboardCheck, GraduationCap, Layers, Plus, Shuffle, Sparkles, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { CURRICULUM, SEK1_GRADES, SEK1_SUBJECTS, subjectsForSek1 } from '../../shared/curriculum'
import type { SchoolSubject } from '../../shared/curriculum'
import type { CourseSummary } from '../../shared/types'
import { Badge, Button, PageHeader, Skeleton, useToast } from '../components/ui'
import { WordOfTheDay } from '../components/WordOfTheDay'
import { api, useApiMutation, useCatalog, useCourses, useDecks } from '../lib/api'
import { cx } from '../lib/cx'
import { NewDeckDialog } from './Library'

const studyModes = [
  { icon: Layers, title: 'Karteikarten', detail: 'Umdrehen, einsortieren, wiederholen' },
  { icon: Brain, title: 'Lernen', detail: 'Multiple Choice für schwache Karten' },
  { icon: Shuffle, title: 'Zuordnen', detail: 'Begriffe gegen die Uhr paaren' },
  { icon: ClipboardCheck, title: 'Test', detail: 'Prüfung mit Ergebnis und Auswertung' },
  { icon: GraduationCap, title: 'Lernbuddy', detail: 'Fragt nach und erklärt Schritt für Schritt' },
]

export function Discover() {
  const navigate = useNavigate()
  const toast = useToast()
  const { data: courseData, isLoading: coursesLoading } = useCourses()
  const { data: deckData } = useDecks()
  const [grade, setGrade] = useState(6)
  const [subject, setSubject] = useState<SchoolSubject | 'Alle'>('Alle')
  const { data: catalog, isLoading: catalogLoading } = useCatalog(grade)
  const [creating, setCreating] = useState(false)

  const courses = courseData?.items ?? []
  const activeCourse = useMemo(() => {
    const started = courses.filter((course) => course.nextLesson && course.completed > 0)
    return started.sort((a, b) => b.stars - a.stars)[0] ?? courses.find((course) => course.nextLesson) ?? courses[0]
  }, [courses])

  const add = useApiMutation(
    (setId: string) => api<{ deckId: string; alreadyAdded: boolean }>(`/catalog/${setId}`, { method: 'POST' }),
    ['decks', 'catalog'],
    {
      onSuccess: (result) => toast(result.alreadyAdded ? 'Das Set ist schon in deiner Bibliothek' : 'Set hinzugefügt'),
      onError: (error) => toast(error.message, 'danger'),
    },
  )

  const sets = catalog?.items ?? []
  const subjectsHere = SEK1_SUBJECTS.filter((name) => sets.some((set) => set.subject === name))
  const visible = sets.filter((set) => subject === 'Alle' || set.subject === subject)
  const subjects = subjectsForSek1()
  const sek1SetCount = subjects.reduce((sum, entry) => sum + entry.count, 0)
  const deckCount = deckData?.items.length ?? 0

  return (
    <div>
      <PageHeader
        title="Lernen"
        subtitle="Deine Abteile: Sprachkurse, Themen für die Sekundarstufe 1 und eigene Karten – ohne Limits."
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus />
            Eigenes Set
          </Button>
        }
      />

      {activeCourse?.nextLesson && (
        <Link
          to={`/courses/${activeCourse.id}`}
          className="group mt-7 flex items-center gap-4 rounded-card bg-fg p-5 text-white shadow-float transition-transform hover:-translate-y-0.5 sm:p-6"
        >
          <span className="grid size-14 shrink-0 place-items-center rounded-[18px] bg-white/10 text-[26px]">{activeCourse.emoji}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12.5px] text-white/60">Weiterlernen · {activeCourse.nextLesson.unitTitle}</span>
            <span className="mt-0.5 block truncate text-[18px] font-semibold">
              {activeCourse.language}: {activeCourse.nextLesson.title}
            </span>
            <span className="mt-0.5 block text-[13px] text-white/60">
              {activeCourse.completed} von {activeCourse.lessonCount} Lektionen · {activeCourse.stars} von {activeCourse.maxStars} Sternen
            </span>
          </span>
          <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-white text-fg transition-transform group-hover:translate-x-0.5">
            <ArrowRight className="size-4" />
          </span>
        </Link>
      )}

      <WordOfTheDay />

      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-accent" />
            <h2 className="text-[16px] font-semibold tracking-[-0.01em]">Sprachkurse</h2>
          </div>
          <p className="text-[12.5px] text-faint">
            {courses.length === 0 ? 'Fünf Sprachen' : `${courses.length} Sprachen, je ${courses[0]!.lessonCount} Lektionen`} · Schritt für Schritt, beliebig oft wiederholbar
          </p>
        </div>
        <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-muted">
          Jede Sprache besteht aus Einheiten mit Lektionen. Jede Lektion mischt Karten, Auswahlfragen und Tipp-Aufgaben – Sterne sammelst du bei jeder Runde neu.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {coursesLoading && Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-[178px] rounded-card" />)}
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      </section>

      <section className="mt-12 border-t border-line pt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="size-4 text-accent" />
            <h2 className="text-[16px] font-semibold tracking-[-0.01em]">Themen für die Sekundarstufe 1</h2>
          </div>
          <p className="text-[12.5px] text-faint">
            {subjects.filter((entry) => entry.count > 0).length} Fächer · {sek1SetCount} Themen-Sets
          </p>
        </div>
        <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-muted">
          Fertige Karteikarten-Stapel für Klasse 5 bis 10, sortiert nach Fach. Ein Klick legt das Set in deine Bibliothek – dort lernst du es mit allen Modi oder schreibst direkt einen Test.
        </p>

        <div className="scrollbar-none mt-4 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Klassenstufe">
          {SEK1_GRADES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={grade === value}
              onClick={() => {
                setGrade(value)
                setSubject('Alle')
              }}
              className={cx(
                'h-9 shrink-0 rounded-control px-3 text-[13px] font-medium tabular-nums transition-colors',
                grade === value ? 'bg-accent text-white' : 'bg-surface text-muted shadow-card hover:text-fg',
              )}
            >
              Klasse {value}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Fach">
          {(['Alle', ...subjectsHere] as const).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={subject === name}
              onClick={() => setSubject(name)}
              className={cx(
                'h-8 rounded-tile px-3 text-[12.5px] font-medium transition-colors',
                subject === name ? 'bg-fg text-white' : 'bg-surface-2 text-muted hover:text-fg',
              )}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {catalogLoading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[176px] rounded-card" />)}
          {!catalogLoading &&
            visible.map((set) => (
              <article key={set.id} className="flex flex-col rounded-card bg-surface p-4 shadow-card">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="accent">{set.subject}</Badge>
                  <span className="text-[12px] tabular-nums text-faint">{set.cardCount} Karten</span>
                </div>
                <h3 className="mt-3 text-[15px] font-semibold leading-snug">{set.title}</h3>
                <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-muted">{set.description}</p>
                <div className="mt-auto pt-4">
                  {set.addedDeckId ? (
                    <div className="flex items-center justify-between gap-2">
                      <Link to={`/decks/${set.addedDeckId}`} className="inline-flex h-8 items-center gap-1 text-[13px] font-medium text-success hover:underline">
                        In deiner Bibliothek
                        <ArrowRight className="size-3.5" />
                      </Link>
                      <Link to={`/tests/${set.addedDeckId}/run?n=10&mode=gemischt`} className="rounded-tile px-2 py-1 text-[12px] font-medium text-accent hover:bg-accent-soft">
                        Test
                      </Link>
                    </div>
                  ) : (
                    <Button size="sm" className="w-full" onClick={() => add.mutate(set.id)} loading={add.isPending && add.variables === set.id}>
                      <Plus />
                      Hinzufügen
                    </Button>
                  )}
                </div>
              </article>
            ))}
          {!catalogLoading && visible.length === 0 && (
            <p className="col-span-full rounded-card border-2 border-dashed border-line-strong py-10 text-center text-[13.5px] text-muted">
              Für dieses Fach gibt es in Klasse {grade} noch keine Sets – die anderen Klassenstufen haben mehr.
            </p>
          )}
        </div>

        <div className="mt-4 rounded-card bg-surface px-4 py-3 shadow-card">
          <p className="text-[12.5px] font-medium">Alle Fächer der Sekundarstufe 1</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {subjects.map(({ subject: name, count }) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setSubject(name)
                  const nextGrade = SEK1_GRADES.find((g) => CURRICULUM.some((set) => set.grade === g && set.subject === name)) ?? grade
                  setGrade(nextGrade)
                }}
                className={cx(
                  'rounded-tile px-2.5 py-1 text-[11.5px] font-medium transition-colors',
                  count > 0 ? 'bg-surface-2 text-muted hover:text-fg' : 'bg-surface-2/60 text-faint',
                )}
              >
                {name} <span className="tabular-nums text-faint">{count}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-12 border-t border-line pt-8">
        <h2 className="text-[16px] font-semibold tracking-[-0.01em]">Eigene Karten, alle Lernarten</h2>
        <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-muted">
          Du hast {deckCount} {deckCount === 1 ? 'Set' : 'Sets'} in der Bibliothek. Eigene Karten laufen in jedem Modus – ohne Herzen, ohne Energie, ohne Tageslimit.
        </p>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {studyModes.map(({ icon: Icon, title, detail }) => (
            <div key={title} className="rounded-card bg-surface p-4 shadow-card">
              <span className="grid size-9 place-items-center rounded-[12px] bg-accent-soft text-accent">
                <Icon className="size-4" />
              </span>
              <p className="mt-3 text-[14px] font-semibold">{title}</p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{detail}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus />
            Karten selbst erstellen
          </Button>
          <Button onClick={() => navigate('/tests')}>
            <ClipboardCheck />
            Prüfung schreiben
          </Button>
          <Button variant="ghost" onClick={() => navigate('/')}>
            Zur Bibliothek
          </Button>
        </div>
      </section>

      <NewDeckDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  )
}

function CourseCard({ course }: { course: CourseSummary }) {
  const percent = Math.round((course.stars / Math.max(1, course.maxStars)) * 100)
  return (
    <Link
      to={`/courses/${course.id}`}
      className="group flex flex-col rounded-card bg-surface p-4 shadow-card transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-pop"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-[14px] text-[22px]" style={{ background: `hsl(${course.hue} 70% 95%)` }}>
            {course.emoji}
          </span>
          <div>
            <h3 className="text-[15px] font-semibold leading-tight">{course.language}</h3>
            <p className="text-[12px] text-faint">{course.native}</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-[12px] font-medium tabular-nums text-warning">
          <Star className="size-3.5" fill="currentColor" />
          {course.stars}
        </span>
      </div>
      <p className="mt-3 line-clamp-2 text-[12.5px] leading-relaxed text-muted">{course.description}</p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-raised">
        <div className="h-full rounded-full transition-[width]" style={{ width: `${percent}%`, background: `hsl(${course.hue} 70% 55%)` }} />
      </div>
      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
        <span className="text-[12px] text-muted">
          {course.completed}/{course.lessonCount} Lektionen
        </span>
        <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-accent group-hover:underline">
          {course.completed === 0 ? 'Kurs öffnen' : course.nextLesson ? 'Weiterlernen' : 'Wiederholen'}
          <ArrowRight className="size-3.5" />
        </span>
      </div>
    </Link>
  )
}
