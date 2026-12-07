// Der Lehrplan-Katalog: fertige Lernsets, die jede:r Nutzer:in mit einem
// Klick in die eigene Bibliothek übernehmen kann. Die Inhalte liegen als
// reine Daten hier, damit Worker und App dieselbe Quelle nutzen.

export type SchoolSubject =
  | 'Deutsch'
  | 'Mathematik'
  | 'Englisch'
  | 'Französisch'
  | 'Latein'
  | 'Spanisch'
  | 'Sachunterricht'
  | 'Biologie'
  | 'Physik'
  | 'Chemie'
  | 'Erdkunde'
  | 'Geschichte'
  | 'Politik'
  | 'Religion'
  | 'Ethik'
  | 'Kunst'
  | 'Musik'
  | 'Informatik'
  | 'Wirtschaft'
  | 'Technik'
  | 'Sport'

export interface CurriculumSet {
  /** Stabiler Schlüssel über Deployments hinweg; wird in der URL verwendet. */
  id: string
  /** Klassenstufe 1–13. */
  grade: number
  subject: SchoolSubject
  title: string
  description: string
  /** [Vorderseite, Rückseite] – Vorderseite fragt, Rückseite antwortet. */
  cards: [string, string][]
}

export const SUBJECT_ORDER: SchoolSubject[] = [
  'Deutsch',
  'Mathematik',
  'Englisch',
  'Französisch',
  'Latein',
  'Spanisch',
  'Sachunterricht',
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
