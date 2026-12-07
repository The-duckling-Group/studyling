import { motion } from 'motion/react'
import { ArrowRight, Check, GraduationCap, Lightbulb, RotateCcw, Star, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { CHAPTER_TEST_PASS, MAX_STARS_PER_LESSON, findCourseLesson } from '../../shared/courses'
import { explainCard, hintFor } from '../../shared/tutor'
import type { CourseCard, CourseLesson } from '../../shared/types'
import { StudyFrame } from '../components/Shell'
import { SpeakButton } from '../components/SpeakButton'
import { TutorPanel } from '../components/Tutor'
import { Button, Spinner } from '../components/ui'
import { api, useCourse, useInvalidate } from '../lib/api'
import { cx } from '../lib/cx'

type ExerciseType = 'definition' | 'term' | 'type'

type Exercise = {
  card: CourseCard
  type: ExerciseType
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
  if (given === target) return true
  return target.length > 4 && (given.includes(target) || target.includes(given))
}

function shuffled<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function buildExercises(lesson: CourseLesson, pool: CourseCard[]): Exercise[] {
  return lesson.cards.map((card, index) => {
    const others = pool.filter((entry) => entry.term !== card.term)
    const shortDefinition = card.definition.split(/\s+/).length <= 3 && !card.definition.includes('(')
    const type: ExerciseType = index % 3 === 2 && shortDefinition ? 'type' : index % 2 === 0 ? 'definition' : 'term'
    if (type === 'type') {
      return {
        card,
        type,
        prompt: card.term,
        question: 'Wie heißt das auf Deutsch?',
        options: [],
        answer: card.definition,
      }
    }
    if (type === 'term') {
      const options = shuffled([card, ...shuffled(others).slice(0, 3)].map((entry) => entry.term))
      return { card, type, prompt: card.definition, question: 'Welcher Begriff passt?', options, answer: card.term }
    }
    const options = shuffled([card, ...shuffled(others).slice(0, 3)].map((entry) => entry.definition))
    return { card, type, prompt: card.term, question: 'Was bedeutet das?', options, answer: card.definition }
  })
}

export function Lesson() {
  const { id, lessonId } = useParams()
  const navigate = useNavigate()
  const invalidate = useInvalidate()
  const { data, isLoading } = useCourse(id)
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [checked, setChecked] = useState(false)
  const [correct, setCorrect] = useState(false)
  const [score, setScore] = useState(0)
  const [finished, setFinished] = useState(false)
  const [stars, setStars] = useState(0)
  const [passed, setPassed] = useState(true)
  const [hint, setHint] = useState(false)
  const [round, setRound] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [startedAt, setStartedAt] = useState(Date.now())
  const savedRef = useRef(false)

  const lesson = data ? findCourseLesson({ ...data.course, units: data.units }, lessonId ?? '') : undefined
  const isTest = lesson?.kind === 'test'
  const isCards = lesson?.kind === 'cards'
  const allCards = useMemo(() => (data ? data.units.flatMap((unit) => unit.lessons.flatMap((entry) => entry.cards)) : []), [data])
  const exercises = useMemo(() => (lesson ? buildExercises(lesson, allCards.length >= 5 ? allCards : lesson.cards) : []), [lesson, allCards, round])
  const exercise = exercises[index] ?? exercises[0]
  const total = exercises.length
  const lessonUnit = data && lesson ? data.units.find((unit) => unit.lessons.some((entry) => entry.id === lesson.id)) : undefined
  const lessons = data ? data.units.flatMap((unit) => unit.lessons) : []
  const nextLesson = lessons[lessons.findIndex((entry) => entry.id === lessonId) + 1]

  useEffect(() => {
    if (!finished || savedRef.current || !id || !lessonId) return
    savedRef.current = true
    const finalScore = score
    api(`/courses/${id}/lessons/${lessonId}/complete`, {
      method: 'POST',
      json: { score: finalScore, total, durationMs: Date.now() - startedAt },
    })
      .then((result) => {
        const payload = result as { stars?: number; passed?: boolean }
        setStars(payload.stars ?? 0)
        setPassed(payload.passed ?? true)
        void invalidate('courses', 'course', 'stats', 'me')
      })
      .catch(() => {
        const ratio = score / Math.max(1, total)
        setStars(ratio >= 0.9 ? 3 : ratio >= 0.7 ? 2 : ratio >= 0.5 ? 1 : 0)
        setPassed(ratio >= CHAPTER_TEST_PASS)
      })
    // Wird genau einmal pro Runde gespeichert.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished])

  if (isLoading || !data) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner />
      </div>
    )
  }

  const lessonProgress = data.progress.find((entry) => entry.lessonId === lessonId)
  if (lessonProgress && !lessonProgress.unlocked) {
    return (
      <div className="mx-auto max-w-[460px] py-20 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-surface-2 text-muted">
          <X className="size-6" />
        </span>
        <h1 className="mt-4 text-[22px] font-bold tracking-[-0.02em]">Diese Lektion ist noch gesperrt</h1>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
          Schließe zuerst die vorherige Lektion ab. Danach schaltet sich diese automatisch frei.
        </p>
        <Button variant="primary" className="mt-5" onClick={() => navigate(`/courses/${data.course.id}`)}>
          Zum Kurs
        </Button>
      </div>
    )
  }

  if (!lesson || !exercise) {
    return (
      <StudyFrame title="Lektion" onExit={() => navigate('/discover')}>
        <div className="m-auto text-center">
          <p className="text-[18px] font-semibold">Diese Lektion gibt es nicht.</p>
          <Button className="mt-4" onClick={() => navigate('/discover')}>
Zum Lernen
          </Button>
        </div>
      </StudyFrame>
    )
  }

  function check(value: string) {
    if (checked) return
    const ok = exercise!.type === 'type' ? accepts(value, exercise!.answer) : value === exercise!.answer
    setPicked(exercise!.type === 'type' ? null : value)
    setTyped(exercise!.type === 'type' ? value : typed)
    setCorrect(ok)
    setChecked(true)
    if (ok) setScore((value) => value + 1)
  }

  function next() {
    if (!checked) {
      if (exercise.type === 'type') {
        if (!typed.trim()) return
        check(typed)
        return
      }
      if (picked === null) return
      check(picked)
      return
    }
    if (index + 1 >= total) {
      setFinished(true)
      return
    }
    setIndex((value) => value + 1)
    setPicked(null)
    setTyped('')
    setChecked(false)
    setCorrect(false)
    setHint(false)
  }

  function restart() {
    savedRef.current = false
    setRound((value) => value + 1)
    setIndex(0)
    setPicked(null)
    setTyped('')
    setChecked(false)
    setCorrect(false)
    setScore(0)
    setStars(0)
    setPassed(true)
    setFinished(false)
    setHint(false)
    setFlipped(false)
    setStartedAt(Date.now())
  }

  const explanation = explainCard(exercise.card, { subject: data.course.language, notes: lesson.notes, cards: lesson.cards })
  const card = lesson.cards[index] ?? lesson.cards[0]!

  /** Karteikarten: umdrehen, abhaken – geschafft, sobald alles durch ist. */
  function rateCard(known: boolean) {
    if (known) setScore((value) => value + 1)
    if (index + 1 >= total) {
      setFinished(true)
      return
    }
    setIndex((value) => value + 1)
    setFlipped(false)
  }

  return (
    <StudyFrame
      title={`${data.course.language} · ${lesson.title}`}
      progress={finished ? 1 : index / total}
      onExit={() => navigate(`/courses/${data.course.id}`)}
      right={<span className="text-[13px] tabular-nums text-muted">{isCards ? `${score} gewusst` : `${score} richtig`}</span>}
    >
      {finished ? (
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="m-auto flex w-full max-w-[520px] flex-col items-center text-center">
          {!(isTest && !passed) && (
            <div className="flex items-center gap-2">
              {Array.from({ length: MAX_STARS_PER_LESSON }).map((_, starIndex) => (
                <motion.span
                  key={starIndex}
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.15 * starIndex, type: 'spring', stiffness: 260, damping: 16 }}
                >
                  <Star className={cx('size-10', starIndex < stars ? 'text-warning' : 'text-raised')} fill="currentColor" />
                </motion.span>
              ))}
            </div>
          )}
          <h1 className="mt-5 text-[28px] font-bold tracking-[-0.02em]">
            {isTest
              ? passed
                ? 'Test bestanden!'
                : 'Test nicht bestanden'
              : isCards
                ? 'Karteikarten geschafft'
                : score === total
                  ? 'Alles richtig!'
                  : 'Lektion geschafft'}
          </h1>
          <p className="mt-2 text-[14.5px] text-muted">
            {score} von {total} {isCards ? 'gewusst' : 'richtig'} · {Math.max(1, Math.round((Date.now() - startedAt) / 1000))} Sekunden
          </p>
          {isTest && !passed && (
            <p className="mt-3 rounded-card bg-danger-soft px-4 py-3 text-[13px] leading-relaxed text-danger">
              Für den Test brauchst du {Math.round(CHAPTER_TEST_PASS * 100)} % richtige Antworten. Das Kapitel wurde zurückgesetzt –
              wiederhole die Lektionen, dann startest du den Test erneut.
            </p>
          )}
          <div className="mt-4 w-full rounded-card bg-surface p-4 text-left shadow-card">
            <p className="flex items-center gap-2 text-[13px] font-semibold">
              <GraduationCap className="size-4 text-accent" />
              Merksätze aus „{lesson.title}“
            </p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {lesson.notes.map((note) => (
                <li key={note} className="text-[12.5px] leading-relaxed text-muted">• {note}</li>
              ))}
            </ul>
          </div>
          {isTest && !passed ? (
            <div className="mt-6 w-full">
              <Button variant="primary" className="w-full" onClick={() => navigate(`/courses/${data.course.id}`)}>
                Kapitel wiederholen
                <ArrowRight />
              </Button>
            </div>
          ) : (
            <>
              <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
                <Button onClick={() => navigate(`/courses/${data.course.id}`)}>Zurück zum Kurs</Button>
                {nextLesson ? (
                  <Button variant="primary" onClick={() => navigate(`/courses/${data.course.id}/lessons/${nextLesson.id}`)}>
                    {isTest ? 'Nächstes Kapitel' : 'Nächste Lektion'}
                    <ArrowRight />
                  </Button>
                ) : (
                  <Button variant="primary" onClick={restart}>
                    <RotateCcw />
                    Nochmal
                  </Button>
                )}
              </div>
              <button type="button" onClick={restart} className="mt-3 text-[12.5px] font-medium text-muted hover:text-fg">
                {isTest ? 'Test wiederholen' : isCards ? 'Karteikarten nochmal' : 'Lektion wiederholen'}
              </button>
            </>
          )}
        </motion.div>
      ) : (
        <div className="flex flex-1 flex-col">
          <div className="flex items-center justify-between gap-3 text-[12px] font-medium text-faint">
            <span>{lessonUnit?.title}</span>
            <span className="tabular-nums">
              {index + 1} / {total}
            </span>
          </div>

          {isCards ? (
            <>
              <div className="mt-4 rounded-[28px] bg-surface p-6 text-center shadow-float sm:p-8">
                <button type="button" onClick={() => setFlipped((value) => !value)} className="flex w-full flex-col items-center gap-3">
                  <span className="text-[11.5px] font-semibold uppercase tracking-wide text-accent">{flipped ? 'Rückseite' : 'Vorderseite'}</span>
                  <span className="text-balance text-[28px] font-bold leading-tight tracking-tight sm:text-[34px]">{card.term}</span>
                  <span className={cx('text-balance text-[18px] leading-snug', flipped ? 'text-fg' : 'text-faint')}>
                    {flipped ? card.definition : 'Tippen zum Umdrehen'}
                  </span>
                </button>
                <div className="mt-4 flex justify-center">
                  <SpeakButton text={card.term} language={data.course.language} label={`„${card.term}“ vorlesen`} />
                </div>
              </div>
              {index === 0 && <p className="mt-3 text-[13px] leading-relaxed text-muted">{lesson.intro}</p>}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[12px] text-faint">{flipped ? 'Weißt du es?' : 'Karte aufdecken, dann abhaken.'}</span>
                {flipped ? (
                  <div className="flex items-center gap-2">
                    <Button onClick={() => rateCard(false)}>Nochmal üben</Button>
                    <Button variant="primary" onClick={() => rateCard(true)} className="min-w-[130px]">
                      {index + 1 >= total ? 'Fertig' : 'Gewusst'}
                      <ArrowRight />
                    </Button>
                  </div>
                ) : (
                  <Button variant="primary" onClick={() => setFlipped(true)} className="min-w-[130px]">
                    Umdrehen
                    <ArrowRight />
                  </Button>
                )}
              </div>
            </>
          ) : (
            <>
          <div className="mt-4 rounded-[28px] bg-surface p-6 shadow-float sm:p-8">
            <p className="text-[11.5px] font-semibold uppercase tracking-wide text-accent">{exercise.question}</p>
            <div className="mt-3 flex items-start gap-3">
              <p className="text-balance text-[26px] font-bold leading-tight tracking-tight sm:text-[32px]">{exercise.prompt}</p>
              {(exercise.type === 'definition' || exercise.type === 'type') && (
                <SpeakButton
                  text={exercise.card.term}
                  language={data.course.language}
                  className="mt-1.5"
                  label={`„${exercise.card.term}“ vorlesen`}
                />
              )}
            </div>
            {index === 0 && <p className="mt-3 text-[13px] leading-relaxed text-muted">{lesson.intro}</p>}
          </div>

          {exercise.type === 'type' ? (
            <div className="mt-4">
              <input
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && next()}
                disabled={checked}
                autoFocus
                placeholder="Antwort eingeben"
                aria-label="Antwort"
                className={cx(
                  'h-14 w-full rounded-control border-2 bg-surface px-4 text-[17px] outline-none transition-colors',
                  checked ? (correct ? 'border-success bg-success-soft' : 'border-danger bg-danger-soft') : 'border-line-strong focus:border-accent',
                )}
              />
              {!checked && <p className="mt-2 text-[12px] text-faint">Tippe die deutsche Bedeutung. Enter prüft.</p>}
            </div>
          ) : (
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {exercise.options.map((option, optionIndex) => {
                const isAnswer = option === exercise.answer
                const isPicked = picked === option
                const state = !checked ? 'idle' : isAnswer ? 'correct' : isPicked ? 'wrong' : 'dim'
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => !checked && setPicked(option)}
                    disabled={checked}
                    className={cx(
                      'flex min-h-[64px] items-center gap-3 rounded-[18px] border-2 bg-surface px-4 py-3 text-left text-[14.5px] leading-snug shadow-card transition-colors',
                      state === 'idle' && (isPicked ? 'border-accent bg-accent-soft/50' : 'border-transparent hover:border-accent/40'),
                      state === 'correct' && 'border-success bg-success-soft',
                      state === 'wrong' && 'border-danger bg-danger-soft',
                      state === 'dim' && 'border-transparent opacity-50',
                    )}
                  >
                    <span className="grid size-6 shrink-0 place-items-center rounded-[8px] bg-surface-2 text-[11.5px] font-semibold text-muted">
                      {state === 'correct' ? <Check className="size-3.5" /> : state === 'wrong' ? <X className="size-3.5" /> : optionIndex + 1}
                    </span>
                    {option}
                  </button>
                )
              })}
            </div>
          )}

          {checked && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cx('mt-4 rounded-card p-4', correct ? 'bg-success-soft' : 'bg-danger-soft')}>
              <p className={cx('text-[13.5px] font-semibold', correct ? 'text-success' : 'text-danger')}>
                {correct ? 'Richtig!' : `Nicht ganz – richtig ist: ${exercise.answer}`}
              </p>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-fg/80">{explanation.intro}</p>
              {explanation.steps[0] && <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{explanation.steps[0]}</p>}
              {explanation.tip && <p className="mt-2 text-[12px] text-warning">Tipp: {explanation.tip}</p>}
            </motion.div>
          )}

          {!checked && hint && (
            <div className="mt-4 rounded-card bg-warning-soft p-3.5">
              <p className="text-[12.5px] text-warning">{hintFor(exercise.card)}</p>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setHint((value) => !value)}
              className="inline-flex h-9 items-center gap-1.5 rounded-control px-3 text-[13px] font-medium text-muted hover:bg-surface-2 hover:text-fg"
            >
              <Lightbulb className="size-4" />
              {hint ? 'Tipp ausblenden' : 'Tipp'}
            </button>
            <Button
              variant="primary"
              onClick={next}
              disabled={!checked && exercise.type === 'type' ? !typed.trim() : !checked && picked === null}
              className="min-w-[130px]"
            >
              {checked ? (index + 1 >= total ? 'Abschließen' : 'Weiter') : 'Prüfen'}
              <ArrowRight />
            </Button>
          </div>

          <Link to={`/courses/${data.course.id}`} className="mt-4 mb-1 self-center text-[12px] text-faint hover:text-muted">
            Lektion verlassen
          </Link>
            </>
          )}
        </div>
      )}

      <TutorPanel cards={lesson.cards} subject={data.course.language} notes={lesson.notes} />
    </StudyFrame>
  )
}
