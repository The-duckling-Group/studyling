import { ArrowRight, ChevronDown, ClipboardCheck, Clock, Trash2, Trophy } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import type { TestResult } from '../../shared/types'
import { Badge, Button, EmptyState, PageHeader, Select, Skeleton, useToast } from '../components/ui'
import { api, useApiMutation, useTest, useTests } from '../lib/api'
import { cx } from '../lib/cx'
import { relativeTime } from '../lib/format'

const LENGTHS = [10, 20, 30]

export function Tests() {
  const navigate = useNavigate()
  const toast = useToast()
  const { data, isLoading } = useTests()
  const [deckId, setDeckId] = useState<string>('')
  const [length, setLength] = useState(10)
  const [mode, setMode] = useState<'multiple' | 'getippt' | 'gemischt'>('gemischt')

  const decks = data?.decks ?? []
  const selected = decks.find((deck) => deck.id === deckId) ?? decks[0]
  const count = selected ? Math.min(length, selected.cardCount) : 0
  const remove = useApiMutation((id: string) => api(`/tests/${id}`, { method: 'DELETE' }), ['tests'], {
    onSuccess: () => toast('Prüfung gelöscht'),
  })

  return (
    <div>
      <PageHeader title="Prüfungen" subtitle="Schreibe Tests über deine Sets – mit Zeit, Ergebnis und Auswertung." />

      <section className="mt-8 grid gap-3 lg:grid-cols-[1.1fr_1fr]">
        <div className="rounded-card bg-surface p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold">
            <ClipboardCheck className="size-4 text-accent" />
            Neue Prüfung
          </h2>
          {decks.length === 0 ? (
            <div className="mt-3 rounded-card border-2 border-dashed border-line-strong px-4 py-8 text-center">
              <p className="text-[13.5px] text-muted">Für eine Prüfung brauchst du zuerst ein Set mit Karten.</p>
              <Button variant="primary" className="mt-3" onClick={() => navigate('/discover')}>
                Themen entdecken
              </Button>
            </div>
          ) : (
            <div className="mt-4 grid gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium">Set</span>
                <Select value={selected?.id ?? ''} onChange={(event) => setDeckId(event.target.value)} aria-label="Set für die Prüfung">
                  {decks.map((deck) => (
                    <option key={deck.id} value={deck.id}>
                      {deck.title} ({deck.cardCount} Karten)
                    </option>
                  ))}
                </Select>
              </label>

              <div>
                <p className="text-[13px] font-medium">Fragen</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {LENGTHS.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setLength(value)}
                      disabled={!selected || selected.cardCount === 0}
                      className={cx(
                        'h-8 rounded-tile px-3 text-[12.5px] font-medium transition-colors disabled:opacity-40',
                        length === value ? 'bg-fg text-white' : 'bg-surface-2 text-muted hover:text-fg',
                      )}
                    >
                      {value}
                    </button>
                  ))}
                  <span className="inline-flex h-8 items-center px-1 text-[12px] text-faint">
                    {selected ? `max. ${selected.cardCount} · es werden ${count} Fragen` : ''}
                  </span>
                </div>
              </div>

              <div>
                <p className="text-[13px] font-medium">Antworten</p>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['multiple', 'Auswahl'],
                      ['getippt', 'Getippt'],
                      ['gemischt', 'Gemischt'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setMode(value)}
                      className={cx(
                        'h-8 rounded-tile text-[12.5px] font-medium transition-colors',
                        mode === value ? 'bg-accent text-white' : 'bg-surface-2 text-muted hover:text-fg',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <Button
                variant="primary"
                disabled={!selected || count === 0}
                onClick={() => selected && navigate(`/tests/${selected.id}/run?n=${count}&mode=${mode}`)}
              >
                Prüfung starten
                <ArrowRight />
              </Button>
              <p className="text-[11.5px] text-faint">Ohne Zeitlimit beim Lernen – die Uhr läuft nur zur Auswertung mit.</p>
            </div>
          )}
        </div>

        <div className="rounded-card bg-surface p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold">
            <Trophy className="size-4 text-warning" />
            Beste Ergebnisse
          </h2>
          {(data?.items.length ?? 0) === 0 ? (
            <p className="mt-3 rounded-card border-2 border-dashed border-line-strong px-4 py-8 text-center text-[13px] text-muted">
              Noch keine Prüfung geschrieben. Deine Ergebnisse erscheinen hier.
            </p>
          ) : (
            <ol className="mt-3 flex flex-col gap-1.5">
              {[...(data?.items ?? [])]
                .sort((a, b) => b.accuracy - a.accuracy || b.createdAt - a.createdAt)
                .slice(0, 5)
                .map((result, index) => (
                  <li key={result.id} className="flex items-center gap-3 rounded-tile bg-surface-2 px-3 py-2">
                    <span className="grid size-6 shrink-0 place-items-center rounded-[8px] bg-surface text-[11.5px] font-bold text-muted tabular-nums">{index + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium">{result.deckTitle ?? result.title}</span>
                    <span className={cx('text-[12.5px] font-semibold tabular-nums', result.accuracy >= 80 ? 'text-success' : result.accuracy >= 50 ? 'text-warning' : 'text-danger')}>
                      {result.accuracy}%
                    </span>
                  </li>
                ))}
            </ol>
          )}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-[14px] font-semibold text-muted">Deine Prüfungen</h2>
        {isLoading && (
          <div className="mt-3 grid gap-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-16 rounded-card" />
            ))}
          </div>
        )}
        {!isLoading && (data?.items.length ?? 0) === 0 && (
          <EmptyState icon={<ClipboardCheck />} title="Noch keine Prüfung" description="Starte oben deine erste Prüfung – pro Set und pro Themengebiet." />
        )}
        <ul className="mt-3 flex flex-col gap-2">
          {data?.items.map((result) => (
            <HistoryRow key={result.id} result={result} onDelete={() => remove.mutate(result.id)} deleting={remove.isPending && remove.variables === result.id} />
          ))}
        </ul>
      </section>
    </div>
  )
}

function HistoryRow({ result, onDelete, deleting }: { result: TestResult; onDelete: () => void; deleting: boolean }) {
  const [open, setOpen] = useState(false)
  const { data } = useTest(result.id, open)
  return (
    <li className="rounded-card bg-surface shadow-card">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className={cx('grid size-10 shrink-0 place-items-center rounded-tile text-[12px] font-bold tabular-nums', result.accuracy >= 80 ? 'bg-success-soft text-success' : result.accuracy >= 50 ? 'bg-warning-soft text-warning' : 'bg-danger-soft text-danger')}>
          {result.accuracy}%
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-semibold">{result.title}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-faint">
            <span>
              {result.score} von {result.total} richtig
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" />
              {Math.max(1, Math.round(result.durationMs / 60_000))} Min.
            </span>
            <span>{relativeTime(result.createdAt)}</span>
          </p>
        </div>
        <Link to={`/tests/${result.deckId}/run?n=${result.total}&mode=gemischt`} className="hidden text-[12px] font-medium text-accent hover:underline sm:inline">
          Nochmal
        </Link>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-label="Auswertung anzeigen"
          className="grid size-8 place-items-center rounded-tile text-faint hover:bg-surface-2 hover:text-fg"
        >
          <ChevronDown className={cx('size-4 transition-transform', open && 'rotate-180')} />
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={deleting}
          aria-label="Prüfung löschen"
          className="grid size-8 place-items-center rounded-tile text-faint hover:bg-danger-soft hover:text-danger disabled:opacity-50"
        >
          <Trash2 className="size-4" />
        </button>
      </div>
      {open && (
        <div className="border-t border-line px-4 py-3">
          {!data ? (
            <p className="text-[12.5px] text-faint">Auswertung wird geladen …</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {data.questions.map((question, index) => (
                <li key={`${question.cardId}-${index}`} className="flex items-start gap-2.5">
                  <span className={cx('mt-0.5 grid size-5 shrink-0 place-items-center rounded-[6px] text-[10px] font-bold', question.correct ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-medium">{question.term}</p>
                    <p className="text-[12px] text-muted">{question.definition}</p>
                    {!question.correct && question.answer && <p className="mt-0.5 text-[11.5px] text-danger">Deine Antwort: {question.answer}</p>}
                  </div>
                  <Badge tone={question.correct ? 'success' : 'danger'} className="ml-auto shrink-0">
                    {question.correct ? 'richtig' : 'falsch'}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  )
}
