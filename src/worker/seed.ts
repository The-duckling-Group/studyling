import { CURRICULUM_BY_ID } from '../shared/curriculum'

// Frühere Versionen haben jede neue Bibliothek mit Beispielsets gefüllt.
// Neue Konten starten leer; bei alten Konten werden genau diese Sets beim
// nächsten Öffnen einmalig entfernt.
const LEGACY_TITLES = ['Spanish essentials', 'Cell biology', 'Design principles', 'Prozentrechnung']

const SAMPLE_SET_IDS = [
  'klasse-5-mathe-natuerliche-zahlen',
  'klasse-5-englisch-present-simple',
  'klasse-5-biologie-kennzeichen',
]

const SAMPLE_TITLES = [
  ...LEGACY_TITLES,
  ...SAMPLE_SET_IDS.map((setId) => CURRICULUM_BY_ID.get(setId)?.title).filter((title): title is string => Boolean(title)),
]

export async function removeSampleDecks(db: D1Database, owner: string, files?: R2Bucket) {
  if (SAMPLE_TITLES.length > 0) {
    const titles = SAMPLE_TITLES.map(() => '?').join(', ')
    const decks = await db
      .prepare(`SELECT id FROM decks WHERE owner_sub = ? AND title IN (${titles})`)
      .bind(owner, ...SAMPLE_TITLES)
      .all<{ id: string }>()
    const ids = decks.results.map((deck) => deck.id)
    if (ids.length > 0) {
      const marks = ids.map(() => '?').join(', ')
      const images = await db
        .prepare(`SELECT image_key FROM cards WHERE owner_sub = ? AND deck_id IN (${marks}) AND image_key IS NOT NULL`)
        .bind(owner, ...ids)
        .all<{ image_key: string }>()
      await db.batch([
        db.prepare(`DELETE FROM sessions WHERE owner_sub = ? AND deck_id IN (${marks})`).bind(owner, ...ids),
        db.prepare(`DELETE FROM card_progress WHERE owner_sub = ? AND deck_id IN (${marks})`).bind(owner, ...ids),
        db.prepare(`DELETE FROM cards WHERE owner_sub = ? AND deck_id IN (${marks})`).bind(owner, ...ids),
        db.prepare(`DELETE FROM decks WHERE owner_sub = ? AND id IN (${marks})`).bind(owner, ...ids),
      ])
      if (files && images.results.length > 0) await files.delete(images.results.map((row) => row.image_key))
    }
  }
  await db.prepare(`UPDATE users SET seeded_at = NULL WHERE owner_sub = ?`).bind(owner).run()
}

export async function clearUser(db: D1Database, owner: string) {
  await db.batch(['sessions', 'card_progress', 'cards', 'decks'].map((table) => db.prepare(`DELETE FROM ${table} WHERE owner_sub = ?`).bind(owner)))
  await db.prepare(`UPDATE users SET seeded_at = NULL WHERE owner_sub = ?`).bind(owner).run()
}
