import { expect, test } from 'bun:test'
import { CURRICULUM, CURRICULUM_BY_ID, GRADES, setsForGrade } from '../src/shared/curriculum'

test('jede Klassenstufe hat mehrere fertige Lernsets', () => {
  for (const grade of GRADES) {
    expect(setsForGrade(grade).length).toBeGreaterThanOrEqual(3)
  }
  expect(setsForGrade(14)).toHaveLength(0)
})

test('ids und Titel sind eindeutig', () => {
  expect(CURRICULUM_BY_ID.size).toBe(CURRICULUM.length)
  const titles = new Set(CURRICULUM.map((set) => set.title))
  expect(titles.size).toBe(CURRICULUM.length)
})

test('jedes Set hat brauchbare Karten', () => {
  for (const set of CURRICULUM) {
    expect(set.cards.length).toBeGreaterThanOrEqual(8)
    expect(set.cards.length).toBeLessThanOrEqual(14)
    for (const [term, definition] of set.cards) {
      expect(term.trim().length).toBeGreaterThan(0)
      expect(definition.trim().length).toBeGreaterThan(0)
      expect(term.length).toBeLessThanOrEqual(300)
      expect(definition.length).toBeLessThanOrEqual(600)
    }
  }
})

test('Titel und Beschreibungen bleiben in den Deck-Limits', () => {
  for (const set of CURRICULUM) {
    expect(set.title.length).toBeLessThanOrEqual(80)
    expect(set.description.length).toBeLessThanOrEqual(300)
  }
})
