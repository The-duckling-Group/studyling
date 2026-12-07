import { ArrowLeft, ArrowRight, Brain, Check, ClipboardCheck, Copy, Download, Image as ImageIcon, Layers, MoreHorizontal, Pencil, Plus, RotateCcw, Search, Share2, Shuffle, Star, Trash2, X } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { ProgressRing } from '../components/DeckCard'
import { TutorPanel } from '../components/Tutor'
import { Button, ConfirmDialog, Dialog, Field, Input, Menu, Spinner, Textarea, useFieldId, useToast } from '../components/ui'
import { api, uploadCardImage, useApiMutation, useDeck, useMe } from '../lib/api'
import { cx } from '../lib/cx'
import { relativeTime } from '../lib/format'
import { parseCards } from './Library'
import type { Card } from '../../shared/types'

const modes = [
  { key: 'flashcards', label: 'Karteikarten', detail: 'Durchblättern und einsortieren, was du schon kannst', icon: Layers },
  { key: 'learn', label: 'Lernen', detail: 'Multiple Choice, gezielt für schwache Karten', icon: Brain },
  { key: 'match', label: 'Zuordnen', detail: 'Begriffe und Definitionen gegen die Uhr paaren', icon: Shuffle },
] as const

export function Deck() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { data, isLoading } = useDeck(id)
  const { data: me } = useMe()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [editingCard, setEditingCard] = useState<Card | null>(null)

  const remove = useApiMutation(() => api(`/decks/${id}`, { method: 'DELETE' }), ['decks', 'stats', 'me'], { onSuccess: () => navigate('/') })
  const removeCard = useApiMutation((cardId: string) => api(`/decks/${id}/cards/${cardId}`, { method: 'DELETE' }), ['deck', 'decks'])
  const publish = useApiMutation(() => api<{ listing: { id: string } | null }>('/marketplace', { method: 'POST', json: { deckId: id } }), ['marketplace'], {
    onSuccess: () => toast('Im Marktplatz veröffentlicht'),
    onError: (error) => toast(error.message, 'danger'),
  })
  const star = useApiMutation(() => api(`/decks/${id}/star`, { method: 'PUT', json: { starred: !(data?.deck.starred ?? false) } }), ['decks', 'deck'])
  const duplicate = useApiMutation(() => api<{ deck: { id: string } }>(`/decks/${id}/duplicate`, { method: 'POST' }), ['decks', 'me'], {
    onSuccess: (result) => {
      toast('Set kopiert')
      navigate(`/decks/${result.deck.id}`)
    },
    onError: (error) => toast(error.message, 'danger'),
  })
  const resetProgress = useApiMutation(() => api(`/decks/${id}/reset-progress`, { method: 'POST' }), ['deck', 'decks', 'stats', 'me'], {
    onSuccess: () => {
      toast('Fortschritt zurückgesetzt')
      setResetting(false)
    },
    onError: (error) => toast(error.message, 'danger'),
  })
  const imageMutation = useApiMutation((input: { cardId: string; file: File }) => uploadCardImage(id!, input.cardId, input.file), ['deck'], { onSuccess: () => toast('Bild hinzugefügt') })
  const removeImage = useApiMutation((cardId: string) => api(`/decks/${id}/cards/${cardId}/image`, { method: 'DELETE' }), ['deck'])
  const fileInput = useRef<HTMLInputElement>(null)
  const [imageTarget, setImageTarget] = useState<string | null>(null)
  const [cardQuery, setCardQuery] = useState('')

  if (isLoading || !data) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Spinner />
      </div>
    )
  }
  const { deck, cards, sessions } = data
  const weak = cards.filter((c) => c.progress.mastery < 40).length
  const needle = cardQuery.trim().toLowerCase()
  const shownCards = needle ? cards.filter((card) => card.term.toLowerCase().includes(needle) || card.definition.toLowerCase().includes(needle)) : cards

  function exportDeck() {
    const payload = { title: deck.title, description: deck.description ?? '', cards: cards.map((card) => ({ term: card.term, definition: card.definition })) }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${deck.title.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'lernset'}.json`
    link.click()
    URL.revokeObjectURL(url)
    toast('Set exportiert')
  }

  return (
    <div>
      <Link to="/" className="inline-flex h-8 items-center gap-1.5 text-[13.5px] text-muted hover:text-fg">
        <ArrowLeft className="size-4" />
        Bibliothek
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="relative grid place-items-center">
            <ProgressRing value={deck.mastery} size={64} stroke={5} hue={deck.hue} />
            <span className="absolute text-[13px] font-bold tabular-nums">{deck.mastery}%</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[28px] font-bold tracking-[-0.02em]">{deck.title}</h1>
              <button
                type="button"
                aria-label={deck.starred ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'}
                aria-pressed={deck.starred}
                onClick={() => star.mutate(undefined)}
                className={cx(
                  'grid size-8 place-items-center rounded-tile transition-colors',
                  deck.starred ? 'text-warning hover:bg-warning-soft' : 'text-faint hover:bg-surface-2 hover:text-fg',
                )}
              >
                <Star className="size-[18px]" fill={deck.starred ? 'currentColor' : 'none'} />
              </button>
            </div>
            {deck.description && <p className="mt-1 max-w-xl text-[14.5px] text-muted">{deck.description}</p>}
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-faint">
              <span>{deck.cardCount} {deck.cardCount === 1 ? 'Karte' : 'Karten'}</span>
              <span>{deck.mastered} beherrscht</span>
              {weak > 0 && <span className="text-warning">{weak} noch am Lernen</span>}
              {deck.lastStudiedAt && <span>Zuletzt gelernt: {relativeTime(deck.lastStudiedAt)}</span>}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setAdding(true)}>
            <Plus />
            Karten hinzufügen
          </Button>
          <Menu
            trigger={
              <Button size="icon" aria-label="Mehr">
                <MoreHorizontal />
              </Button>
            }
            items={[
              { label: 'Karten bearbeiten', icon: <Pencil />, onSelect: () => navigate(`/decks/${deck.id}/edit`) },
              { label: 'Test schreiben', icon: <ClipboardCheck />, onSelect: () => navigate(`/tests/${deck.id}/run?n=${Math.min(10, deck.cardCount)}&mode=gemischt`) },
              { label: 'Set bearbeiten', icon: <Pencil />, onSelect: () => setEditing(true) },
              { label: deck.starred ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen', icon: <Star />, onSelect: () => star.mutate(undefined) },
              { label: 'Set duplizieren', icon: <Copy />, onSelect: () => duplicate.mutate(undefined) },
              { label: 'Set exportieren', icon: <Download />, onSelect: exportDeck },
              { label: publish.isPending ? 'Wird geteilt …' : 'Im Marktplatz teilen', icon: <Share2 />, onSelect: () => publish.mutate(undefined) },
              { label: 'Fortschritt zurücksetzen', icon: <RotateCcw />, onSelect: () => setResetting(true) },
              { label: 'Set löschen', icon: <Trash2 />, danger: true, onSelect: () => setDeleting(true) },
            ]}
          />
        </div>
      </header>

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {modes.map(({ key, label, detail, icon: Icon }) => {
          const disabled = cards.length < (key === 'match' ? 3 : key === 'learn' ? 4 : 1)
          return (
            <button
              key={key}
              type="button"
              disabled={disabled}
              onClick={() => navigate(`/decks/${deck.id}/${key}`)}
              className="group flex h-[108px] flex-col justify-between rounded-card bg-surface p-4 text-left shadow-card transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-pop disabled:pointer-events-none disabled:opacity-50"
            >
              <span className="grid size-9 place-items-center rounded-[12px] bg-accent-soft text-accent">
                <Icon className="size-4" />
              </span>
              <span>
                <span className="block text-[15px] font-semibold">{label}</span>
                <span className="block text-[12.5px] text-muted">{disabled ? `Braucht mindestens ${key === 'match' ? 3 : 4} Karten` : detail}</span>
              </span>
            </button>
          )
        })}
      </div>

      {deck.dueCount > 0 && (
        <Link
          to={`/decks/${deck.id}/flashcards?filter=due`}
          className="mt-3 flex items-center gap-3 rounded-card bg-accent-soft px-4 py-3 text-accent transition-colors hover:bg-accent/15"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-tile bg-surface text-accent">
            <RotateCcw className="size-4" />
          </span>
          <span className="min-w-0 flex-1 text-[13px]">
            <span className="block font-semibold">{deck.dueCount} {deck.dueCount === 1 ? 'fällige Karte' : 'fällige Karten'} wiederholen</span>
            <span className="block text-accent/70">Nur die Karten, die jetzt dran sind.</span>
          </span>
          <ArrowRight className="size-4 shrink-0" />
        </Link>
      )}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[14px] font-semibold text-muted">Karten</h2>
        <div className="flex flex-wrap items-center gap-3">
          {cards.length > 0 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
              <Input
                value={cardQuery}
                onChange={(e) => setCardQuery(e.target.value)}
                placeholder="Karten durchsuchen"
                aria-label="Karten durchsuchen"
                className="h-8 w-[190px] pl-8 text-[12.5px]"
              />
            </div>
          )}
          <Link to={`/decks/${deck.id}/edit`} className="text-[13px] font-medium text-accent hover:underline">
            Bearbeiten
          </Link>
        </div>
      </div>
      {sessions[0] && (
        <p className="mt-1 text-[13px] text-faint">
          Letzte Einheit: {sessions[0].accuracy}% · {sessions[0].mode === 'flashcards' ? 'Karteikarten' : sessions[0].mode === 'learn' ? 'Lernen' : 'Zuordnen'}
        </p>
      )}
      <ul className="mt-3 flex flex-col gap-2">
        {shownCards.map((card, i) => (
          <li key={card.id} className="group grid grid-cols-[1fr_1fr_auto] items-center gap-4 rounded-card bg-surface px-5 py-3.5 shadow-card">
            <div className="flex items-start gap-4">
              <span className="w-6 shrink-0 pt-0.5 text-[12px] tabular-nums text-faint">{i + 1}</span>
              <div className="min-w-0">
                <p className="text-[15px] font-medium leading-snug">{card.term}</p>
                {card.hasImage && <img src={`/api/decks/${deck.id}/cards/${card.id}/image`} alt="" className="mt-2 h-20 w-28 rounded-[12px] object-cover" />}
              </div>
            </div>
            <p className="border-l border-line pl-4 text-[14.5px] leading-snug text-muted">{card.definition}</p>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                {me?.capabilities.files && (
                  <button
                    type="button"
                    aria-label={card.hasImage ? 'Bild entfernen' : 'Bild hinzufügen'}
                    onClick={() => {
                      if (card.hasImage) removeImage.mutate(card.id)
                      else {
                        setImageTarget(card.id)
                        fileInput.current?.click()
                      }
                    }}
                    className={cx('grid size-8 place-items-center rounded-tile text-faint hover:bg-surface-2 hover:text-fg', card.hasImage && 'text-accent')}
                  >
                    <ImageIcon className="size-4" />
                  </button>
                )}
                <button type="button" aria-label="Karte bearbeiten" onClick={() => setEditingCard(card)} className="grid size-8 place-items-center rounded-tile text-faint hover:bg-surface-2 hover:text-fg">
                  <Pencil className="size-4" />
                </button>
                <button type="button" aria-label="Karte löschen" onClick={() => removeCard.mutate(card.id)} className="grid size-8 place-items-center rounded-tile text-faint hover:bg-surface-2 hover:text-danger">
                  <Trash2 className="size-4" />
                </button>
              </div>
              <span className="w-[88px] text-right"><MasteryPill value={card.progress.mastery} /></span>
            </div>
          </li>
        ))}
        {cards.length === 0 && (
          <li className="rounded-card border-2 border-dashed border-line-strong py-12 text-center">
            <p className="text-[15px] font-medium">Noch keine Karten</p>
            <Button variant="primary" className="mt-4" onClick={() => setAdding(true)}>
              <Plus />
              Karten hinzufügen
            </Button>
          </li>
        )}
        {cards.length > 0 && shownCards.length === 0 && (
          <li className="rounded-card border-2 border-dashed border-line-strong py-10 text-center text-[13.5px] text-muted">Keine Karte passt zu „{cardQuery}“.</li>
        )}
      </ul>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file && imageTarget) imageMutation.mutate({ cardId: imageTarget, file })
          e.target.value = ''
        }}
      />

      <AddCardsDialog open={adding} onClose={() => setAdding(false)} deckId={deck.id} />
      <EditDeckDialog open={editing} onClose={() => setEditing(false)} deckId={deck.id} title={deck.title} description={deck.description ?? ''} />
      <EditCardDialog card={editingCard} deckId={deck.id} onClose={() => setEditingCard(null)} />
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        onConfirm={() => remove.mutate(undefined)}
        loading={remove.isPending}
        title={`Set „${deck.title}" löschen?`}
        description="Alle Karten, Fortschritte und Einheiten werden entfernt."
      />
      <TutorPanel cards={cards} subject={deck.title} />
      <ConfirmDialog
        open={resetting}
        onClose={() => setResetting(false)}
        onConfirm={() => resetProgress.mutate(undefined)}
        loading={resetProgress.isPending}
        title="Fortschritt zurücksetzen?"
        description="Beherrschte Karten und Einheiten dieses Sets werden gelöscht. Die Karten bleiben erhalten."
        confirmLabel="Zurücksetzen"
      />
    </div>
  )
}

export function MasteryPill({ value }: { value: number }) {
  const tone = value >= 80 ? 'bg-success-soft text-success' : value >= 40 ? 'bg-warning-soft text-warning' : value > 0 ? 'bg-danger-soft text-danger' : 'bg-surface-2 text-faint'
  const label = value >= 80 ? 'Beherrscht' : value >= 40 ? 'Am Lernen' : value > 0 ? 'Schwach' : 'Neu'
  return <span className={cx('inline-flex h-6 items-center gap-1 rounded-[8px] px-2 text-[12px] font-medium', tone)}>{value >= 80 && <Check className="size-3" />}{label}</span>
}

function FieldInput(props: React.ComponentPropsWithoutRef<typeof Input>) {
  const id = useFieldId()
  return <Input id={id} {...props} />
}
function FieldTextarea(props: React.ComponentPropsWithoutRef<typeof Textarea>) {
  const id = useFieldId()
  return <Textarea id={id} {...props} />
}

function AddCardsDialog({ open, onClose, deckId }: { open: boolean; onClose: () => void; deckId: string }) {
  const toast = useToast()
  const [rows, setRows] = useState([{ term: '', definition: '' }])
  const [bulk, setBulk] = useState('')
  const [tab, setTab] = useState<'one' | 'bulk'>('one')
  const cards = tab === 'one' ? rows.filter((r) => r.term.trim() && r.definition.trim()) : parseCards(bulk)
  const add = useApiMutation(() => api<{ added: number }>(`/decks/${deckId}/cards`, { method: 'POST', json: { cards } }), ['deck', 'decks'], {
    onSuccess: (r) => {
      toast(`${r.added} ${r.added === 1 ? 'Karte' : 'Karten'} hinzugefügt`)
      setRows([{ term: '', definition: '' }])
      setBulk('')
      onClose()
    },
  })
  function submit(e: FormEvent) {
    e.preventDefault()
    if (cards.length) add.mutate(undefined)
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Karten hinzufügen"
      width={560}
      footer={
        <>
          <Button onClick={onClose}>Abbrechen</Button>
          <Button variant="primary" type="submit" form="add-cards" loading={add.isPending} disabled={cards.length === 0}>
            {cards.length} {cards.length === 1 ? 'Karte' : 'Karten'} hinzufügen
          </Button>
        </>
      }
    >
      <div className="grid h-9 grid-cols-2 rounded-control bg-surface-2 p-1 text-[13px] font-medium">
        {(['one', 'bulk'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={cx('rounded-[10px] transition-colors', tab === t ? 'bg-surface shadow-card' : 'text-muted')}>
            {t === 'one' ? 'Einzeln' : 'Liste einfügen'}
          </button>
        ))}
      </div>
      <form id="add-cards" onSubmit={submit} className="mt-4">
        {tab === 'one' ? (
          <div className="flex flex-col gap-2">
            {rows.map((row, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_36px] gap-2">
                <Input placeholder="Begriff" value={row.term} onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, term: e.target.value } : r)))} />
                <Input placeholder="Definition" value={row.definition} onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, definition: e.target.value } : r)))} />
                <Button size="icon" variant="ghost" aria-label="Zeile entfernen" disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                  <X />
                </Button>
              </div>
            ))}
            <Button variant="ghost" className="self-start" onClick={() => setRows([...rows, { term: '', definition: '' }])}>
              <Plus />
              Weitere Karte
            </Button>
          </div>
        ) : (
          <Field label="Karten" hint="Eine pro Zeile: erst der Begriff, dann Bindestrich, Doppelpunkt oder Tab, dann die Definition.">
            <FieldTextarea value={bulk} onChange={(e) => setBulk(e.target.value)} className="min-h-[180px] font-mono text-[13px]" placeholder={'Fotosynthese - wie Pflanzen aus Licht Nahrung machen\nOsmose - Wasser bewegt sich durch eine Membran'} />
          </Field>
        )}
        {add.error && <p className="mt-3 text-[13px] text-danger">{add.error.message}</p>}
      </form>
    </Dialog>
  )
}

function EditDeckDialog({ open, onClose, deckId, title, description }: { open: boolean; onClose: () => void; deckId: string; title: string; description: string }) {
  const [form, setForm] = useState({ title, description })
  const save = useApiMutation(() => api(`/decks/${deckId}`, { method: 'PATCH', json: form }), ['deck', 'decks'], { onSuccess: onClose })
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Set bearbeiten"
      footer={
        <>
          <Button onClick={onClose}>Abbrechen</Button>
          <Button variant="primary" onClick={() => save.mutate(undefined)} loading={save.isPending} disabled={!form.title.trim()}>
            Speichern
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label="Titel">
          <FieldInput value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="Beschreibung">
          <FieldInput value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      </div>
    </Dialog>
  )
}

function EditCardDialog({ card, deckId, onClose }: { card: Card | null; deckId: string; onClose: () => void }) {
  const [form, setForm] = useState({ term: '', definition: '' })
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  if (card && loadedFor !== card.id) {
    setForm({ term: card.term, definition: card.definition })
    setLoadedFor(card.id)
  }
  const save = useApiMutation(() => api(`/decks/${deckId}/cards/${card?.id}`, { method: 'PATCH', json: form }), ['deck'], { onSuccess: onClose })
  return (
    <Dialog
      open={Boolean(card)}
      onClose={onClose}
      title="Karte bearbeiten"
      footer={
        <>
          <Button onClick={onClose}>Abbrechen</Button>
          <Button variant="primary" onClick={() => save.mutate(undefined)} loading={save.isPending} disabled={!form.term.trim() || !form.definition.trim()}>
            Speichern
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label="Begriff">
          <FieldInput value={form.term} onChange={(e) => setForm({ ...form, term: e.target.value })} />
        </Field>
        <Field label="Definition">
          <FieldTextarea value={form.definition} onChange={(e) => setForm({ ...form, definition: e.target.value })} />
        </Field>
      </div>
    </Dialog>
  )
}
