import { Hono } from 'hono'

import type { TestDetail, TestQuestionReview, TestResult } from '../../shared/types'
import { privateJson } from '../auth'
import { id, now } from '../db'
import type { AppContext } from '../env'

export const tests = new Hono<AppContext>()

type QuestionInput = { cardId?: string; correct?: boolean; answer?: string }
type QuestionRow = { id: string; term: string; definition: string }

const selectTest = `SELECT t.*, d.title AS deck_title FROM test_results t LEFT JOIN decks d ON d.id = t.deck_id`

function mapTest(row: Record<string, unknown>): TestResult {
  const total = Number(row.total)
  const score = Number(row.score)
  return {
    id: row.id as string,
    deckId: row.deck_id as string,
    deckTitle: (row.deck_title as string | null) ?? null,
    title: row.title as string,
    score,
    total,
    accuracy: total ? Math.round((score / total) * 100) : 0,
    durationMs: Number(row.duration_ms ?? 0),
    createdAt: Number(row.created_at),
  }
}

tests.get('/', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const [history, decks] = await Promise.all([
    db.prepare(`${selectTest} WHERE t.owner_sub = ? ORDER BY t.created_at DESC LIMIT 30`).bind(owner).all(),
    db
      .prepare(
        `SELECT d.id, d.title, d.hue, (SELECT COUNT(*) FROM cards c WHERE c.deck_id = d.id AND c.owner_sub = d.owner_sub) AS card_count
         FROM decks d WHERE d.owner_sub = ? ORDER BY COALESCE(d.last_studied_at, d.updated_at) DESC`,
      )
      .bind(owner)
      .all<{ id: string; title: string; hue: number; card_count: number }>(),
  ])
  return privateJson(c, {
    items: (history.results as Record<string, unknown>[]).map(mapTest),
    decks: decks.results.map((deck) => ({ id: deck.id, title: deck.title, hue: Number(deck.hue), cardCount: Number(deck.card_count) })),
  })
})

tests.get('/:id', async (c) => {
  const row = await c
    .get('db')
    .prepare(`${selectTest} WHERE t.owner_sub = ? AND t.id = ?`)
    .bind(c.get('user').sub, c.req.param('id'))
    .first<Record<string, unknown>>()
  if (!row) return c.json({ error: 'Not found.' }, 404)
  let questions: TestQuestionReview[] = []
  try {
    questions = JSON.parse(String(row.questions)) as TestQuestionReview[]
  } catch {
    questions = []
  }
  const body: TestDetail = { ...mapTest(row), questions }
  return privateJson(c, body)
})

tests.post('/', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const input = await c.req
    .json<{ deckId?: string; results?: QuestionInput[]; durationMs?: number; title?: string }>()
    .catch((): { deckId?: string; results?: QuestionInput[]; durationMs?: number; title?: string } => ({}))
  const deckId = input.deckId
  if (!deckId) return c.json({ error: 'Wähle ein Set für die Prüfung.' }, 400)
  const deck = await db.prepare(`SELECT id, title FROM decks WHERE owner_sub = ? AND id = ?`).bind(owner, deckId).first<{ id: string; title: string }>()
  if (!deck) return c.json({ error: 'Not found.' }, 404)

  const results = (input.results ?? []).filter((entry) => typeof entry.cardId === 'string' && typeof entry.correct === 'boolean').slice(0, 100)
  if (results.length === 0) return c.json({ error: 'Der Test enthält keine Antworten.' }, 400)
  const ids = [...new Set(results.map((entry) => entry.cardId as string))]
  const cards = await db
    .prepare(`SELECT id, term, definition FROM cards WHERE owner_sub = ? AND deck_id = ? AND id IN (${ids.map(() => '?').join(',')})`)
    .bind(owner, deckId, ...ids)
    .all<QuestionRow>()
  const byId = new Map(cards.results.map((card) => [card.id, card]))

  const questions: TestQuestionReview[] = []
  let score = 0
  for (const entry of results) {
    const card = byId.get(entry.cardId as string)
    if (!card) continue
    const correct = Boolean(entry.correct)
    if (correct) score++
    questions.push({
      cardId: card.id,
      term: card.term,
      definition: card.definition,
      correct,
      answer: typeof entry.answer === 'string' ? entry.answer.slice(0, 300) : '',
    })
  }
  if (questions.length === 0) return c.json({ error: 'Der Test enthält keine gültigen Karten.' }, 400)

  const testId = id()
  const t = now()
  const title = (input.title?.trim() || `${deck.title} · Test`).slice(0, 100)
  const durationMs = Math.max(0, Math.round(Number(input.durationMs) || 0))
  await db.batch([
    db
      .prepare(`INSERT INTO test_results (id, owner_sub, deck_id, title, score, total, duration_ms, questions, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(testId, owner, deckId, title, score, questions.length, durationMs, JSON.stringify(questions), t),
    db
      .prepare(`INSERT INTO sessions (id, owner_sub, deck_id, mode, score, total, duration_ms, created_at) VALUES (?, ?, ?, 'test', ?, ?, ?, ?)`)
      .bind(id(), owner, deckId, score, questions.length, durationMs, t),
  ])
  const row = await db.prepare(`${selectTest} WHERE t.owner_sub = ? AND t.id = ?`).bind(owner, testId).first<Record<string, unknown>>()
  const body: TestDetail = { ...mapTest(row as Record<string, unknown>), questions }
  return privateJson(c, body, 201)
})

tests.delete('/:id', async (c) => {
  const result = await c.get('db').prepare(`DELETE FROM test_results WHERE owner_sub = ? AND id = ?`).bind(c.get('user').sub, c.req.param('id')).run()
  if (!result.meta.changes) return c.json({ error: 'Not found.' }, 404)
  return privateJson(c, { ok: true })
})
