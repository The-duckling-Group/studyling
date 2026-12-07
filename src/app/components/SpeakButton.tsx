import { Volume2 } from 'lucide-react'

import { isSpeechSupported, speak } from '../lib/speech'
import { cx } from '../lib/cx'

/**
 * Kleiner Lautsprecher-Button, der einen Begriff in der Zielsprache vorliest.
 * Ohne Sprachausgabe im Browser wird der Button nicht gerendert.
 */
export function SpeakButton({
  text,
  language,
  className,
  size = 'md',
  label,
}: {
  text: string
  language: string
  className?: string
  size?: 'sm' | 'md'
  label?: string
}) {
  if (!isSpeechSupported()) return null
  return (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        speak(text, language)
      }}
      aria-label={label ?? `„${text}“ vorlesen`}
      title={label ?? 'Vorlesen'}
      className={cx(
        'inline-grid shrink-0 place-items-center rounded-full bg-surface-2 text-muted transition-colors hover:bg-accent-soft hover:text-accent',
        size === 'sm' ? 'size-7' : 'size-9',
        className,
      )}
    >
      <Volume2 className={size === 'sm' ? 'size-3.5' : 'size-4'} />
    </button>
  )
}
