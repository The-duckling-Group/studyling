import { ArrowRight, Check, Plus, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { CURRICULUM, GRADES, SUBJECT_ORDER, setsForGrade } from '../../shared/curriculum'
import type { CatalogSet } from '../../shared/types'
import { api, useApiMutation, useCatalog } from '../lib/api'
import { cx } from '../lib/cx'
import { Badge, Button, Skeleton, useToast } from './ui'

export function CurriculumBrowser() {
  const [grade, setGrade] = useState(5)
  const [subject, setSubject] = useState('Alle')
  const { data, isLoading } = useCatalog(grade)
  const toast = useToast()
  const add = useApiMutation(
    (setId: string) => api<{ deckId: string; alreadyAdded: boolean }>(`/catalog/${setId}`, { method: 'POST' }),
    ['decks', 'catalog'],
    {
      onSuccess: (result) =>
        toast(result.alreadyAdded ? 'Das Set ist schon in deiner Bibliothek' : 'Set hinzugefügt'),
    },
  )

  const subjects = ['Alle', ...SUBJECT_ORDER.filter((name) => setsForGrade(grade).some((set) => set.subject === name))]
  const items = (data?.items ?? []).filter((set) => subject === 'Alle' || set.subject === subject)

  function pickGrade(value: number) {
    setGrade(value)
    setSubject('Alle')
  }

  return (
    <section className="mt-12 border-t border-line pt-8">
      <div className="flex flex-wrap items-center gap-2">
        <Sparkles className="size-4 text-accent" />
        <h2 className="text-[16px] font-semibold tracking-[-0.01em]">Von Studyling</h2>
        <Badge tone="accent">Offiziell</Badge>
      </div>
      <p className="mt-1 max-w-xl text-[13.5px] leading-relaxed text-muted">
        Fertige Lernsets nach deutschem Lehrplan, Klasse 1 bis 13 – in einem Klick in deiner Bibliothek.
      </p>

      <div className="scrollbar-none mt-4 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Klassenstufe">
        {GRADES.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={grade === value}
            onClick={() => pickGrade(value)}
            className={cx(
              'h-9 shrink-0 rounded-control px-3 text-[13px] font-medium tabular-nums transition-colors',
              grade === value ? 'bg-accent text-white' : 'bg-surface text-muted shadow-card hover:text-fg',
            )}
          >
            {value}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Fach">
        {subjects.map((name) => (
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
        {isLoading &&
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[176px] rounded-card" />)}
        {!isLoading &&
          items.map((set) => (
            <CatalogCard
              key={set.id}
              set={set}
              busy={add.isPending && add.variables === set.id}
              onAdd={() => add.mutate(set.id)}
            />
          ))}
        {!isLoading && items.length === 0 && (
          <p className="col-span-full rounded-card border-2 border-dashed border-line-strong py-10 text-center text-[13.5px] text-muted">
            Für dieses Fach gibt es in Klasse {grade} noch keine Sets.
          </p>
        )}
      </div>

      {add.error && <p className="mt-3 text-[13px] text-danger">{add.error.message}</p>}
      <p className="mt-3 text-[12px] text-faint">
        {CURRICULUM.length} Lernsets aus Deutsch, Mathematik, Englisch, den Naturwissenschaften und Geschichte.
      </p>
    </section>
  )
}

function CatalogCard({ set, busy, onAdd }: { set: CatalogSet; busy: boolean; onAdd: () => void }) {
  return (
    <article className="flex flex-col rounded-card bg-surface p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <Badge tone="accent">{set.subject}</Badge>
        <span className="text-[12px] tabular-nums text-faint">{set.cardCount} Karten</span>
      </div>
      <h3 className="mt-3 text-[15px] font-semibold leading-snug">{set.title}</h3>
      <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-muted">{set.description}</p>
      <div className="mt-auto pt-4">
        {set.addedDeckId ? (
          <Link
            to={`/decks/${set.addedDeckId}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-tile px-2 text-[13px] font-medium text-success hover:bg-success-soft"
          >
            <Check className="size-4" />
            In deiner Bibliothek
            <ArrowRight className="size-3.5" />
          </Link>
        ) : (
          <Button size="sm" className="w-full" onClick={onAdd} loading={busy} disabled={busy}>
            <Plus />
            Hinzufügen
          </Button>
        )}
      </div>
    </article>
  )
}
