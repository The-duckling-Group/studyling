import { middle } from './middle'
import { oberstufe } from './oberstufe'
import { primary } from './primary'
import type { CurriculumSet } from './types'
import { upper } from './upper'

export * from './types'

/** Alle fertigen Lernsets, geordnet nach Klasse und Fach. */
export const CURRICULUM: CurriculumSet[] = [...primary, ...middle, ...upper, ...oberstufe]

export const GRADES = Array.from({ length: 13 }, (_, i) => i + 1)

export const CURRICULUM_BY_ID = new Map(CURRICULUM.map((set) => [set.id, set]))

export function setsForGrade(grade: number): CurriculumSet[] {
  return CURRICULUM.filter((set) => set.grade === grade)
}

export function isGrade(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 13
}

/** „Klasse 7“ oder für die Oberstufe „Klasse 11“. */
export function gradeLabel(grade: number): string {
  return `Klasse ${grade}`
}
