import { ArrowLeft, BookOpen, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { SpeakButton } from '../components/SpeakButton'
import { EmptyState, Input, PageHeader, Skeleton } from '../components/ui'
import { useCourse } from '../lib/api'

type Entry = { term: string; definition: string }

export function Glossary() {
  const { id } = useParams()
  const { data, isLoading } = useCourse(id)
  const [query, setQuery] = useState('')

  // Jeder Begriff erscheint genau einmal: Lektionen, Wiederholungen und Tests
  // enthalten dieselben Karten, deshalb wird nach Begriff entdoppelt.
  const groups = useMemo(() => {
    if (!data) return []
    const seen = new Set<string>()
    return data.units.map((unit) => {
      const entries: Entry[] = []
      for (const lesson of unit.lessons) {
        for (const card of lesson.cards) {
          const key = card.term.trim().toLowerCase()
          if (!key || seen.has(key)) continue
          seen.add(key)
          entries.push({ term: card.term, definition: card.definition })
        }
      }
      return { id: unit.id, title: unit.title, subtitle: unit.subtitle, entries }
    })
  }, [data])

  const total = groups.reduce((sum, group) => sum + group.entries.length, 0)
  const needle = query.trim().toLowerCase()
  const visible = groups
    .map((group) => ({
      ...group,
      entries: needle
        ? group.entries.filter((entry) => entry.term.toLowerCase().includes(needle) || entry.definition.toLowerCase().includes(needle))
        : group.entries,
    }))
    .filter((group) => group.entries.length > 0)
  const hits = visible.reduce((sum, group) => sum + group.entries.length, 0)

  if (isLoading) {
    return (
      <div className="grid gap-3">
        <Skeleton className="h-14 rounded-card" />
        <Skeleton className="h-10 rounded-control" />
        <Skeleton className="h-[360px] rounded-card" />
      </div>
    )
  }

  if (!data) {
    return (
      <EmptyState
        icon={<BookOpen />}
        title="Diesen Kurs gibt es nicht"
        description="Schau unter Lernen nach den verfügbaren Sprachkursen."
        action={
          <Link to="/discover" className="text-[13.5px] font-medium text-accent hover:underline">
            Zu den Sprachkursen
          </Link>
        }
      />
    )
  }

  const { course } = data

  return (
    <div>
      <Link to={`/courses/${course.id}`} className="inline-flex h-8 items-center gap-1.5 text-[13.5px] text-muted hover:text-fg">
        <ArrowLeft className="size-4" />
        Kurs
      </Link>

      <div className="mt-4">
        <PageHeader
          title={`Glossar · ${course.language}`}
          subtitle={`${total} Begriffe aus ${groups.length} Einheiten${needle ? ` · ${hits} Treffer` : ''}`}
        />
      </div>

      <div className="relative mt-5 max-w-[460px]">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Begriff oder Bedeutung suchen"
          aria-label="Glossar durchsuchen"
          className="pl-9"
        />
      </div>

      <p className="mt-2 text-[12.5px] text-faint">
        Alle Vokabeln aus {course.language} auf einen Blick – mit Lautsprecher zum Anhören.
      </p>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Search />}
          title="Keine Treffer"
          description={`Zu „${query.trim()}“ gibt es keinen Begriff in diesem Kurs.`}
          action={<button type="button" onClick={() => setQuery('')} className="text-[13.5px] font-medium text-accent hover:underline">Suche zurücksetzen</button>}
        />
      ) : (
        <div className="mt-7 flex flex-col gap-7">
          {visible.map((group) => (
            <section key={group.id}>
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div>
                  <h2 className="text-[15.5px] font-semibold leading-tight">{group.title}</h2>
                  <p className="text-[12.5px] text-muted">{group.subtitle}</p>
                </div>
                <span className="text-[12px] font-medium tabular-nums text-faint">{group.entries.length}</span>
              </div>

              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card bg-surface shadow-card">
                {group.entries.map((entry) => (
                  <li key={entry.term} className="flex items-center gap-3 px-4 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-semibold">{entry.term}</span>
                      <span className="mt-0.5 block text-[12.5px] text-muted">{entry.definition}</span>
                    </span>
                    <SpeakButton text={entry.term} language={course.language} size="sm" />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
