import { Hono } from 'hono'

import {
  CURRICULUM_BY_ID,
  isGrade,
  setsForGrade,
} from '../../shared/curriculum'
import type { CatalogSet } from '../../shared/types'
import { privateJson } from '../auth'
import { hueFor, id, now } from '../db'
import type { AppContext } from '../env'

export const catalog = new Hono<AppContext>()

// Der Lehrplan-Katalog: Lernsets nach Klassenstufe, ohne die Karten selbst
// zu übertragen. `addedDeckId` verrät, ob das Set schon in der Bibliothek liegt.
catalog.get('/', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const raw = Number(c.req.query('grade'))
  const grade = isGrade(raw) ? raw : 5
  const decks = await db
    .prepare(`SELECT id, title FROM decks WHERE owner_sub = ?`)
    .bind(owner)
    .all<{ id: string; title: string }>()
  const added = new Map(decks.results.map((deck) => [deck.title, deck.id]))
  const items: CatalogSet[] = setsForGrade(grade).map((set) => ({
    id: set.id,
    grade: set.grade,
    subject: set.subject,
    title: set.title,
    description: set.description,
    cardCount: set.cards.length,
    addedDeckId: added.get(set.title) ?? null,
  }))
  return privateJson(c, { grade, items })
})

// Kopiert ein Set in die eigene Bibliothek. Der Titel ist der Schlüssel:
// Ein Set mit gleichem Titel wird nicht doppelt angelegt.
catalog.post('/:setId', async (c) => {
  const set = CURRICULUM_BY_ID.get(c.req.param('setId'))
  if (!set) return c.json({ error: 'Unbekanntes Lernset.' }, 404)
  const db = c.get('db')
  const owner = c.get('user').sub
  const existing = await db
    .prepare(`SELECT id FROM decks WHERE owner_sub = ? AND title = ?`)
    .bind(owner, set.title)
    .first<{ id: string }>()
  if (existing) return privateJson(c, { deckId: existing.id, alreadyAdded: true })

  const deckId = id()
  const t = now()
  const descriptions = `Klasse ${set.grade} · ${set.subject} — ${set.description}`
  const statements: D1PreparedStatement[] = [
    db
      .prepare(`INSERT INTO decks (id, owner_sub, title, description, hue, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .bind(deckId, owner, set.title, descriptions, hueFor(set.title), t, t),
  ]
  set.cards.forEach(([term, definition], i) => {
    statements.push(
      db
        .prepare(`INSERT INTO cards (id, owner_sub, deck_id, term, definition, position, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .bind(id(), owner, deckId, term, definition, i, t + i),
    )
  })
  for (let i = 0; i < statements.length; i += 40) await db.batch(statements.slice(i, i + 40))
  return privateJson(c, { deckId, alreadyAdded: false }, 201)
})
