import { motion } from 'motion/react'
import { ArrowRight, Check, Clock, RotateCcw, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'

import { explainCard } from '../../shared/tutor'
import type { Card, TestDetail } from '../../shared/types'
import { StudyFrame } from '../components/Shell'
import { TutorPanel } from '../components/Tutor'
import { Button, Spinner } from '../components/ui'
import { api, useDeck, useInvalidate } from '../lib/api'
import { cx } from '../lib/cx'

type QuestionType = 'choice' | 'type'

type Question = {
  card: Card
  type: QuestionType
  prompt: string
  question: string
  options: string[]
  answer: string
}

const clean = (text: string) =>
  text
    .toLowerCase()
    .replace(/[.,!?;:¡¿'"„“”…]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

function accepts(input: string, expected: string): boolean {
  const given = clean(input)
  const target = clean(expected)
  if (!given) return false
  return given === target || (target.length > 4 && (given.includes(target) || target.includes(given)))
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function buildTest(cards: Card[], count: number, mode: string): Question[] {
  const chosen = shuffle(cards).slice(0, Math.max(1, Math.min(count, cards.length)))
  return chosen.map((card, index) => {
    const typedOk = card.term.split(/\s+/).length <= 4 && card.term.length <= 40 && !card.term.includes('?')
    const type: QuestionType = mode === 'getippt' ? (typedOk ? 'type' : 'choice') : mode === 'multiple' ? 'choice' : index % 3 === 2 && typedOk ? 'type' : 'choice'
    if (type === 'type') {
      return { card, type, prompt: card.definition, question: 'Welcher Begriff ist das?', options: [], answer: card.term }
    }
    const others = cards.filter((entry) => entry.id !== card.id)
    if (index % 2 === 0) {
      const options = shuffle([card, ...shuffle(others).slice(0, 3)].map((entry) => entry.definition))
      return { card, type, prompt: card.term, question: 'Was bedeutet das?', options, answer: card.definition }
    }
    const options = shuffle([card, ...shuffle(others).slice(0, 3)].map((entry) => entry.term))
    return { card, type, prompt: card.definition, question: 'Welcher Begriff passt?', options, answer: card.term }
  })
}

export function TestRun() {
  const { deckId } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const invalidate = useInvalidate()
  const { data, isLoading } = useDeck(deckId)
  const requested = Math.max(1, Math.min(50, Number(params.get('n')) || 10))
  const mode = params.get('mode') ?? 'gemischt'
  const [round, setRound] = useState(0)
  const questions = useMemo(() => (data ? buildTest(data.cards, requested, mode) : []), [data, requested, mode, round])
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [answers, setAnswers] = useState<{ answer: string; correct: boolean }[]>([])
  const [result, setResult] = useState<TestDetail | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const startedAt = useRef(Date.now())
  const submitted = useRef(false)

  useEffect(() => {
    if (result) return
    const timer = window.setInterval(() => setElapsed(Date.now() - startedAt.current), 1000)
    return () => window.clearInterval(timer)
  }, [result])

  if (isLoading || !data) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner />
      </div>
    )
  }

  const question = questions[index]

  if (questions.length === 0) {
    return (
      <StudyFrame title="Prüfung" onExit={() => navigate('/tests')}>
        <div className="m-auto text-center">
          <p className="text-[18px] font-semibold">Dieses Set hat keine Karten.</p>
          <Button className="mt-4" onClick={() => navigate(`/decks/${deckId}`)}>
            Zum Set
          </Button>
        </div>
      </StudyFrame>
    )
  }

  async function submitTest(finalAnswers: { answer: string; correct: boolean }[]) {
    if (submitted.current) return
    submitted.current = true
    setSubmitting(true)
    setError('')
    try {
      const detail = await api<TestDetail>('/tests', {
        method: 'POST',
        json: {
          deckId,
          durationMs: Date.now() - startedAt.current,
          results: finalAnswers.map((entry, position) => ({
            cardId: questions[position]?.card.id,
            correct: entry.correct,
            answer: entry.answer,
          })),
        },
      })
      setResult(detail)
      void invalidate('tests', 'decks', 'deck', 'stats', 'me')
    } catch (e) {
      submitted.current = false
      setError(e instanceof Error ? e.message : 'Die Prüfung konnte nicht gespeichert werden.')
    } finally {
      setSubmitting(false)
    }
  }

  function commit(answer: string, correct: boolean) {
    const nextAnswers = [...answers]
    nextAnswers[index] = { answer, correct }
    setAnswers(nextAnswers)
    if (index + 1 >= questions.length) {
      void submitTest(nextAnswers)
      return
    }
    setIndex(index + 1)
    setPicked(null)
    setTyped('')
  }

  function advance() {
    if (!question) return
    if (question.type === 'type') commit(typed, accepts(typed, question.answer))
    else if (picked !== null) commit(picked, picked === question.answer)
  }

  function restart() {
    submitted.current = false
    startedAt.current = Date.now()
    setElapsed(0)
    setRound((value) => value + 1)
    setIndex(0)
    setPicked(null)
    setTyped('')
    setAnswers([])
    setResult(null)
    setError('')
  }

  const time = `${String(Math.floor(elapsed / 60_000)).padStart(2, '0')}:${String(Math.floor((elapsed % 60_000) / 1000)).padStart(2, '0')}`

  if (result) {
    return (
      <StudyFrame
        title={result.title}
        onExit={() => navigate('/tests')}
        right={
          <span className="inline-flex items-center gap-1 text-[12.5px] tabular-nums text-muted">
            <Clock className="size-3.5" />
            {Math.max(1, Math.round(result.durationMs / 1000))} s
          </span>
        }
      >
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="mx-auto flex w-full max-w-[640px] flex-1 flex-col">
          <div className="text-center">
            <p className={cx('text-[52px] font-bold leading-none tracking-tight tabular-nums', result.accuracy >= 80 ? 'text-success' : result.accuracy >= 50 ? 'text-warning' : 'text-danger')}>
              {result.accuracy}%
            </p>
            <p className="mt-2 text-[15px] text-muted">
              {result.score} von {result.total} richtig · {result.title}
            </p>
          </div>

          <div className="mt-6 flex flex-col gap-2">
            {result.questions.map((entry, position) => (
              <div key={`${entry.cardId}-${position}`} className={cx('rounded-card p-3.5 shadow-card', entry.correct ? 'bg-surface' : 'bg-danger-soft')}>
                <div className="flex items-start gap-3">
                  <span className={cx('mt-0.5 grid size-6 shrink-0 place-items-center rounded-[8px]', entry.correct ? 'bg-success-soft text-success' : 'bg-danger text-white')}>
                    {entry.correct ? <Check className="size-3.5" /> : <X className="size-3.5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold">{entry.term}</p>
                    <p className="mt-0.5 text-[12.5px] text-muted">{entry.definition}</p>
                    {!entry.correct && (
                      <div className="mt-1.5">
                        {entry.answer && <p className="text-[12px] text-danger">Deine Antwort: {entry.answer}</p>}
                        <p className="mt-1 text-[12px] leading-relaxed text-fg/70">
                          {explainCard({ term: entry.term, definition: entry.definition }, { cards: data.cards }).intro}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {error && <p className="mt-3 text-center text-[12.5px] text-danger">{error}</p>}

          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <Button onClick={() => navigate('/tests')}>Zu den Prüfungen</Button>
            <Button variant="primary" onClick={restart}>
              <RotateCcw />
              Nochmal
            </Button>
          </div>
        </motion.div>
        <TutorPanel cards={data.cards} subject={data.deck.title} />
      </StudyFrame>
    )
  }

  if (!question) return null

  return (
    <StudyFrame
      title={data.deck.title}
      progress={index / questions.length}
      onExit={() => navigate('/tests')}
      right={
        <span className="inline-flex items-center gap-1 text-[12.5px] tabular-nums text-muted">
          <Clock className="size-3.5" />
          {time}
        </span>
      }
    >
      <div className="flex flex-1 flex-col">
        <div className="flex items-center justify-between text-[12px] font-medium text-faint">
          <span>Prüfung · {questions.length} Fragen</span>
          <span className="tabular-nums">
            {index + 1} / {questions.length}
          </span>
        </div>

        <div className="mt-4 rounded-[28px] bg-surface p-7 shadow-float sm:p-9">
          <p className="text-[11.5px] font-semibold uppercase tracking-wide text-accent">{question.question}</p>
          <p className="mt-3 text-balance text-[24px] font-bold leading-snug tracking-tight sm:text-[30px]">{question.prompt}</p>
        </div>

        {question.type === 'type' ? (
          <div className="mt-4">
            <input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && advance()}
              autoFocus
              placeholder="Antwort eingeben"
              aria-label="Antwort"
              className="h-14 w-full rounded-control border-2 border-line-strong bg-surface px-4 text-[17px] outline-none transition-colors focus:border-accent"
            />
            <p className="mt-2 text-[12px] text-faint">Die Antwort wird erst am Ende geprüft. Enter geht weiter.</p>
          </div>
        ) : (
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {question.options.map((option, optionIndex) => (
              <button
                key={option}
                type="button"
                onClick={() => setPicked(option)}
                className={cx(
                  'flex min-h-[64px] items-center gap-3 rounded-[18px] border-2 px-4 py-3 text-left text-[14.5px] leading-snug shadow-card transition-colors',
                  picked === option ? 'border-accent bg-accent-soft/50' : 'border-transparent bg-surface hover:border-accent/40',
                )}
              >
                <span className={cx('grid size-6 shrink-0 place-items-center rounded-[8px] text-[11.5px] font-semibold', picked === option ? 'bg-accent text-white' : 'bg-surface-2 text-muted')}>
                  {optionIndex + 1}
                </span>
                {option}
              </button>
            ))}
          </div>
        )}

        {error && <p className="mt-3 text-[12.5px] text-danger">{error}</p>}

        <div className="mt-6 flex items-center justify-between">
          <button type="button" onClick={() => commit('', false)} className="text-[12.5px] font-medium text-faint hover:text-muted">
            Frage überspringen
          </button>
          <Button
            variant="primary"
            onClick={advance}
            loading={submitting}
            disabled={question.type === 'type' ? false : picked === null}
            className="min-w-[130px]"
          >
            {index + 1 >= questions.length ? 'Abgeben' : 'Weiter'}
            <ArrowRight />
          </Button>
        </div>
      </div>
      <TutorPanel cards={data.cards} subject={data.deck.title} />
    </StudyFrame>
  )
}
