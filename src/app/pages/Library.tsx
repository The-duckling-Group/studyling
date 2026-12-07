import { ArrowRight, BookOpen, Plus, Search, Star, Store, Target, Upload } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { DeckCard } from '../components/DeckCard'
import { Button, Dialog, EmptyState, Field, Input, Select, Skeleton, Textarea, useFieldId, useToast } from '../components/ui'
import { api, useApiMutation, useDecks, useMe } from '../lib/api'
import { cx } from '../lib/cx'
import type { Deck } from '../../shared/types'

export function Library() {
  const { data: me } = useMe()
  const { data, isLoading } = useDecks()
  const navigate = useNavigate()
  const toast = useToast()
  const fileInput = useRef<HTMLInputElement>(null)
  const [creating, setCreating] = useState(false)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<'recent' | 'due' | 'mastery' | 'title'>('recent')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const decks = data?.items ?? []
  const due = decks.reduce((n, d) => n + d.dueCount, 0)
  const next = decks.find((d) => d.dueCount > 0) ?? decks[0]
  const first = me?.user.name?.split(' ')[0]
  const hour = new Date().getHours()

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const base = favoritesOnly ? decks.filter((deck) => deck.starred) : decks
    const filtered = needle
      ? base.filter((deck) => deck.title.toLowerCase().includes(needle) || (deck.description ?? '').toLowerCase().includes(needle))
      : base
    if (sort === 'recent') return filtered
    const sorted = [...filtered]
    if (sort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title, 'de'))
    if (sort === 'due') sorted.sort((a, b) => b.dueCount - a.dueCount || b.mastery - a.mastery)
    if (sort === 'mastery') sorted.sort((a, b) => b.mastery - a.mastery)
    return sorted
  }, [decks, query, sort, favoritesOnly])

  const importDeck = useApiMutation(
    (input: { title: string; description: string; cards: { term: string; definition: string }[] }) =>
      api<{ deck: Deck }>('/decks', { method: 'POST', json: input }),
    ['decks', 'me'],
    {
      onSuccess: (result) => {
        toast('Set importiert')
        navigate(`/decks/${result.deck.id}`)
      },
      onError: (error) => toast(error.message, 'danger'),
    },
  )

  async function importFromFile(file: File) {
    try {
      importDeck.mutate(parseDeckFile(await file.text(), file.name))
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Die Datei konnte nicht gelesen werden', 'danger')
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.02em]">
            {hour < 12 ? 'Guten Morgen' : hour < 18 ? 'Guten Tag' : 'Guten Abend'}
            {first ? `, ${first}` : ''}
          </h1>
          <p className="mt-1 text-[14.5px] text-muted">{due > 0 ? `${due} ${due === 1 ? 'Karte ist' : 'Karten sind'} zur Wiederholung fällig` : 'Nichts fällig. Ein guter Tag, um etwas Neues zu lernen.'}</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void importFromFile(file)
              e.target.value = ''
            }}
          />
          <Button onClick={() => fileInput.current?.click()} loading={importDeck.isPending}>
            <Upload />
            Importieren
          </Button>
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus />
            Neues Set
          </Button>
        </div>
      </div>

      {next && (
        <Link
          to={`/decks/${next.id}/learn`}
          className="group mt-8 flex items-center gap-5 rounded-card bg-fg p-5 text-white shadow-float transition-transform hover:-translate-y-0.5 sm:p-6"
        >
          <span className="grid size-14 shrink-0 place-items-center rounded-[18px] text-[20px] font-bold" style={{ background: `linear-gradient(135deg, hsl(${next.hue} 70% 60%), hsl(${next.hue + 30} 70% 48%))` }}>
            {next.title[0]?.toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-white/60">{next.dueCount > 0 ? 'Mach weiter, wo du aufgehört hast' : 'Bleib dran'}</span>
            <span className="mt-0.5 block truncate text-[18px] font-semibold">{next.title}</span>
            <span className="mt-0.5 block text-[13px] text-white/60">
              {next.dueCount > 0 ? `${next.dueCount} Karten fällig` : `${next.cardCount} Karten`}, etwa {Math.max(2, Math.ceil((next.dueCount || next.cardCount) / 5))} Minuten
            </span>
          </span>
          <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-white text-fg transition-transform group-hover:translate-x-0.5">
            <ArrowRight className="size-4" />
          </span>
        </Link>
      )}

      <Link
        to="/marketplace"
        className="mt-3 flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-3 shadow-card transition-colors hover:border-accent/40"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-tile bg-accent-soft text-accent">
          <Store className="size-4" />
        </span>
        <span className="min-w-0 flex-1 text-[13px]">
          <span className="block font-medium">Fertige Lernsets nach Lehrplan</span>
          <span className="block text-muted">Jetzt im Marktplatz unter „Von Studyling“.</span>
        </span>
        <ArrowRight className="size-4 shrink-0 text-faint" />
      </Link>

      {me && <DailyGoal goal={me.goal} cards={me.today.cards} minutes={me.today.minutes} />}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[14px] font-semibold text-muted">Deine Sets</h2>
        {decks.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Bibliothek durchsuchen"
                aria-label="Bibliothek durchsuchen"
                className="w-[210px] pl-9"
              />
            </div>
            <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sortierung" className="w-[170px]">
              <option value="recent">Zuletzt gelernt</option>
              <option value="due">Fällig zuerst</option>
              <option value="mastery">Fortschritt</option>
              <option value="title">Titel A–Z</option>
            </Select>
            <button
              type="button"
              aria-pressed={favoritesOnly}
              onClick={() => setFavoritesOnly((value) => !value)}
              className={cx(
                'inline-flex h-9 items-center gap-1.5 rounded-control border px-3 text-[13px] font-medium transition-colors',
                favoritesOnly ? 'border-warning/40 bg-warning-soft text-warning' : 'border-line-strong bg-surface text-muted hover:text-fg',
              )}
            >
              <Star className="size-4" fill={favoritesOnly ? 'currentColor' : 'none'} />
              Favoriten
            </button>
          </div>
        )}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {isLoading && Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-[168px] rounded-card" />)}
        {visible.map((d, i) => (
          <DeckCard key={d.id} deck={d} index={i} />
        ))}
        {!isLoading && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex h-[168px] flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-line-strong text-muted transition-colors hover:border-accent hover:text-accent"
          >
            <Plus className="size-5" />
            <span className="text-[14px] font-medium">Neues Set</span>
          </button>
        )}
      </div>
      {data && decks.length === 0 && (
        <EmptyState
          icon={<BookOpen />}
          title="Deine Bibliothek ist noch leer"
          description="Erstelle dein erstes Set, importiere eine JSON-Datei oder nimm dir eins im Marktplatz."
        />
      )}
      {decks.length > 0 && visible.length === 0 && (
        <p className="mt-8 text-center text-[13.5px] text-muted">
          {query.trim() ? `Kein Set passt zu „${query}“.` : favoritesOnly ? 'Noch keine Favoriten. Tippe auf den Stern eines Sets.' : 'Kein Set gefunden.'}
        </p>
      )}

      <NewDeckDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  )
}

function DailyGoal({ goal, cards, minutes }: { goal: number; cards: number; minutes: number }) {
  const done = cards >= goal
  const percent = Math.min(100, Math.round((cards / Math.max(1, goal)) * 100))
  return (
    <div className="mt-3 rounded-card bg-surface px-4 py-3 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-2 text-[13px] font-medium">
          <Target className="size-4 text-accent" />
          Tagesziel
        </p>
        <p className="text-[12.5px] tabular-nums text-muted">
          <span className="font-semibold text-fg">{cards}</span> / {goal} Karten
          {minutes > 0 && <span> · {minutes} Min.</span>}
        </p>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised">
        <div className={cx('h-full rounded-full transition-[width] duration-500', done ? 'bg-success' : 'bg-accent')} style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-1.5 text-[11.5px] text-faint">{done ? 'Tagesziel erreicht. Stark!' : `Noch ${goal - cards} Karten bis zum Ziel.`}</p>
    </div>
  )
}

function FieldInput(props: React.ComponentPropsWithoutRef<typeof Input>) {
  const id = useFieldId()
  return <Input id={id} {...props} />
}
function FieldTextarea(props: React.ComponentPropsWithoutRef<typeof Textarea>) {
  const id = useFieldId()
  return <Textarea id={id} {...props} />
}

type ImportedCard = { term: string; definition: string }

/** Reads an exported set JSON (or a bare array of cards) for the library import. */
export function parseDeckFile(text: string, fallbackTitle: string): { title: string; description: string; cards: ImportedCard[] } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('Die Datei ist kein gültiges JSON.')
  }
  const data = Array.isArray(raw) ? { cards: raw } : typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : null
  if (!data) throw new Error('Die Datei ist kein Lernset.')
  const cards = (Array.isArray(data.cards) ? data.cards : [])
    .map((entry) => {
      if (typeof entry !== 'object' || entry === null) return null
      const card = entry as Record<string, unknown>
      const term = typeof card.term === 'string' ? card.term.trim().slice(0, 300) : ''
      const definition = typeof card.definition === 'string' ? card.definition.trim().slice(0, 600) : ''
      return term && definition ? { term, definition } : null
    })
    .filter((card): card is ImportedCard => Boolean(card))
    .slice(0, 500)
  if (cards.length === 0) throw new Error('Die Datei enthält keine Karten.')
  const title = typeof data.title === 'string' && data.title.trim() ? data.title.trim().slice(0, 80) : fallbackTitle.replace(/\.json$/i, '').slice(0, 80) || 'Importiertes Set'
  const description = typeof data.description === 'string' ? data.description.trim().slice(0, 300) : ''
  return { title, description, cards }
}

export function parseCards(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [term, ...rest] = line.split(/\s+[-–—:]\s+|\t/)
      return { term: term.trim(), definition: rest.join(' ').trim() }
    })
    .filter((c) => c.term && c.definition)
}

export function NewDeckDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [cardsText, setCardsText] = useState('')
  const create = useApiMutation(
    () => api<{ deck: Deck }>('/decks', { method: 'POST', json: { title, description, cards: parseCards(cardsText) } }),
    ['decks', 'me'],
    {
      onSuccess: (result) => {
        toast('Set erstellt')
        onClose()
        setTitle('')
        setDescription('')
        setCardsText('')
        navigate(`/decks/${result.deck.id}`)
      },
    },
  )
  const parsed = parseCards(cardsText)

  function submit(e: FormEvent) {
    e.preventDefault()
    create.mutate(undefined)
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Neues Set"
      width={520}
      footer={
        <>
          <Button onClick={onClose}>Abbrechen</Button>
          <Button variant="primary" type="submit" form="new-deck" loading={create.isPending} disabled={!title.trim()}>
            Erstellen{parsed.length > 0 ? ` mit ${parsed.length} Karten` : ''}
          </Button>
        </>
      }
    >
      <form id="new-deck" onSubmit={submit} className="grid gap-4">
        <Field label="Titel">
          <FieldInput required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Spanisch für den Urlaub" />
        </Field>
        <Field label="Beschreibung">
          <FieldInput value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" />
        </Field>
        <Field label="Karten" hint="Eine pro Zeile: Begriff, dann ein Bindestrich, Doppelpunkt oder Tabulator, dann die Definition. Du kannst sie auch später ergänzen.">
          <FieldTextarea value={cardsText} onChange={(e) => setCardsText(e.target.value)} placeholder={'hola - hallo\ngracias - danke'} className="min-h-[120px] font-mono text-[13px]" />
        </Field>
        {create.error && <p className="text-[13px] text-danger">{create.error.message}</p>}
      </form>
    </Dialog>
  )
}
