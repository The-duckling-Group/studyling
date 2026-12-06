import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { Button, PageHeader, useToast } from '../components/ui'
import { cx } from '../lib/cx'

type Phase = 'focus' | 'short' | 'long'

const PHASES: { id: Phase; label: string; minutes: number; note: string }[] = [
  { id: 'focus', label: 'Fokus', minutes: 25, note: 'Eine Sache. Kein Handy.' },
  { id: 'short', label: 'Kurze Pause', minutes: 5, note: 'Aufstehen, Wasser holen.' },
  { id: 'long', label: 'Lange Pause', minutes: 15, note: 'Kurz ganz abschalten.' },
]
const BY_ID = Object.fromEntries(PHASES.map((phase) => [phase.id, phase])) as Record<Phase, (typeof PHASES)[number]>
const ROUNDS_BEFORE_LONG_BREAK = 4
const STORAGE_KEY = 'studyling.focus.v1'
const RADIUS = 132
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

interface Saved {
  phase: Phase
  remaining: number
  endsAt: number | null
  rounds: number
  minutes: number
  day: string
}

function dayKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function fresh(): Saved {
  return { phase: 'focus', remaining: BY_ID.focus.minutes * 60, endsAt: null, rounds: 0, minutes: 0, day: dayKey() }
}

function load(): Saved {
  const base = fresh()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return base
    const saved = JSON.parse(raw) as Partial<Saved>
    if (saved.day !== base.day) return base
    const phase: Phase = saved.phase === 'short' || saved.phase === 'long' ? saved.phase : 'focus'
    const max = BY_ID[phase].minutes * 60
    return {
      phase,
      remaining: typeof saved.remaining === 'number' ? Math.min(max, Math.max(0, Math.round(saved.remaining))) : max,
      endsAt: typeof saved.endsAt === 'number' ? saved.endsAt : null,
      rounds: Number.isFinite(saved.rounds) ? Number(saved.rounds) : 0,
      minutes: Number.isFinite(saved.minutes) ? Number(saved.minutes) : 0,
      day: base.day,
    }
  } catch {
    return base
  }
}

function clock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export function Focus() {
  const [state, setState] = useState<Saved>(load)
  const [phase, remaining, endsAt, rounds, minutes] = [state.phase, state.remaining, state.endsAt, state.rounds, state.minutes]
  const running = endsAt !== null
  const total = BY_ID[phase].minutes * 60
  const ratio = Math.min(1, Math.max(0, 1 - remaining / total))
  const toast = useToast()
  const finished = useRef(false)

  const finish = useCallback(() => {
    if (finished.current) return
    finished.current = true
    setState((prev) => {
      if (prev.phase === 'focus') {
        const nextRounds = prev.rounds + 1
        const nextPhase: Phase = nextRounds % ROUNDS_BEFORE_LONG_BREAK === 0 ? 'long' : 'short'
        return {
          ...prev,
          endsAt: null,
          rounds: nextRounds,
          minutes: prev.minutes + BY_ID.focus.minutes,
          phase: nextPhase,
          remaining: BY_ID[nextPhase].minutes * 60,
        }
      }
      return { ...prev, endsAt: null, phase: 'focus', remaining: BY_ID.focus.minutes * 60 }
    })
    const nextPhase: Phase =
      phase === 'focus' ? ((rounds + 1) % ROUNDS_BEFORE_LONG_BREAK === 0 ? 'long' : 'short') : 'focus'
    toast(nextPhase === 'focus' ? 'Pause vorbei – zurück zum Fokus.' : nextPhase === 'long' ? 'Fokus fertig – lange Pause!' : 'Fokus fertig – kurze Pause!')
  }, [phase, rounds, toast])

  // While the timer runs, the end timestamp is the source of truth; the
  // interval only turns it into a countdown, so reloads and throttled tabs stay
  // accurate.
  useEffect(() => {
    if (endsAt === null) return
    finished.current = false
    const tick = () => {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
      setState((prev) => (prev.endsAt === null ? prev : { ...prev, remaining: left }))
      if (left === 0) finish()
    }
    tick()
    const timer = window.setInterval(tick, 500)
    return () => window.clearInterval(timer)
  }, [endsAt, finish])

  useEffect(() => {
    const sync = () => {
      if (endsAt === null) return
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
      setState((prev) => (prev.endsAt === null ? prev : { ...prev, remaining: left }))
      if (left === 0) finish()
    }
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('focus', sync)
    return () => {
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('focus', sync)
    }
  }, [endsAt, finish])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* storage full or blocked – the timer still works for this visit */
    }
  }, [state])

  useEffect(() => {
    if (endsAt === null) return
    document.title = `${clock(remaining)} · ${BY_ID[phase].label} – studyling`
    return () => {
      document.title = 'studyling'
    }
  }, [endsAt, remaining, phase])

  function start() {
    finished.current = false
    setState((prev) => ({ ...prev, endsAt: Date.now() + prev.remaining * 1000 }))
  }

  function pause() {
    setState((prev) =>
      prev.endsAt === null
        ? prev
        : { ...prev, remaining: Math.max(0, Math.ceil((prev.endsAt - Date.now()) / 1000)), endsAt: null },
    )
  }

  function reset() {
    finished.current = false
    setState((prev) => ({ ...prev, endsAt: null, remaining: BY_ID[prev.phase].minutes * 60 }))
  }

  function skip() {
    finished.current = false
    setState((prev) => {
      const nextPhase: Phase = prev.phase === 'focus' ? 'short' : 'focus'
      return { ...prev, endsAt: null, phase: nextPhase, remaining: BY_ID[nextPhase].minutes * 60 }
    })
  }

  function choosePhase(next: Phase) {
    finished.current = false
    setState((prev) => ({ ...prev, endsAt: null, phase: next, remaining: BY_ID[next].minutes * 60 }))
  }

  const toggle = useCallback(() => {
    finished.current = false
    setState((prev) =>
      prev.endsAt === null
        ? { ...prev, endsAt: Date.now() + prev.remaining * 1000 }
        : { ...prev, remaining: Math.max(0, Math.ceil((prev.endsAt - Date.now()) / 1000)), endsAt: null },
    )
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return
      const target = event.target as HTMLElement | null
      if (target && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(target.tagName)) return
      event.preventDefault()
      toggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle])

  const stroke = phase === 'focus' ? 'var(--color-accent)' : phase === 'short' ? 'var(--color-success)' : 'var(--color-info)'
  const doneToday = rounds % ROUNDS_BEFORE_LONG_BREAK

  return (
    <div className="mx-auto max-w-[820px]">
      <PageHeader title="Fokus" subtitle="Pomodoro: 25 Minuten konzentriert lernen, dann fünf Minuten Pause." />

      <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_280px]">
        <section className="rounded-card bg-surface p-5 shadow-card sm:p-7">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Phase">
            {PHASES.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={phase === item.id}
                onClick={() => choosePhase(item.id)}
                className={cx(
                  'h-8 rounded-tile px-3 text-[12.5px] font-medium transition-colors',
                  phase === item.id ? 'bg-fg text-white' : 'bg-surface-2 text-muted hover:text-fg',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative mx-auto mt-7 grid size-[272px] place-items-center">
            <svg viewBox="0 0 300 300" className="absolute inset-0 size-full -rotate-90" aria-hidden>
              <circle cx="150" cy="150" r={RADIUS} fill="none" strokeWidth="12" className="stroke-raised" />
              <circle
                cx="150"
                cy="150"
                r={RADIUS}
                fill="none"
                strokeWidth="12"
                strokeLinecap="round"
                className="transition-[stroke-dashoffset] duration-500 ease-linear"
                style={{ stroke, strokeDasharray: CIRCUMFERENCE, strokeDashoffset: CIRCUMFERENCE * (1 - ratio) }}
              />
            </svg>
            <div className="text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">{BY_ID[phase].label}</p>
              <p className="mt-1.5 text-[50px] font-bold leading-none tabular-nums tracking-[-0.03em]" role="timer">
                {clock(remaining)}
              </p>
              <p className="mt-2.5 text-[12.5px] text-muted">{BY_ID[phase].note}</p>
            </div>
          </div>

          <div className="mt-7 flex items-center justify-center gap-2">
            <Button variant="ghost" size="icon" onClick={reset} aria-label="Timer zurücksetzen">
              <RotateCcw />
            </Button>
            <Button variant="primary" className="h-11 min-w-[136px] text-[14px]" onClick={running ? pause : start}>
              {running ? <Pause /> : <Play />}
              {running ? 'Pause' : 'Start'}
            </Button>
            <Button variant="ghost" size="icon" onClick={skip} aria-label="Phase überspringen">
              <SkipForward />
            </Button>
          </div>
          <p className="mt-3 text-center text-[11.5px] text-faint">Leertaste startet und pausiert.</p>
        </section>

        <aside className="grid content-start gap-4">
          <section className="rounded-card bg-surface p-5 shadow-card">
            <h2 className="text-[13px] font-semibold text-muted">Heute</h2>
            <p className="mt-3 text-[34px] font-bold leading-none tabular-nums">{rounds}</p>
            <p className="mt-1 text-[12.5px] text-muted">
              {rounds === 1 ? 'Fokus-Runde' : 'Fokus-Runden'} · {minutes} Min. konzentriert
            </p>
            <div className="mt-4 flex items-center gap-1.5" aria-label={`${doneToday} von ${ROUNDS_BEFORE_LONG_BREAK} Runden bis zur langen Pause`}>
              {Array.from({ length: ROUNDS_BEFORE_LONG_BREAK }).map((_, index) => (
                <span key={index} className={cx('h-1.5 flex-1 rounded-full', index < doneToday ? 'bg-accent' : 'bg-raised')} />
              ))}
            </div>
            <p className="mt-2 text-[11.5px] text-faint">Nach {ROUNDS_BEFORE_LONG_BREAK} Runden gibt es eine lange Pause.</p>
          </section>

          <section className="rounded-card bg-accent-soft p-5">
            <h2 className="text-[13px] font-semibold text-accent">So funktioniert's</h2>
            <ol className="mt-2 space-y-1.5 text-[12.5px] leading-relaxed text-muted">
              <li>1. Fokus: 25 Minuten nur eine Sache.</li>
              <li>2. Kurze Pause: 5 Minuten weg vom Bildschirm.</li>
              <li>3. Nach vier Runden: 15 Minuten Pause.</li>
            </ol>
          </section>
        </aside>
      </div>
    </div>
  )
}
