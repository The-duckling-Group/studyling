import { middle } from './middle'
import { oberstufe } from './oberstufe'
import { primary } from './primary'
import { sek1 } from './sek1'
import type { CurriculumSet, SchoolSubject } from './types'
import { upper } from './upper'

export * from './types'

/** Alle fertigen Lernsets, geordnet nach Klasse und Fach. */
export const CURRICULUM: CurriculumSet[] = [...primary, ...middle, ...sek1, ...upper, ...oberstufe]

export const GRADES = Array.from({ length: 13 }, (_, i) => i + 1)

export const CURRICULUM_BY_ID = new Map(CURRICULUM.map((set) => [set.id, set]))

export function setsForGrade(grade: number): CurriculumSet[] {
  return CURRICULUM.filter((set) => set.grade === grade)
}

/** Sekundarstufe 1 in Deutschland: Klasse 5 bis 10. */
export const SEK1_GRADES = [5, 6, 7, 8, 9, 10]

export const SEK1_SUBJECTS: SchoolSubject[] = [
  'Deutsch',
  'Mathematik',
  'Englisch',
  'Französisch',
  'Latein',
  'Spanisch',
  'Biologie',
  'Physik',
  'Chemie',
  'Erdkunde',
  'Geschichte',
  'Politik',
  'Religion',
  'Ethik',
  'Kunst',
  'Musik',
  'Informatik',
  'Wirtschaft',
  'Technik',
  'Sport',
]

export function setsForSek1(subject?: SchoolSubject): CurriculumSet[] {
  return CURRICULUM.filter((set) => SEK1_GRADES.includes(set.grade) && (!subject || set.subject === subject))
}

export function subjectsForSek1(): { subject: SchoolSubject; count: number }[] {
  return SEK1_SUBJECTS.map((subject) => ({ subject, count: setsForSek1(subject).length }))
}

export function isGrade(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 13
}

/** „Klasse 7“ oder für die Oberstufe „Klasse 11“. */
export function gradeLabel(grade: number): string {
  return `Klasse ${grade}`
}
