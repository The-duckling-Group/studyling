import { motion } from 'motion/react'
import { Star } from 'lucide-react'
import { Link } from 'react-router'

import type { Deck } from '../../shared/types'
import { api, useApiMutation } from '../lib/api'
import { cx } from '../lib/cx'
import { relativeTime } from '../lib/format'

export function ProgressRing({ value, size = 44, stroke = 4, hue }: { value: number; size?: number; stroke?: number; hue: number }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-raised)" strokeWidth={stroke} />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={`hsl(${hue} 70% 55%)`}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        initial={{ strokeDashoffset: c }}
        animate={{ strokeDashoffset: c * (1 - value / 100) }}
        transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
      />
    </svg>
  )
}

export function DeckCard({ deck, index = 0 }: { deck: Deck; index?: number }) {
  // The button sits beside the link rather than inside it: an interactive
  // element nested in an anchor cannot be activated reliably.
  const star = useApiMutation(
    () => api(`/decks/${deck.id}/star`, { method: 'PUT', json: { starred: !deck.starred } }),
    ['decks'],
  )
  return (
    <motion.div className="relative" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: index * 0.04, ease: [0.22, 1, 0.36, 1] }}>
      <Link to={`/decks/${deck.id}`} className="group flex h-[168px] flex-col rounded-card bg-surface p-5 shadow-card transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-pop">
        <div className="flex items-start justify-between gap-4">
          <span className="grid size-10 place-items-center rounded-[13px] text-[15px] font-bold text-white" style={{ background: `linear-gradient(135deg, hsl(${deck.hue} 70% 60%), hsl(${deck.hue + 30} 70% 48%))` }}>
            {deck.title[0]?.toUpperCase()}
          </span>
          <div className="relative grid place-items-center">
            <ProgressRing value={deck.mastery} hue={deck.hue} />
            <span className="absolute text-[11px] font-semibold tabular-nums">{deck.mastery}%</span>
          </div>
        </div>
        <h3 className="mt-4 line-clamp-1 text-[16px] font-semibold tracking-tight">{deck.title}</h3>
        <p className="mt-auto flex items-center gap-3 pr-8 text-[13px] text-muted">
          <span>{deck.cardCount} {deck.cardCount === 1 ? 'Karte' : 'Karten'}</span>
          {deck.dueCount > 0 && <span className="text-accent">{deck.dueCount} fällig</span>}
          {deck.lastStudiedAt && <span>{relativeTime(deck.lastStudiedAt)}</span>}
        </p>
      </Link>
      <button
        type="button"
        aria-label={deck.starred ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'}
        aria-pressed={deck.starred}
        disabled={star.isPending}
        onClick={() => star.mutate(undefined)}
        className={cx(
          'absolute bottom-4 right-4 z-10 grid size-7 place-items-center rounded-tile transition-colors',
          deck.starred ? 'text-warning hover:bg-warning-soft' : 'text-faint hover:bg-surface-2 hover:text-fg',
        )}
      >
        <Star className="size-4" fill={deck.starred ? 'currentColor' : 'none'} />
      </button>
    </motion.div>
  )
}
