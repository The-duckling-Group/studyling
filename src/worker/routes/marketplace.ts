import { Hono } from 'hono'

import { privateJson } from '../auth'
import { hueFor, id, now } from '../db'
import type { AppContext } from '../env'
import type { MarketplaceListing } from '../../shared/types'

export const marketplace = new Hono<AppContext>()

type Row = Record<string, unknown>
type CardRow = { term: string; definition: string }

const LIST_SELECT = `
  SELECT l.*,
    (SELECT mp.deck_id FROM marketplace_imports mp
       JOIN decks dk ON dk.owner_sub = mp.owner_sub AND dk.id = mp.deck_id
      WHERE mp.listing_id = l.id AND mp.owner_sub = ?) AS imported_deck_id
  FROM marketplace_listings l`

function mapListing(row: Row, me: string): MarketplaceListing {
  return {
    id: row.id as string,
    title: row.title as string,
    description: (row.description as string | null) ?? null,
    author: (row.author_name as string | null) ?? 'Unbekannt',
    cardCount: Number(row.card_count ?? 0),
    imports: Number(row.imports ?? 0),
    isMine: row.owner_sub === me,
    importedDeckId: (row.imported_deck_id as string | null) ?? null,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  }
}

// Alle veröffentlichten Sets, neueste zuerst. `q` sucht in Titel,
// Beschreibung und Autor.
marketplace.get('/', async (c) => {
  const me = c.get('user').sub
  const q = (c.req.query('q') ?? '').trim().slice(0, 80)
  const params: (string | number)[] = [me]
  let where = ''
  if (q) {
    where = 'WHERE l.title LIKE ? OR l.description LIKE ? OR l.author_name LIKE ?'
    for (let i = 0; i < 3; i++) params.push(`%${q}%`)
  }
  const rows = await c.get('db')
    .prepare(`${LIST_SELECT} ${where} ORDER BY l.updated_at DESC LIMIT 100`)
    .bind(...params)
    .all<Row>()
  return privateJson(c, { items: rows.results.map((row) => mapListing(row, me)) })
})

// Veröffentlicht ein eigenes Set (oder aktualisiert die Veröffentlichung,
// wenn es schon im Marktplatz liegt). Die Karten werden als Snapshot kopiert.
marketplace.post('/', async (c) => {
  const db = c.get('db')
  const user = c.get('user')
  const input = await c.req.json<{ deckId?: string }>().catch(() => ({ deckId: undefined }))
  const deckId = input.deckId
  if (!deckId) return c.json({ error: 'Kein Set ausgewählt.' }, 400)
  const deck = await db
    .prepare(`SELECT id, title, description FROM decks WHERE owner_sub = ? AND id = ?`)
    .bind(user.sub, deckId)
    .first<{ id: string; title: string; description: string | null }>()
  if (!deck) return c.json({ error: 'Set nicht gefunden.' }, 404)
  const cards = await db
    .prepare(`SELECT term, definition FROM cards WHERE owner_sub = ? AND deck_id = ? ORDER BY position ASC, created_at ASC`)
    .bind(user.sub, deckId)
    .all<CardRow>()
  if (cards.results.length === 0) return c.json({ error: 'Ein Set ohne Karten lässt sich nicht teilen.' }, 400)

  const author = user.name?.trim() || user.email || 'Unbekannt'
  const values = [deck.title, deck.description?.trim().slice(0, 300) || null, JSON.stringify(cards.results), cards.results.length, author]
  const existing = await db
    .prepare(`SELECT id FROM marketplace_listings WHERE owner_sub = ? AND deck_id = ?`)
    .bind(user.sub, deckId)
    .first<{ id: string }>()
  const listingId = existing?.id ?? id()
  const t = now()
  if (existing) {
    await db
      .prepare(`UPDATE marketplace_listings SET title = ?, description = ?, cards = ?, card_count = ?, author_name = ?, updated_at = ? WHERE id = ? AND owner_sub = ?`)
      .bind(...values, t, listingId, user.sub)
      .run()
  } else {
    await db
      .prepare(
        `INSERT INTO marketplace_listings (id, owner_sub, deck_id, title, description, cards, card_count, author_name, imports, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      )
      .bind(listingId, user.sub, deckId, ...values, t, t)
      .run()
  }
  const row = await db.prepare(`${LIST_SELECT} WHERE l.id = ?`).bind(user.sub, listingId).first<Row>()
  return privateJson(c, { listing: row ? mapListing(row, user.sub) : null }, existing ? 200 : 201)
})

// Nimmt die eigene Veröffentlichung zurück. Bereits kopierte Sets bleiben
// in den Bibliotheken der anderen.
marketplace.delete('/:id', async (c) => {
  const db = c.get('db')
  const result = await db
    .prepare(`DELETE FROM marketplace_listings WHERE id = ? AND owner_sub = ?`)
    .bind(c.req.param('id'), c.get('user').sub)
    .run()
  if (!result.meta.changes) return c.json({ error: 'Nicht gefunden.' }, 404)
  return privateJson(c, { ok: true })
})

// Übernimmt ein Set aus dem Marktplatz in die eigene Bibliothek.
marketplace.post('/:id/import', async (c) => {
  const db = c.get('db')
  const me = c.get('user').sub
  const listing = await db
    .prepare(`SELECT * FROM marketplace_listings WHERE id = ?`)
    .bind(c.req.param('id'))
    .first<Row>()
  if (!listing) return c.json({ error: 'Nicht gefunden.' }, 404)
  if (listing.owner_sub === me) return c.json({ error: 'Das ist dein eigenes Set.' }, 400)

  const existing = await db
    .prepare(`SELECT mp.deck_id FROM marketplace_imports mp JOIN decks dk ON dk.owner_sub = mp.owner_sub AND dk.id = mp.deck_id WHERE mp.listing_id = ? AND mp.owner_sub = ?`)
    .bind(listing.id as string, me)
    .first<{ deck_id: string }>()
  if (existing) return privateJson(c, { deckId: existing.deck_id, alreadyImported: true })

  const title = (listing.title as string).slice(0, 80)
  const author = (listing.author_name as string | null) ?? 'Unbekannt'
  let cards: CardRow[] = []
  try {
    const parsed = JSON.parse(listing.cards as string) as CardRow[]
    if (Array.isArray(parsed)) cards = parsed.filter((card) => card?.term && card?.definition).slice(0, 500)
  } catch {
    /* kaputter Snapshot – unten als 400 behandelt */
  }
  if (cards.length === 0) return c.json({ error: 'Dieses Set enthält keine Karten.' }, 400)

  const t = now()
  // Wie im Lehrplan-Katalog verhindert der Titel doppelte Sets.
  const sameTitle = await db
    .prepare(`SELECT id FROM decks WHERE owner_sub = ? AND title = ?`)
    .bind(me, title)
    .first<{ id: string }>()
  let deckId = sameTitle?.id ?? id()

  const statements: D1PreparedStatement[] = []
  if (!sameTitle) {
    statements.push(
      db
        .prepare(`INSERT INTO decks (id, owner_sub, title, description, hue, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .bind(deckId, me, title, `Aus dem Marktplatz von ${author}`.slice(0, 300), hueFor(title), t, t),
    )
    cards.forEach((card, i) => {
      statements.push(
        db
          .prepare(`INSERT INTO cards (id, owner_sub, deck_id, term, definition, position, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
          .bind(id(), me, deckId, card.term.trim().slice(0, 300), card.definition.trim().slice(0, 600), i, t + i),
      )
    })
  }
  statements.push(
    db
      .prepare(`INSERT INTO marketplace_imports (listing_id, owner_sub, deck_id, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(listing_id, owner_sub) DO UPDATE SET deck_id = excluded.deck_id`)
      .bind(listing.id as string, me, deckId, t),
    db.prepare(`UPDATE marketplace_listings SET imports = imports + 1 WHERE id = ?`).bind(listing.id as string),
  )
  for (let i = 0; i < statements.length; i += 40) await db.batch(statements.slice(i, i + 40))
  return privateJson(c, { deckId, alreadyImported: false }, 201)
})
