import { useQueries } from '@tanstack/react-query'
import { ArrowRight, BookOpen, GraduationCap, Layers, Search as SearchIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router'

import type { CatalogSet } from '../../shared/types'
import { api, useCourses, useDecks } from '../lib/api'
import { cx } from '../lib/cx'
import { Dialog, Input } from './ui'

const GRADES = [5, 6, 7, 8, 9, 10]
const MAX_PER_GROUP = 6

/** Header-Button, der die globale Suche öffnet (auch mit Strg/Cmd+K). */
export function SearchButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Suche öffnen"
        className={cx(
          'inline-flex h-9 items-center gap-1.5 rounded-control px-2.5 text-muted transition-colors hover:bg-surface-2 hover:text-fg',
          className,
        )}
      >
        <SearchIcon className="size-4" />
        <span className="hidden text-[13.5px] sm:inline">Suchen</span>
        <kbd className="hidden rounded-[6px] bg-surface-2 px-1.5 py-0.5 text-[11px] font-medium text-faint sm:inline">⌘K</kbd>
      </button>
      <SearchDialog open={open} onClose={() => setOpen(false)} />
    </>
  )
}

function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const { data: deckData } = useDecks()
  const { data: courseData } = useCourses()
  const catalogs = useQueries({
    queries: GRADES.map((grade) => ({
      queryKey: ['catalog', grade],
      queryFn: () => api<{ grade: number; items: CatalogSet[] }>(`/catalog?grade=${grade}`),
    })),
  })

  useEffect(() => {
    if (open) setQuery('')
  }, [open])

  const catalogSets = useMemo(() => {
    const seen = new Set<string>()
    const items: CatalogSet[] = []
    for (const result of catalogs) {
      for (const item of result.data?.items ?? []) {
        if (seen.has(item.id)) continue
        seen.add(item.id)
        items.push(item)
      }
    }
    return items
  }, [catalogs])

  const needle = query.trim().toLowerCase()
  const matches = (...values: (string | number | null | undefined)[]) =>
    !needle || values.some((value) => String(value ?? '').toLowerCase().includes(needle))

  const courses = (courseData?.items ?? []).filter((course) => matches(course.language, course.native, course.description))
  const decks = (deckData?.items ?? []).filter((deck) => matches(deck.title, deck.description))
  const sets = catalogSets.filter((set) => matches(set.title, set.subject, set.description, `Klasse ${set.grade}`))

  const total = courses.length + decks.length + sets.length

  const go = (path: string) => {
    onClose()
    navigate(path)
  }

  // Portal an <body>: der Header filtert den Hintergrund (backdrop-blur) und
  // würde ein fixed-Overlay sonst auf seine eigene Höhe zusammenschieben.
  return createPortal(
    <Dialog open={open} onClose={onClose} title="Suchen" description="Kurse, eigene Sets und Themen der Sekundarstufe 1." width={560}>
      <Input
        autoFocus
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          const first = [
            courses[0] ? `/courses/${courses[0].id}` : null,
            decks[0] ? `/decks/${decks[0].id}` : null,
            sets[0] ? (sets[0].addedDeckId ? `/decks/${sets[0].addedDeckId}` : '/discover') : null,
          ].find(Boolean)
          if (first) go(first)
        }}
        placeholder="Wonach suchst du?"
        aria-label="Suche"
      />

      <div className="mt-4 flex flex-col gap-5">
        {needle && total === 0 && (
          <p className="rounded-card border-2 border-dashed border-line-strong py-10 text-center text-[13.5px] text-muted">
            Nichts gefunden für „{query.trim()}“.
          </p>
        )}

        {!needle && (
          <div className="rounded-card bg-surface-2 p-3.5 text-[12.5px] leading-relaxed text-muted">
            Tippe einen Begriff ein – du durchsuchst deine {deckData?.items.length ?? 0} eigenen Sets, alle Sprachkurse und{' '}
            {catalogSets.length} Themen-Sets aus Klasse 5 bis 10. Mit Enter öffnest du den ersten Treffer.
          </div>
        )}

        <Group title="Sprachkurse" icon={<BookOpen className="size-4" />} count={courses.length}>
          {courses.slice(0, MAX_PER_GROUP).map((course) => (
            <Row
              key={course.id}
              icon={<span className="text-[17px]">{course.emoji}</span>}
              title={course.language}
              meta={`${course.native} · ${course.completed}/${course.lessonCount} Lektionen`}
              onClick={() => go(`/courses/${course.id}`)}
            />
          ))}
        </Group>

        <Group title="Eigene Sets" icon={<Layers className="size-4" />} count={decks.length}>
          {decks.slice(0, MAX_PER_GROUP).map((deck) => (
            <Row
              key={deck.id}
              icon={
                <span className="grid size-7 place-items-center rounded-[9px] text-[12px] font-semibold" style={{ background: `hsl(${deck.hue} 70% 95%)`, color: `hsl(${deck.hue} 55% 38%)` }}>
                  {deck.cardCount}
                </span>
              }
              title={deck.title}
              meta={`${deck.cardCount} Karten${deck.mastered > 0 ? ` · ${deck.mastered} gemeistert` : ''}`}
              onClick={() => go(`/decks/${deck.id}`)}
            />
          ))}
        </Group>

        <Group title="Sekundarstufe 1" icon={<GraduationCap className="size-4" />} count={sets.length}>
          {sets.slice(0, MAX_PER_GROUP).map((set) => (
            <Row
              key={set.id}
              icon={
                <span className="grid size-7 place-items-center rounded-[9px] bg-accent-soft text-[11px] font-semibold tabular-nums text-accent">
                  {set.grade}
                </span>
              }
              title={set.title}
              meta={`${set.subject} · ${set.cardCount} Karten${set.addedDeckId ? ' · in deiner Bibliothek' : ''}`}
              onClick={() => go(set.addedDeckId ? `/decks/${set.addedDeckId}` : '/discover')}
            />
          ))}
        </Group>
      </div>
    </Dialog>,
    document.body,
  )
}

function Group({ title, icon, count, children }: { title: string; icon: React.ReactNode; count: number; children: React.ReactNode }) {
  if (count === 0) return null
  return (
    <section>
      <div className="flex items-center gap-2 px-1 pb-1.5 text-[12px] font-semibold uppercase tracking-wide text-faint">
        {icon}
        {title}
        <span className="ml-auto tabular-nums">{count}</span>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-card bg-surface-2/60">{children}</ul>
    </section>
  )
}

function Row({ icon, title, meta, onClick }: { icon: React.ReactNode; title: string; meta: string; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="group flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-surface-2">
        <span className="grid size-7 shrink-0 place-items-center">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-medium">{title}</span>
          <span className="block truncate text-[12px] text-faint">{meta}</span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5" />
      </button>
    </li>
  )
}
