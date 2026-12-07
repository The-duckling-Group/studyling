import { ArrowDown, ArrowLeft, ArrowUp, Image as ImageIcon, Plus, Save, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { Button, Input, Spinner, Textarea, useToast } from '../components/ui'
import { api, useApiMutation, useDeck } from '../lib/api'
import type { Card, Deck as DeckType } from '../../shared/types'

type Row = { key: string; id: string | null; term: string; definition: string; hasImage: boolean }

export function DeckEditor() {
  const { id } = useParams()
  const { data, isLoading } = useDeck(id)
  if (isLoading || !data) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Spinner />
      </div>
    )
  }
  return <EditorForm key={data.deck.id} deck={data.deck} cards={data.cards} />
}

function EditorForm({ deck, cards }: { deck: DeckType; cards: Card[] }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [rows, setRows] = useState<Row[]>(() =>
    cards.map((card) => ({ key: card.id, id: card.id, term: card.term, definition: card.definition, hasImage: card.hasImage })),
  )
  const [focusKey, setFocusKey] = useState<string | null>(null)

  const valid = rows.filter((row) => row.term.trim() && row.definition.trim())
  const incomplete = rows.filter((row) => Boolean(row.term.trim()) !== Boolean(row.definition.trim()))

  const save = useApiMutation(
    () =>
      api<{ cardCount: number }>(`/decks/${deck.id}/cards`, {
        method: 'PUT',
        json: { cards: valid.map((row) => ({ id: row.id, term: row.term, definition: row.definition })) },
      }),
    ['deck', 'decks', 'stats', 'me'],
    {
      onSuccess: () => {
        toast('Karten gespeichert')
        navigate(`/decks/${deck.id}`)
      },
      onError: (error) => toast(error.message, 'danger'),
    },
  )

  function update(key: string, patch: Partial<Row>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }

  function move(index: number, delta: number) {
    setRows((current) => {
      const target = index + delta
      if (target < 0 || target >= current.length) return current
      const next = [...current]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  function addRow() {
    const key = crypto.randomUUID()
    setRows((current) => [...current, { key, id: null, term: '', definition: '', hasImage: false }])
    setFocusKey(key)
  }

  return (
    <div className="pb-20">
      <Link to={`/decks/${deck.id}`} className="inline-flex h-8 items-center gap-1.5 text-[13.5px] text-muted hover:text-fg">
        <ArrowLeft className="size-4" />
        Zurück zum Set
      </Link>

      <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.02em]">Karten bearbeiten</h1>
          <p className="mt-1 text-[14px] text-muted">{deck.title}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => navigate(`/decks/${deck.id}`)}>Abbrechen</Button>
          <Button variant="primary" onClick={() => save.mutate(undefined)} loading={save.isPending} disabled={incomplete.length > 0}>
            <Save />
            {valid.length} {valid.length === 1 ? 'Karte' : 'Karten'} speichern
          </Button>
        </div>
      </header>

      <p className="mt-2 text-[12.5px] text-faint">
        {rows.length} {rows.length === 1 ? 'Zeile' : 'Zeilen'} · Reihenfolge mit den Pfeilen ändern, leere Zeilen werden beim Speichern ignoriert.
      </p>
      {incomplete.length > 0 && (
        <p className="mt-1 text-[12.5px] text-warning">
          {incomplete.length} {incomplete.length === 1 ? 'Zeile braucht' : 'Zeilen brauchen'} Begriff und Definition.
        </p>
      )}

      <ul className="mt-5 flex flex-col gap-2">
        {rows.map((row, index) => (
          <li key={row.key} className="rounded-card bg-surface p-3 shadow-card sm:p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <span className="w-6 shrink-0 pt-2 text-[12px] tabular-nums text-faint sm:text-right">{index + 1}</span>
              <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                <Input
                  value={row.term}
                  onChange={(e) => update(row.key, { term: e.target.value })}
                  placeholder="Begriff"
                  aria-label={`Begriff von Karte ${index + 1}`}
                  autoFocus={row.key === focusKey}
                />
                <Textarea
                  value={row.definition}
                  onChange={(e) => update(row.key, { definition: e.target.value })}
                  placeholder="Definition"
                  aria-label={`Definition von Karte ${index + 1}`}
                  rows={1}
                  className="min-h-[38px] py-2"
                />
              </div>
              <div className="flex shrink-0 items-center gap-0.5 self-end sm:self-start">
                {row.hasImage && <ImageIcon className="mr-1 size-3.5 text-accent" aria-label="Karte hat ein Bild" />}
                <button
                  type="button"
                  aria-label="Nach oben"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  className="grid size-8 place-items-center rounded-tile text-faint transition-colors hover:bg-surface-2 hover:text-fg disabled:pointer-events-none disabled:opacity-30"
                >
                  <ArrowUp className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label="Nach unten"
                  disabled={index === rows.length - 1}
                  onClick={() => move(index, 1)}
                  className="grid size-8 place-items-center rounded-tile text-faint transition-colors hover:bg-surface-2 hover:text-fg disabled:pointer-events-none disabled:opacity-30"
                >
                  <ArrowDown className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label="Karte entfernen"
                  onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
                  className="grid size-8 place-items-center rounded-tile text-faint transition-colors hover:bg-surface-2 hover:text-danger"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={addRow}
        className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-card border-2 border-dashed border-line-strong text-[13.5px] font-medium text-muted transition-colors hover:border-accent hover:text-accent"
      >
        <Plus className="size-4" />
        Karte hinzufügen
      </button>

      {rows.length === 0 && (
        <p className="mt-2 text-center text-[12.5px] text-faint">Beim Speichern bleibt das Set ohne Karten zurück.</p>
      )}
    </div>
  )
}
