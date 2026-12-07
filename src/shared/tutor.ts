// Der integrierte Lehrer („Lernbuddy“): erklärt Karten und Themen aus den
// eigenen Inhalten, rechnet einfache Aufgaben und beantwortet Fragen, ohne
// externe Dienste. Alles ist aus den Karten, Merksätzen und Lehrplan-Daten
// abgeleitet – nichts wird erfunden.

export interface TutorCard {
  term: string
  definition: string
}

export interface TutorReply {
  title: string
  intro: string
  steps: string[]
  examples: string[]
  tip: string | null
  related: TutorCard[]
}

export const TUTOR_NAME = 'Lernbuddy'

const STOPWORDS = new Set([
  'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'einem', 'einer',
  'und', 'oder', 'aber', 'ist', 'sind', 'war', 'waren', 'was', 'wie', 'wer', 'wen',
  'wem', 'wo', 'wann', 'warum', 'wieso', 'welche', 'welcher', 'welches', 'ich', 'du',
  'er', 'sie', 'es', 'wir', 'ihr', 'mich', 'mir', 'dich', 'dir', 'sich', 'man',
  'mit', 'von', 'zu', 'im', 'in', 'am', 'an', 'auf', 'für', 'als', 'auch', 'nicht',
  'noch', 'nur', 'so', 'dann', 'dass', 'ob', 'bei', 'aus', 'nach', 'über', 'unter',
  'kann', 'kannst', 'muss', 'soll', 'will', 'hat', 'haben', 'hatte', 'wird', 'werden',
  'bitte', 'erklär', 'erkläre', 'erklären', 'mir', 'mal', 'genauer', 'mehr', 'zum',
  'the', 'and', 'what', 'how', 'why', 'is', 'are',
])

function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9äöüß\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function keywords(text: string): string[] {
  return normalise(text)
    .split(' ')
    .filter((word) => word.length > 2 && !STOPWORDS.has(word))
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
}

function scoreCard(questionWords: string[], card: TutorCard): number {
  const haystack = new Set(keywords(`${card.term} ${card.definition}`))
  let score = 0
  for (const word of questionWords) {
    if (haystack.has(word)) score += 2
    else if ([...haystack].some((entry) => entry.startsWith(word) || word.startsWith(entry))) score += 1
  }
  return score
}

/** Nur Grundrechenarten – bewusst kein `eval`. */
export function calculate(expression: string): number | null {
  const cleaned = expression
    .replace(/,/g, '.')
    .replace(/[×x·]/gi, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
  if (!/^[\d\s+\-*/^().%]+$/.test(cleaned) || !/[+\-*/^]/.test(cleaned)) return null
  let index = 0
  const peek = () => cleaned[index]
  const skip = () => {
    while (/\s/.test(cleaned[index] ?? '')) index++
  }
  function parseExpression(): number {
    let value = parseTerm()
    for (;;) {
      skip()
      const op = peek()
      if (op === '+' || op === '-') {
        index++
        const right = parseTerm()
        value = op === '+' ? value + right : value - right
      } else return value
    }
  }
  function parseTerm(): number {
    let value = parsePower()
    for (;;) {
      skip()
      const op = peek()
      if (op === '*' || op === '/' || op === '%') {
        index++
        const right = parsePower()
        value = op === '*' ? value * right : op === '/' ? value / right : value % right
      } else return value
    }
  }
  function parsePower(): number {
    const base = parseUnary()
    skip()
    if (peek() === '^') {
      index++
      return Math.pow(base, parsePower())
    }
    return base
  }
  function parseUnary(): number {
    skip()
    if (peek() === '-') {
      index++
      return -parseUnary()
    }
    if (peek() === '+') {
      index++
      return parseUnary()
    }
    return parseAtom()
  }
  function parseAtom(): number {
    skip()
    if (peek() === '(') {
      index++
      const value = parseExpression()
      skip()
      if (peek() === ')') index++
      return value
    }
    const start = index
    while (/[\d.]/.test(cleaned[index] ?? '')) index++
    const number = Number(cleaned.slice(start, index))
    return Number.isFinite(number) ? number : Number.NaN
  }
  const result = parseExpression()
  skip()
  if (index !== cleaned.length || !Number.isFinite(result)) return null
  return Math.round(result * 1e6) / 1e6
}

export function explainCard(
  card: TutorCard,
  options: { subject?: string; notes?: string[]; cards?: TutorCard[] } = {},
): TutorReply {
  const parts = sentences(card.definition)
  const steps = parts.map((part) => part)
  if (steps.length === 0) steps.push(card.definition)
  if (options.subject) steps.push(`Im Fach ${options.subject} gehört das zu den Grundlagen, die du immer wieder brauchst.`)

  const pool = (options.cards ?? []).filter((entry) => entry.term !== card.term)
  const words = keywords(`${card.term} ${card.definition}`)
  const related = pool
    .map((entry) => ({ entry, score: scoreCard(words, entry) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.entry)

  const examples: string[] = []
  for (const entry of related.slice(0, 2)) examples.push(`${entry.term} → ${entry.definition}`)
  if (examples.length === 0 && pool.length > 0) {
    const neighbour = pool[0]
    examples.push(`Im selben Thema: ${neighbour.term} → ${neighbour.definition}`)
  }

  const tip =
    options.notes?.[0] ??
    (card.term.trim().endsWith('?')
      ? 'Sprich die Antwort einmal laut aus – so merkst du sie dir leichter.'
      : `Merke dir „${card.term}“ zusammen mit einem eigenen Beispiel.`)

  return {
    title: card.term,
    intro: `Kurz gesagt: ${parts[0] ?? card.definition}`,
    steps: steps.slice(parts.length > 1 ? 1 : 0).slice(0, 4),
    examples,
    tip,
    related,
  }
}

/** Ein Tipp, der die Lösung noch nicht verrät. */
export function hintFor(card: TutorCard): string {
  const words = card.definition.split(/\s+/).filter(Boolean)
  const start = words.slice(0, 3).join(' ')
  return `Der Anfang der Antwort lautet: „${start} …“ – sie hat ${words.length} Wörter.`
}

export function answerTutor(
  question: string,
  cards: TutorCard[],
  options: { subject?: string; notes?: string[] } = {},
): TutorReply {
  const trimmed = question.trim()
  if (!trimmed) {
    return {
      title: 'Frag mich etwas',
      intro: 'Ich erkläre dir eine Karte, rechne eine Aufgabe oder suche das passende Thema.',
      steps: ['Tippe zum Beispiel „Was ist Osmose?“ oder „12 · 8 + 4“.', 'In Lektionen und Tests findest du mich über den Button „Frag den Lernbuddy“.'],
      examples: [],
      tip: null,
      related: [],
    }
  }

  const result = calculate(trimmed)
  if (result !== null) {
    return {
      title: 'Rechnung',
      intro: `${trimmed} = ${result}`,
      steps: ['Klammern zuerst, dann Potenzen, danach Punkt- vor Strichrechnung.'],
      examples: [],
      tip: 'Rechne zur Kontrolle mit gerundeten Zahlen im Kopf.',
      related: [],
    }
  }

  const words = keywords(trimmed)
  const ranked = cards
    .map((card) => ({ card, score: scoreCard(words, card) }))
    .sort((a, b) => b.score - a.score)
  const best = ranked[0]

  if (best && best.score >= 2) {
    const reply = explainCard(best.card, { ...options, cards })
    return {
      ...reply,
      title: best.card.term,
      intro: `Dazu passt diese Karte: ${reply.intro}`,
    }
  }

  return {
    title: 'Dazu habe ich noch keine Karte',
    intro: words.length ? `Zu „${trimmed}“ liegt in diesem Thema keine passende Karte.` : 'Formuliere die Frage bitte etwas konkreter.',
    steps: [
      'Nenne einen Begriff aus dem Thema, dann suche ich die passende Karte.',
      cards.length > 0 ? `Hier gibt es ${cards.length} Karten – zum Beispiel: ${cards.slice(0, 3).map((card) => card.term).join(', ')}.` : 'In diesem Bereich gibt es noch keine Karten.',
    ],
    examples: [],
    tip: 'Du kannst auch eine Karte auf der Set-Seite öffnen und dort „Erklären“ wählen.',
    related: cards.slice(0, 3),
  }
}
